import dayjs from 'dayjs';
import isoWeek from 'dayjs/plugin/isoWeek';
import { beforeEach, expect, it, vi } from 'vitest';

import { useMediaTimeChanges } from '#/composables/useMediaTimeChanges';

import { useTrackerPeriods } from './useTrackerPeriods';

dayjs.extend(isoWeek);
const api = vi.hoisted(() => ({
  query: vi.fn(),
  queryByDateRange: vi.fn(),
  update: vi.fn(),
}));
vi.mock('#/api/core/time-tracker', () => api);
beforeEach(() => vi.resetAllMocks());

it('本期失败保留同日数据，切日清除旧内容，只重试失败区域', async () => {
  const p = useTrackerPeriods();
  const read = (date: string, retry = false) =>
    p.readPeriods(dayjs(date), 'day', undefined, retry, vi.fn());
  api.query
    .mockResolvedValueOnce([{ id: '1' }])
    .mockResolvedValueOnce([])
    .mockRejectedValueOnce(new Error('模拟加载失败'))
    .mockResolvedValueOnce([]);
  await read('2026-12-30');
  await read('2026-12-30');
  expect(p.currentFailed.value).toBe(true);
  expect(p.timeSlots.value).toEqual([{ id: '1' }]);
  api.query
    .mockRejectedValueOnce(new Error('模拟加载失败'))
    .mockResolvedValueOnce([]);
  await read('2026-12-31');
  expect(p.hasCurrent.value).toBe(false);
  expect(p.timeSlots.value).toEqual([]);
  api.query.mockResolvedValueOnce([]);
  await read('2026-12-31', true);
  expect(api.query).toHaveBeenCalledTimes(7);
  expect(p.hasCurrent.value).toBe(true);
  expect(p.currentFailed.value).toBe(false);
});
it('跨年周查询和闰月范围准确，迟到周数据不能覆盖月结果', async () => {
  const p = useTrackerPeriods();
  let release!: (value: unknown) => void;
  const slow = new Promise((resolve) => {
    release = resolve;
  });

  api.queryByDateRange
    .mockReturnValueOnce(slow)
    .mockResolvedValueOnce([])
    .mockResolvedValueOnce([{ id: 'month' }])
    .mockRejectedValueOnce(new Error('模拟加载失败'));
  const after = vi.fn();
  const week = p.readPeriods(
    dayjs('2026-01-01'),
    'week',
    undefined,
    false,
    after,
  );
  await p.readPeriods(dayjs('2024-02-29'), 'month', undefined, false, after);
  release([{ id: 'week' }]);
  await week;
  expect(
    api.queryByDateRange.mock.calls.map(([args]) => args.condition),
  ).toEqual([
    { startDate: '2025-12-29', endDate: '2026-01-04' },
    { startDate: '2025-12-22', endDate: '2025-12-28' },
    { startDate: '2024-02-01', endDate: '2024-02-29' },
    { startDate: '2024-01-01', endDate: '2024-01-31' },
  ]);
  expect(p.timeSlots.value).toEqual([{ id: 'month' }]);
  expect(p.previousFailed.value).toBe(true);
  expect(p.hasComparison.value).toBe(false);
  expect(after).toHaveBeenCalledTimes(1);
});

const created = {
  id: '9007199254740997',
  date: '2026-12-30',
  startMinute: 135,
  endMinute: 255,
  categoryId: 'work',
};

