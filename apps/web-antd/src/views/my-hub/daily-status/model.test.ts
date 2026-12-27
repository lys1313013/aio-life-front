import type { StatusDay } from './model';

import { ref } from 'vue';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  dateSpan,
  distribution,
  groups,
  groupStickers,
  monthSummary,
  moveMonth,
  readDay,
  ringHit,
  stickerSvg,
} from './model';
import { useDailyStatus } from './useDailyStatus';

const api = vi.hoisted(() => ({
  listDailyStatus: vi.fn(),
  listDailyStatusOptions: vi.fn(),
  createDailyStatus: vi.fn(),
  updateDailyStatus: vi.fn(),
  batchDailyStatus: vi.fn(),
  deleteDailyStatus: vi.fn(),
}));

vi.mock('#/api/core/daily-status', () => api);

function row(
  statusDate: string,
  statusText = '上班',
  stickerKey: null | string = null,
): StatusDay {
  return { id: '9100000000000001', statusDate, statusText, stickerKey };
}

function pending<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

describe('每日状态日历', () => {
  it('识别闰日、倒序和跨年，包含起止日', () => {
    expect(dateSpan('2028-12-31', '2028-01-01')).toEqual({
      days: 366,
      startDate: '2028-01-01',
      endDate: '2028-12-31',
    });
    expect(dateSpan('2026-12-30', '2027-01-02').days).toBe(4);
    expect(dateSpan('2026-12-30', '2026-12-30').days).toBe(1);
    expect(moveMonth('2026-12', 1)).toBe('2027-01');
    expect(moveMonth('2026-01', -1)).toBe('2025-12');
    expect(moveMonth('1000-01', -1)).toBe('1000-01');
  });

  it('完整文字分组，贴纸、返回顺序和空白日不影响统计', () => {
    const days = [
      row('2026-12-26', '出差', 'flight'),
      row('2026-01-01', '去杭州出差'),
      row('2026-12-13', '休息'),
      row('2026-12-05', '出差', 'train'),
      row('2026-12-01', '上班'),
      row('2026-12-24', '上班', 'work'),
      row('2027-01-01', '出差'),
    ];
    const result = distribution(days, '2026-12', false);
    expect(result.total).toBe(5);
    expect(result.rows.map((r) => r.text)).toEqual(['上班', '出差', '休息']);
    expect(result.rows[1]?.percent).toBe('40%');
    expect(ringHit(146, 80, result.rows)).toBe('上班');
    expect(ringHit(80, 146, result.rows)).toBe('出差');
    expect(ringHit(80, 80, result.rows)).toBe('');
    const year = distribution(days, '2026', true);
    expect(year.total).toBe(6);
    const months = monthSummary(2026, year.rows, '出差');
    expect(months[0]?.count).toBe(0);
    expect(months[11]?.count).toBe(2);
    expect(Number.parseFloat(months[11]!.bars[0]!.width)).toBeCloseTo(200 / 31);
    expect(distribution([], '2026', false)).toEqual({ total: 0, rows: [] });
    expect(
      distribution([row('2026-01-01', '__proto__')], '2026', false).rows[0]
        ?.percent,
    ).toBe('100%');
  });

  it('内置图标标识唯一，只渲染本地已知资源', () => {
    const icons = groups.flatMap(({ key }) => {
      const choices = groupStickers(key);
      expect(choices).toHaveLength(12);
      return choices;
    });
    expect(new Set(icons.map((i) => i.key)).size).toBe(72);
    for (const item of icons) {
      const light = stickerSvg(item.key, false);
      expect(light).toContain(item.light);
      expect(stickerSvg(item.key, true)).toContain(item.dark);
      expect(light).not.toMatch(/currentColor|stamp-shade|<script/);
    }
    expect(stickerSvg('<svg>', false)).toBe('');
    expect(() => readDay({ ...row('2026-01-01'), id: null })).toThrow();
  });
});

