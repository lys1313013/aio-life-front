import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';

import dayjs from 'dayjs';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { timeCategoryRevision } from '#/api/core/time-tracker-category';

import TimeTracker from './analytics-time-tracker.vue';

const mocks = vi.hoisted(() => ({
  records: vi.fn(),
  categories: vi.fn(),
  render: vi.fn(),
}));
vi.mock('#/api/core/time-tracker', () => ({ queryByDateRange: mocks.records }));
vi.mock('#/api/core/time-tracker-category', async () => {
  const { ref } = await import('vue');
  return { listCategories: mocks.categories, timeCategoryRevision: ref(0) };
});
vi.mock('@vben/icons', () => ({
  IconifyIcon: { props: ['icon'], template: '<svg :data-icon="icon" />' },
}));
vi.mock('@vben/plugins/echarts', () => ({
  EchartsUI: { template: '<div />' },
  useEcharts: () => ({
    getChartInstance: () => null,
    renderEcharts: mocks.render,
  }),
}));
beforeEach(() => {
  vi.clearAllMocks();
  mocks.categories.mockResolvedValue([
    { id: 'category', name: '工作', color: '#5879ce', isTrackTime: 1 },
  ]);
  mocks.records.mockImplementation(async ({ condition }) => [
    {
      id: '9223372036854775807',
      date: condition.startDate,
      categoryId: 'category',
      startMinute: 60,
      endMinute: 65,
    },
    {
      id: '9223372036854775806',
      date: condition.endDate,
      categoryId: 'category',
      startMinute: 60,
      endMinute: 90,
    },
  ]);
});
enableAutoUnmount(afterEach);
afterEach(() => vi.useRealTimers());

function currentRecord(wrapper: ReturnType<typeof mountCard>) {
  return wrapper.get('.time-day-page-active .time-record-scroll button');
}

it('明细只显示时间、时长和分类图标，提示和编辑名称保留完整路径', async () => {
  mocks.categories.mockResolvedValueOnce([
    { id: 'parent', name: '工作', color: '#5879ce', icon: 'lucide:briefcase' },
    {
      id: 'category',
      parentId: 'parent',
      name: '开发',
      color: '#258967',
      icon: 'lucide:code',
      isTrackTime: 1,
    },
  ]);
  const wrapper = mountCard();
  await flushPromises();
  const row = currentRecord(wrapper);
  expect(row.text()).toBe('01:00 31m');
  expect(row.get('svg').attributes('data-icon')).toBe('lucide:code');
  expect(row.attributes('title')).toBe('工作 / 开发');
  expect(row.attributes('aria-label')).toBe('编辑时迹 01:00 31m 工作 / 开发');
});

it('编辑使用卡片当前日期、记录与分类，不再挂载第二个弹窗', async () => {
  const wrapper = mountCard();
  await flushPromises();
  await currentRecord(wrapper).trigger('click');
  const date = dayjs().format('YYYY-MM-DD');
  const record = expect.objectContaining({ id: '9223372036854775806', date });
  expect(wrapper.emitted('edit')).toEqual([[record, date, [record]]]);
  expect(wrapper.vm.categoryOptions).toMatchObject([
    { id: 'category', name: '工作' },
  ]);
  expect(mocks.categories).toHaveBeenCalledOnce();
});

it('本地修改分类后，短时间返回也更新卡片与编辑器快照', async () => {
  const wrapper = mountCard();
  await flushPromises();
  const visibility = vi
    .spyOn(document, 'visibilityState', 'get')
    .mockReturnValue('hidden');
  try {
    document.dispatchEvent(new Event('visibilitychange'));
    timeCategoryRevision.value++;
    await flushPromises();
    expect(wrapper.vm.categoryOptions).toBeUndefined();
    expect(mocks.categories).toHaveBeenCalledOnce();
    mocks.categories.mockResolvedValueOnce([
      { id: 'category', name: '更新后分类', isTrackTime: 1, color: '#556677' },
    ]);
    visibility.mockReturnValue('visible');
    document.dispatchEvent(new Event('visibilitychange'));
    await flushPromises();
    expect(mocks.categories).toHaveBeenCalledTimes(2);
    expect(wrapper.vm.categoryOptions).toMatchObject([
      { id: 'category', name: '更新后分类' },
    ]);
    expect(currentRecord(wrapper).attributes('title')).toBe('更新后分类');
  } finally {
    visibility.mockRestore();
  }
});