it('迟到的新增只进入对应日期的本期或上期，切到上个月后忽略', async () => {
  const p = useTrackerPeriods();
  api.query.mockResolvedValue([]);
  api.queryByDateRange.mockResolvedValue([]);
  await p.readPeriods(dayjs('2026-12-29'), 'day', undefined, false, vi.fn());
  p.addSlot(created);
  expect(p.timeSlots.value).toEqual([]);
  expect(p.previousPeriodTimeSlots.value).toEqual([]);
  await p.readPeriods(dayjs('2026-12-31'), 'day', undefined, false, vi.fn());
  p.addSlot(created);
  expect(p.timeSlots.value).toEqual([]);
  expect(p.previousPeriodTimeSlots.value).toEqual([created]);
  await p.readPeriods(dayjs('2027-01-01'), 'week', undefined, false, vi.fn());
  p.addSlot(created);
  expect(p.timeSlots.value).toEqual([created]);
  expect(p.previousPeriodTimeSlots.value).toEqual([]);
  await p.readPeriods(dayjs('2026-11-30'), 'month', undefined, false, vi.fn());
  p.addSlot(created);
  expect(p.timeSlots.value).toEqual([]);
  expect(p.previousPeriodTimeSlots.value).toEqual([]);
});
it.each([true, false])(
  '月查询期间有新增，响应已含记录=%s，最终都只出现一次',
  async (included) => {
    const p = useTrackerPeriods();
    api.queryByDateRange
      .mockResolvedValueOnce(
        included ? [{ ...created, title: '完整服务端记录' }] : [],
      )
      .mockResolvedValueOnce([]);
    const read = p.readPeriods(
      dayjs(created.date),
      'month',
      undefined,
      false,
      vi.fn(),
    );
    p.addSlot(created);
    await read;
    expect(p.timeSlots.value).toHaveLength(1);
    expect(p.timeSlots.value[0]?.id).toBe(created.id);
    if (included) expect(p.timeSlots.value[0]?.title).toBe('完整服务端记录');
    expect(p.previousPeriodTimeSlots.value).toEqual([]);
  },
);
it('同条写入去重，慢查询保留成功写入，另一条失败只回滚自身', async () => {
  const p = useTrackerPeriods();
  const other = { ...created, id: '2', startMinute: 400, endMinute: 480 };
  api.query
    .mockResolvedValueOnce([{ ...created }, { ...other }])
    .mockResolvedValueOnce([]);
  await p.readPeriods(dayjs(created.date), 'day', undefined, false, vi.fn());
  api.update
    .mockResolvedValueOnce(null)
    .mockRejectedValueOnce(new Error('模拟写入失败'));
  const a = p.saveSlotTimes({ ...created, endMinute: 260 }, created);
  const duplicate = p.saveSlotTimes({ ...created, endMinute: 263 }, created);
  const b = p.saveSlotTimes({ ...other, startMinute: 415 }, other);
  api.query
    .mockResolvedValueOnce([{ ...created }, { ...other }])
    .mockResolvedValueOnce([]);
  const read = p.readPeriods(
    dayjs(created.date),
    'day',
    undefined,
    false,
    vi.fn(),
  );
  expect(await Promise.all([a, duplicate, b])).toEqual([true, false, false]);
  await read;
  expect(p.timeSlots.value).toEqual([{ ...created, endMinute: 260 }, other]);
  expect(api.update.mock.calls).toEqual([
    [{ id: created.id, endMinute: 260 }],
    [{ id: other.id, startMinute: 415 }],
  ]);
  expect(p.savingSlotTimes.size).toBe(0);
});

it('先切到下一天再收到拖动失败，只回滚上期时间，不覆盖查到的新标题', async () => {
  const p = useTrackerPeriods();
  const original = { ...created, title: '旧标题' };
  const refreshed = { ...created, title: '新标题' };
  const next = { ...created, id: '9', date: '2026-12-31' };
  let fail!: (reason: Error) => void;
  api.update.mockReturnValueOnce(
    new Promise((_, reject) => {
      fail = reject;
    }),
  );
  api.query
    .mockResolvedValueOnce([original])
    .mockResolvedValueOnce([])
    .mockResolvedValueOnce([next])
    .mockResolvedValueOnce([refreshed]);
  await p.readPeriods(dayjs(created.date), 'day', undefined, false, vi.fn());
  const save = p.saveSlotTimes({ ...original, startMinute: 140 }, original);
  await p.readPeriods(dayjs(next.date), 'day', undefined, false, vi.fn());
  expect(p.previousPeriodTimeSlots.value).toEqual([
    { ...refreshed, startMinute: 140 },
  ]);
  fail(new Error('模拟更新失败'));
  expect(await save).toBe(false);
  expect(p.timeSlots.value).toEqual([next]);
  expect(p.previousPeriodTimeSlots.value).toEqual([refreshed]);
  expect(p.savingSlotTimes.size).toBe(0);
});

it('拖动观影时迹只在结束分钟写入成功后通知首页', async () => {
  const p = useTrackerPeriods();
  const slot = { ...created, relateId: '901', relateType: 2 };
  const changed = vi.fn();
  const stop = useMediaTimeChanges().on(changed);
  try {
    api.update
      .mockResolvedValueOnce(null)
      .mockRejectedValueOnce(new Error('模拟失败'))
      .mockResolvedValueOnce(null);
    await p.saveSlotTimes({ ...slot, startMinute: slot.startMinute + 1 }, slot);
    await p.saveSlotTimes({ ...slot, endMinute: slot.endMinute + 1 }, slot);
    expect(changed).not.toHaveBeenCalled();
    await p.saveSlotTimes({ ...slot, endMinute: slot.endMinute + 1 }, slot);
    expect(changed.mock.calls.map(([kind]) => kind)).toEqual(['movie']);
  } finally {
    stop();
  }
});
