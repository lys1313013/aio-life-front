import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';

import dayjs from 'dayjs';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import CategoryTrendLineChart from './CategoryTrendLineChart.vue';

const mocks = vi.hoisted(() => ({ read: vi.fn(), render: vi.fn() }));
vi.mock('#/api/core/time-tracker', () => ({ queryByDateRange: mocks.read }));
vi.mock('@vben/plugins/echarts', () => ({
  EchartsUI: { template: '<div />' },
  useEcharts: () => ({ renderEcharts: mocks.render }),
}));
vi.mock('ant-design-vue', () => ({
  Card: { template: '<div><slot /></div>' },
}));

const categories = [
  { id: '1', name: '运动', color: '#225566' },
  { id: '2', parentId: '1', name: '跑步', color: '#336677' },
  { id: '3', name: '阅读', color: '#444455' },
];
const slot = (date: string, categoryId: string, minutes: number) => ({
  date,
  categoryId,
  startMinute: 0,
  endMinute: minutes - 1,
});
const latest = () => mocks.render.mock.lastCall?.[0];
function chart(statMode: 'day' | 'month' | 'week') {
  return mount(CategoryTrendLineChart, {
    props: { statMode, categories, selectedDate: dayjs('2026-01-04') },
  });
}
enableAutoUnmount(afterEach);
beforeEach(() => vi.resetAllMocks());

it.each([
  ['week', '2025-10-27', '2026-01-04', '1周'],
  ['month', '2025-04-01', '2026-01-31', '1月'],
] as const)(
  '%s 用完整活跃天数计算平均值，切换父子分类复用原始明细',
  async (mode, startDate, endDate, lastLabel) => {
    mocks.read.mockResolvedValue([
      slot('2026-01-02', '1', 20),
      slot('2026-01-02', '2', 40),
      slot('2026-01-04', '3', 11),
    ]);
    const wrapper = chart(mode);
    await flushPromises();
    expect(mocks.read).toHaveBeenCalledExactlyOnceWith({
      condition: { startDate, endDate },
    });
    expect(latest().xAxis.data.at(-1)).toBe(lastLabel);
    expect(latest().series[0].data.at(-1).value).toBe(30);
    expect(latest().series[1].data.at(-1).value).toBe(6);
    await wrapper.setProps({ selectedFilterCategoryIds: ['1', '2'] });
    await flushPromises();
    expect(mocks.read).toHaveBeenCalledOnce();
    expect(latest().series).toHaveLength(2);
    expect(latest().series[0].data.at(-1).value).toBe(20);
    expect(latest().series[1].data.at(-1).value).toBe(10);
    await wrapper.setProps({ refreshKey: 1 });
    await flushPromises();
    expect(mocks.read).toHaveBeenCalledTimes(2);
  },
);
it('日趋势保留闭区间 1 分钟，快速跨日后忽略旧响应', async () => {
  let release!: (data: unknown) => void;
  mocks.read
    .mockImplementationOnce(
      () =>
        new Promise((done) => {
          release = done;
        }),
    )
    .mockResolvedValueOnce([slot('2026-01-05', '2', 1)]);
  const wrapper = chart('day');
  await wrapper.setProps({ selectedDate: dayjs('2026-01-05') });
  await flushPromises();
  expect(mocks.read).toHaveBeenLastCalledWith({
    condition: { startDate: '2025-12-27', endDate: '2026-01-05' },
  });
  expect(latest().series[0].data.at(-1).value).toBe(1);
  release([slot('2026-01-04', '3', 90)]);
  await flushPromises();
  expect(latest().series[0].data.at(-1).value).toBe(1);
  expect(mocks.render).toHaveBeenCalledOnce();
});