it('待记录时长累加零点至当前分钟的空档，时钟更新不重新请求', async () => {
  mocks.records.mockResolvedValueOnce([
    {
      id: '9223372036854775807',
      categoryId: 'category',
      date: dayjs().format('YYYY-MM-DD'),
      startMinute: 720,
      endMinute: 750,
    },
  ]);
  const wrapper = mountCard();
  await flushPromises();
  expect(wrapper.vm.unrecordedText).toBe('12h29m');
  await wrapper.setProps({ nowMinutes: 781 });
  expect(wrapper.vm.unrecordedText).toBe('12h30m');
  expect(mocks.records).toHaveBeenCalledTimes(1);
  mocks.records.mockResolvedValueOnce([]);
  await wrapper.vm.loadData();
  expect(wrapper.vm.unrecordedText).toBe('');
});

it('刷新失败保留时迹、图表和待记录时长，重试成功才更新', async () => {
  const wrapper = mountCard();
  await flushPromises();
  expect(wrapper.vm.unrecordedText).toBe('12h29m');
  expect(currentRecord(wrapper).get('svg').attributes('data-icon')).toBe(
    'lucide:tag',
  );
  const renders = mocks.render.mock.calls.length;
  mocks.records.mockRejectedValueOnce(new Error('offline'));
  await wrapper.vm.loadData();
  expect(wrapper.vm.unrecordedText).toBe('12h29m');
  expect(mocks.render).toHaveBeenCalledTimes(renders);
  expect(currentRecord(wrapper).attributes('title')).toBe('工作');
  expect(wrapper.vm.failed).toBe(true);
  await wrapper.vm.loadData();
  await flushPromises();
  expect(wrapper.vm.failed).toBe(false);
});
it('保存后查询使旧响应失效，明细和待记录时长一起使用最新结果', async () => {
  let finish!: (data: unknown[]) => void;
  mocks.records.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const wrapper = mountCard();
  await flushPromises();
  mocks.records.mockResolvedValueOnce([
    {
      id: 'new',
      categoryId: 'category',
      date: dayjs().format('YYYY-MM-DD'),
      startMinute: 100,
      endMinute: 120,
    },
  ]);
  await wrapper.vm.loadData(true);
  finish([
    { id: 'old', categoryId: 'category', startMinute: 60, endMinute: 90 },
  ]);
  await flushPromises();
  expect(wrapper.vm.unrecordedText).toBe('12h39m');
  expect(mocks.render).toHaveBeenCalledTimes(2);
});

it('首次加载失败提供重试，不显示成功空态', async () => {
  mocks.records.mockRejectedValueOnce(new Error('offline'));
  const wrapper = mountCard();
  await flushPromises();
  expect(wrapper.text()).not.toContain('今日暂无记录');
  await wrapper.get('button[aria-label="时迹加载失败，重试"]').trigger('click');
  await flushPromises();
  expect(wrapper.vm.failed).toBe(false);
  expect(currentRecord(wrapper).attributes('title')).toBe('工作');
});

function mountCard() {
  const wrapper = mount(TimeTracker, {
    props: { nowMinutes: 780, today: dayjs().format('YYYY-MM-DD') },
    global: { directives: { loading: {} } },
  });
  const surface = wrapper.get('.time-day-swipe');
  Object.defineProperty(surface.element, 'clientWidth', { value: 360 });
  return wrapper;
}

function pointer(type: string, x: number) {
  return new PointerEvent(type, {
    bubbles: true,
    clientX: x,
    clientY: 100,
    isPrimary: true,
    pointerId: 1,
    pointerType: 'touch',
  });
}