describe('每日状态编辑', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    api.listDailyStatus.mockResolvedValue([]);
    api.listDailyStatusOptions.mockResolvedValue({ items: [], total: 0 });
  });

  it('旧刷新与重复提交不覆盖新记录，注销后不写回旧账号', async () => {
    const ds = useDailyStatus(ref(false), vi.fn());
    const date = ds.today;
    await ds.refresh();
    const stale = pending<StatusDay[]>();
    api.listDailyStatus.mockReturnValueOnce(stale.promise);
    const refresh = ds.refresh();
    await ds.pickDay(date);
    ds.editText('  上班  ');
    const creating = pending<StatusDay>();
    api.createDailyStatus.mockReturnValueOnce(creating.promise);
    const save = ds.save();
    await ds.save();
    expect(api.createDailyStatus).toHaveBeenCalledTimes(1);
    expect(api.createDailyStatus).toHaveBeenCalledWith({
      statusDate: date,
      statusText: '上班',
      stickerKey: null,
    });
    creating.resolve(row(date));
    await save;
    stale.resolve([]);
    await refresh;
    expect(ds.summary.total).toBe(1);
    await ds.pickDay(date);
    ds.editText('出差');
    const update = pending<StatusDay>();
    api.updateDailyStatus.mockReturnValueOnce(update.promise);
    const previous = ds.save();
    ds.reset();
    await ds.refresh();
    update.resolve(row(date, '出差'));
    await previous;
    expect(ds.summary.total).toBe(0);
    expect(ds.recent).toEqual([]);
  });

  it('历史分页异常不丢已有选项，重试同一页，取消不写入', async () => {
    const ds = useDailyStatus(ref(false), vi.fn());
    await ds.refresh();
    api.listDailyStatusOptions
      .mockResolvedValueOnce({ items: [row(ds.today)], total: null })
      .mockRejectedValueOnce(new Error('获取失败'))
      .mockResolvedValueOnce({ items: [row(ds.today, '出差')], total: 2 });
    await ds.pickDay(ds.today);
    expect(ds.group).toBe('recent');
    await ds.history();
    expect(ds.recent).toHaveLength(1);
    expect(ds.historyError).toBe('获取失败');
    await ds.history();
    expect(api.listDailyStatusOptions.mock.calls.map(([page]) => page)).toEqual(
      [1, 2, 2],
    );
    expect(ds.hasMore).toBe(false);
    ds.pickOption(ds.recent[0]!);
    ds.pickSticker(groupStickers('daily')[0]!);
    expect(ds.draft.statusText).toBe('上班');
    ds.close();
    expect(api.createDailyStatus).not.toHaveBeenCalled();
  });

  it('全有记录不弹窗，取消批量后忽略迟到的范围预览', async () => {
    const notify = vi.fn();
    const ds = useDailyStatus(ref(false), notify);
    const date = ds.today;
    await ds.refresh();
    ds.toggleBatch();
    await ds.pickDay(date);
    api.listDailyStatus.mockResolvedValueOnce([row(date)]);
    await ds.pickDay(date);
    expect(ds.editor).toBeNull();
    expect(ds.start).toBe('');
    expect(ds.summary.total).toBe(1);
    expect(notify).toHaveBeenCalledWith('所选日期均已有记录');
    await ds.pickDay(date);
    const task = pending<StatusDay[]>();
    api.listDailyStatus.mockReturnValueOnce(task.promise);
    const preview = ds.pickDay(date);
    ds.toggleBatch();
    task.resolve([]);
    await preview;
    expect(ds.editor).toBeNull();
    expect(ds.batch).toBe(false);
  });

  it('预览后另一端填写同一天时不覆盖，不把未写入的文字记入历史', async () => {
    const ds = useDailyStatus(ref(false), vi.fn());
    const date = ds.today;
    await ds.refresh();
    ds.toggleBatch();
    await ds.pickDay(date);
    await ds.pickDay(date);
    expect(ds.editor?.range?.skipped).toBe(0);
    ds.editText('出差');
    api.batchDailyStatus.mockResolvedValueOnce({
      insertedCount: 0,
      skippedCount: 1,
      records: [row(date, '生病')],
    });
    await ds.save();
    expect(ds.summary.rows[0]?.text).toBe('生病');
    expect(ds.recent).toEqual([]);
    expect(ds.editor).toBeNull();
  });

  it('保存失败保留草稿，重试成功后历史请求返回前可重用新图标', async () => {
    const ds = useDailyStatus(ref(false), vi.fn());
    const date = ds.today;
    await ds.refresh();
    await ds.pickDay(date);
    ds.pickSticker(groupStickers('daily')[0]!);
    api.createDailyStatus
      .mockRejectedValueOnce(new Error('保存失败'))
      .mockResolvedValueOnce(row(date, '居家', 'home'));
    await ds.save();
    expect(ds.saveError).toBe('保存失败');
    expect(ds.draft.statusText).toBe('居家');
    expect(ds.summary.total).toBe(0);
    expect(ds.recent).toEqual([]);
    await ds.save();
    expect(ds.recent).toEqual([{ statusText: '居家', stickerKey: 'home' }]);
    expect(ds.summary.total).toBe(1);
  });
});