async function drag(wrapper: ReturnType<typeof mountCard>, dx: number) {
  wrapper
    .get('.time-day-swipe')
    .element.dispatchEvent(pointer('pointerdown', 200));
  window.dispatchEvent(pointer('pointermove', 200 + dx));
  await wrapper.vm.$nextTick();
  window.dispatchEvent(pointer('pointerup', 200 + dx));
  await flushPromises();
}

it('右滑前一天、左滑后一天；跨月刷新保留浏览日期且不进入未来', async () => {
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
  vi.setSystemTime(new Date('2026-03-01T12:00:00'));
  try {
    const wrapper = mountCard();
    await flushPromises();
    await drag(wrapper, -130);
    vi.advanceTimersByTime(360);
    await flushPromises();
    expect(mocks.records).toHaveBeenCalledTimes(1);
    await drag(wrapper, 130);
    expect(wrapper.vm.date).toBe('2026-03-01');
    expect(wrapper.get('.time-day-track').attributes('style')).toContain(
      '100%',
    );
    vi.advanceTimersByTime(360);
    await flushPromises();
    expect(wrapper.vm.date).toBe('2026-02-28');
    expect(wrapper.vm.unrecordedText).toBe('');
    expect(mocks.records).toHaveBeenLastCalledWith({
      condition: { startDate: '2026-02-27', endDate: '2026-03-01' },
    });
    expect(
      wrapper
        .get('.time-day-page-active [role="region"]')
        .attributes('aria-label'),
    ).toBe('2026-02-28时迹明细');
    await wrapper.vm.loadData();
    expect(mocks.records).toHaveBeenLastCalledWith({
      condition: { startDate: '2026-02-27', endDate: '2026-03-01' },
    });
    await drag(wrapper, -130);
    vi.advanceTimersByTime(360);
    await flushPromises();
    expect(wrapper.vm.date).toBe('2026-03-01');
  } finally {
    vi.useRealTimers();
  }
});

it('翻日失败保留已显示日期和记录，重试加载原目标日期', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  const wrapper = mountCard();
  await flushPromises();
  const today = dayjs().format('YYYY-MM-DD');
  mocks.records.mockRejectedValueOnce(new Error('offline'));
  await drag(wrapper, 130);
  vi.advanceTimersByTime(620);
  await flushPromises();
  expect(wrapper.vm.failed).toBe(true);
  expect(wrapper.vm.date).toBe(today);
  expect(currentRecord(wrapper).attributes('title')).toBe('工作');
  await wrapper.vm.loadData();
  expect(wrapper.vm.date).toBe(
    dayjs(today).subtract(1, 'day').format('YYYY-MM-DD'),
  );
  expect(wrapper.vm.failed).toBe(false);
});

it('午夜从后台返回只查询一次新当天，丢弃上一天迟到的刷新', async () => {
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
  vi.setSystemTime(new Date('2026-03-01T23:50:00'));
  const visibility = vi.spyOn(document, 'visibilityState', 'get');
  try {
    visibility.mockReturnValue('visible');
    const wrapper = mountCard();
    await flushPromises();
    let release!: (records: unknown[]) => void;
    mocks.records.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          release = resolve;
        }),
    );
    void wrapper.vm.loadData();
    await flushPromises();

    visibility.mockReturnValue('hidden');
    document.dispatchEvent(new Event('visibilitychange'));
    vi.setSystemTime(new Date('2026-03-02T00:01:00'));
    release([]);
    await flushPromises();
    expect(wrapper.vm.date).toBe('2026-03-01');
    expect(mocks.records).toHaveBeenCalledTimes(2);

    visibility.mockReturnValue('visible');
    document.dispatchEvent(new Event('visibilitychange'));
    await wrapper.setProps({ today: '2026-03-02' });
    await flushPromises();
    expect(mocks.records).toHaveBeenCalledTimes(3);
    expect(mocks.records).toHaveBeenLastCalledWith({
      condition: { startDate: '2026-03-01', endDate: '2026-03-02' },
    });
    expect(wrapper.vm.date).toBe('2026-03-02');
  } finally {
    visibility.mockRestore();
  }
});
