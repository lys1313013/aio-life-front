import { flushPromises, mount } from '@vue/test-utils';

import dayjs from 'dayjs';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import Exercise from './index.vue';

const mocks = vi.hoisted(() => ({
  query: vi.fn(),
  summary: vi.fn(),
  dictionary: vi.fn(),
  render: vi.fn(),
  gridOptions: undefined as any,
  mobile: false,
  reload: vi.fn(),
  loadData: vi.fn(),
  getTableData: vi.fn(),
}));
vi.mock('#/api/core/exerciseRecord', () => ({
  query: mocks.query,
  getStatisticsSummary: mocks.summary,
  getExerciseTypes: mocks.dictionary,
  deleteBatch: vi.fn(),
}));
const parent = { id: '9007199254740999', dictLabel: '模拟分组', isEnabled: 1 };
const directory = (items: any[]) => [
  parent,
  ...items.map((item) => ({ ...item, parentId: parent.id })),
];
vi.mock('@vben/preferences', async () => {
  const { ref } = await import('vue');
  return { usePreferences: () => ({ isMobile: ref(mocks.mobile) }) };
});
vi.mock('@vben/plugins/echarts', () => ({
  EchartsUI: { template: '<div />' },
  useEcharts: () => ({ renderEcharts: mocks.render }),
}));
vi.mock('#/adapter/vxe-table', () => ({
  useVbenVxeGrid: (options: any) => {
    mocks.gridOptions = options.gridOptions;
    return [
      {
        template: `<div>
          <slot name="exerciseType" :row="{ exerciseTypeId: '9223372036854775000' }" />
          <slot name="exerciseType" :row="{ exerciseTypeId: '9223372036854775001' }" />
          <slot name="exerciseType" :row="{ exerciseTypeId: '9223372036854775002' }" />
        </div>`,
      },
      { reload: mocks.reload, grid: mocks },
    ];
  },
}));
vi.mock('#/utils/dict-icon', () => ({
  getCategoryIcon: (icon?: string) =>
    icon ? { template: `<i data-icon="${icon}" />` } : null,
}));
vi.mock('#/adapter/modal-dialog', () => ({ appDialog: { confirm: vi.fn() } }));
vi.mock('#/components/app-modal', () => ({
  AppModal: { template: '<div><slot /></div>' },
}));
vi.mock('#/components/global-float-btn/index.vue', () => ({
  default: { template: '<div />' },
}));
vi.mock('./form-drawer.vue', () => ({ default: { template: '<div />' } }));
vi.mock('ant-design-vue', () => {
  const container = { template: '<div><slot /></div>' };
  return {
    Button: { template: '<button><slot /></button>' },
    Card: container,
    Popconfirm: container,
    RangePicker: { name: 'RangePicker', template: '<div />' },
    Select: container,
    Spin: container,
    Tag: container,
  };
});

const typeId = '9223372036854775000';
let wrapper: ReturnType<typeof mount>;
const queryPage = (page = 1, form = {}) =>
  mocks.gridOptions.proxyConfig.ajax.query(
    { page: { currentPage: page, pageSize: 20 } },
    form,
  );

function expectExerciseTotals(days: number, records: number) {
  expect(wrapper.findAll('.total-amount').map((item) => item.text())).toEqual([
    `${days}天`,
    `${records}条`,
  ]);
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  mocks.dictionary.mockResolvedValue(
    directory([{ id: typeId, dictLabel: '跑步', isEnabled: 1 }]),
  );
  mocks.query.mockReset().mockResolvedValue({
    items: [
      {
        id: '9223372036854775100',
        exerciseTypeId: typeId,
        exerciseDate: '2026-10-19',
        exerciseCount: 1,
      },
    ],
    total: 1005,
  });
  mocks.summary.mockResolvedValue([
    {
      exerciseTypeId: typeId,
      exerciseDate: '2026-10-19',
      exerciseCount: 2008,
      recordCount: 1004,
    },
    {
      exerciseTypeId: typeId,
      exerciseDate: '2023-01-01',
      exerciseCount: 2,
      recordCount: 1,
    },
  ]);
  wrapper = mount(Exercise);
});
afterEach(() => {
  wrapper.unmount();
  mocks.mobile = false;
  vi.useRealTimers();
});

it('桌面表格按分类 ID 显示图标和颜色，保留停用分类并兼容缺失配置', async () => {
  mocks.dictionary.mockResolvedValueOnce(
    directory([
      {
        id: typeId,
        dictLabel: '俯卧撑',
        icon: 'svg:push-up',
        color: '#123456',
        isEnabled: 0,
      },
      {
        id: '9223372036854775001',
        dictLabel: '跑步',
        icon: null,
        color: null,
        isEnabled: 1,
      },
    ]),
  );
  await queryPage();
  await flushPromises();
  const tags = wrapper.findAll('.category-tag');
  expect(tags.map((tag) => tag.text())).toEqual(['俯卧撑', '跑步', '未知类型']);
  expect(tags[0]!.get('i').attributes('data-icon')).toBe('svg:push-up');
  expect(tags[0]!.attributes('style')).toContain('color: #123456');
  for (const tag of tags.slice(1)) {
    expect(tag.find('i').exists()).toBe(false);
    expect(tag.attributes('style') || '').not.toContain('color:');
  }
});

it('统计独立于明细分页，跨年数据完整且大整数类型ID不失真', async () => {
  await queryPage();
  await flushPromises();
  expect(wrapper.findAll('.total-label').map((item) => item.text())).toEqual([
    '运动天数',
    '记录条数',
  ]);
  expectExerciseTotals(2, 1005);
  expect(mocks.query).toHaveBeenCalledTimes(1);
  expect(mocks.summary).toHaveBeenCalledTimes(1);
  await queryPage(2);
  expect(mocks.summary).toHaveBeenCalledTimes(1);
  expect(mocks.query).toHaveBeenCalledTimes(2);
  expect(mocks.gridOptions.columns).toBeDefined();
  await vi.advanceTimersByTimeAsync(100);
  expect(
    mocks.render.mock.calls.some(([chart]) =>
      chart.series?.[0]?.data?.includes(2008),
    ),
  ).toBe(true);
});

it('日期筛选同时提交给分页和统计，空结果清除旧图表', async () => {
  await queryPage();
  await vi.advanceTimersByTimeAsync(100);
  await wrapper
    .findComponent({ name: 'RangePicker' })
    .vm.$emit('update:value', [dayjs('2023-01-01'), dayjs('2023-02-01')]);
  mocks.summary.mockResolvedValue([]);
  await queryPage(1, { exerciseTypeId: typeId, description: '测试' });
  expect(mocks.summary).toHaveBeenLastCalledWith({
    exerciseTypeId: typeId,
    description: '测试',
    startDate: '2023-01-01',
    endDate: '2023-02-28',
  });
  expect(mocks.query.mock.calls.at(-1)?.[0].condition).toEqual(
    mocks.summary.mock.calls.at(-1)?.[0],
  );
  await vi.advanceTimersByTimeAsync(100);
  expectExerciseTotals(0, 0);
  expect(mocks.render.mock.calls.at(-1)?.[0].series[0].data).toEqual([]);
});

it('迟到的统计不能覆盖新筛选，失败保留内容并允许重试', async () => {
  let resolve!: (value: unknown) => void;
  mocks.summary.mockImplementationOnce(
    () =>
      new Promise((done) => {
        resolve = done;
      }),
  );
  const older = queryPage();
  await flushPromises();
  mocks.summary.mockResolvedValueOnce([]);
  await queryPage(1, { exerciseTypeId: typeId });
  resolve([
    {
      exerciseTypeId: typeId,
      exerciseDate: '2020-01-01',
      exerciseCount: 1,
      recordCount: 1,
    },
  ]);
  await older;
  await flushPromises();
  expectExerciseTotals(0, 0);
  mocks.summary.mockRejectedValueOnce(new Error('模拟失败'));
  await queryPage(1, { exerciseTypeId: typeId });
  expectExerciseTotals(0, 0);
  await wrapper.get('button[aria-label="重试运动统计"]').trigger('click');
  await flushPromises();
  expect(wrapper.find('button[aria-label="重试运动统计"]').exists()).toBe(
    false,
  );
  expectExerciseTotals(2, 1005);
});

it('类型较多时按次数降序分页展示图例，保留停用项名称并隐藏未匹配的 ID', async () => {
  const disabledId = '9223372036854775001';
  const missingId = '9223372036854775002';
  const longName = '名称很长的自定义运动类型';
  const types = Array.from({ length: 200 }, (_, i) => ({
    id: `9007199254741${String(i).padStart(4, '0')}`,
    dictLabel: `类型${i}`,
    isEnabled: 1,
  }));
  mocks.dictionary.mockResolvedValueOnce(
    directory([
      ...types,
      { id: disabledId, dictLabel: longName, isEnabled: 0 },
    ]),
  );
  const point = (exerciseTypeId: string, exerciseDate = '2026-10-19') => ({
    exerciseTypeId,
    exerciseDate,
    exerciseCount: 20,
    recordCount: 2,
  });
  mocks.summary.mockResolvedValue([
    ...types.slice(0, 17).map((item) => point(item.id)),
    point(disabledId),
    point(disabledId, '2026-10-18'),
    point(missingId),
  ]);
  await queryPage();
  await vi.advanceTimersByTimeAsync(100);
  expect(mocks.dictionary).toHaveBeenCalledTimes(1);
  const pie = mocks.render.mock.calls.find(
    ([chart]) => chart.series[0]?.type === 'pie',
  )?.[0];
  expect(pie.legend).toMatchObject({
    type: 'scroll',
    orient: 'horizontal',
    bottom: '2%',
  });
  const bar = mocks.render.mock.calls.find(
    ([chart]) => chart.series[0]?.type === 'bar',
  )?.[0];
  expect(bar.legend.bottom).toBe(pie.legend.bottom);
  expect(bar.legend.data).toEqual(pie.legend.data);
  expect(pie.legend.data).toHaveLength(19);
  expect(pie.series[0].label.position).toBe('outside');
  expect(pie.series[0].labelLayout.hideOverlap).toBe(true);
  for (const [index, item] of pie.series[0].data.entries()) {
    expect(item.label.show).toBe(index < 6);
    expect(item.labelLine.show).toBe(item.label.show);
  }
  expect(pie.series[0].data).toHaveLength(19);
  expect(pie.series[0].data[0]).toMatchObject({
    name: longName,
    value: 2,
    tooltip: { formatter: expect.stringContaining('10.00%') },
  });
  expect(pie.legend.formatter(longName)).toContain('…');
  const labels = pie.media.map((layout: any) =>
    layout.option.series[0].label.formatter({ dataIndex: 0 }),
  );
  expect(labels).toEqual([
    '名称很长的自…\n10.00%',
    '名称很长的自…\n2次 (10.00%)',
  ]);
  expect(pie.series[0].data).toContainEqual(
    expect.objectContaining({ name: '未知类型', value: 1 }),
  );
  expect(JSON.stringify(pie)).not.toContain(missingId);
  expectExerciseTotals(2, 40);
});

it('运动日历按类型分行，五个图标后显示剩余类型数，按运动量排序且保留完整明细', async () => {
  const categories = Array.from({ length: 7 }, (_, i) => ({
    id: String(90 + i),
    dictLabel: `模拟运动${i}`,
    icon: `mdi:fixture-${i}`,
    isEnabled: 1,
  }));
  const points = categories.flatMap((_, i) =>
    categories.slice(0, i + 1).map((item, j) => ({
      exerciseDate: `2023-01-0${i + 1}`,
      exerciseTypeId: item.id,
      exerciseCount: j,
      recordCount: j === 0 ? 2 : 1,
    })),
  );
  mocks.dictionary.mockResolvedValueOnce(directory(categories));
  mocks.summary.mockResolvedValueOnce(points);
  await wrapper
    .findComponent({ name: 'RangePicker' })
    .vm.$emit('update:value', [dayjs('2022-12-01'), dayjs('2023-01-01')]);
  await queryPage();
  await flushPromises();
  const calendar = wrapper.get('.exercise-calendar');
  expect(calendar.text()).toContain('运动 7 天');
  const days = calendar.findAll('.calendar-dates button');
  const layouts = [[1], [2], [3], [2, 2], [3, 2], [3, 2], [3, 2]];
  for (const [i, layout] of layouts.entries()) {
    const rows = days[i]!.findAll('.icon-row');
    expect(rows.map((row) => row.findAll('i').length)).toEqual(layout);
    expect(days[i]!.text()).toBe(i < 5 ? String(i + 1) : `${i + 1}+${i - 4}`);
  }
  expect(days[6]!.get('i').attributes('data-icon')).toBe('mdi:fixture-6');
  expect(days[6]!.attributes('aria-label')).toContain('8 条运动记录');
  await days[6]!.trigger('click');
  expect(days[6]!.attributes('aria-expanded')).toBe('true');
  expect(calendar.text()).toContain('7 种运动');
  expect(calendar.text()).toContain('模拟运动0');
  await calendar.get('[aria-label="关闭运动明细"]').trigger('click');
  expect(
    calendar.get('[aria-label="运动日历下个月"]').attributes('disabled'),
  ).toBeDefined();
  await calendar.get('[aria-label="运动日历上个月"]').trigger('click');
  expect(calendar.text()).toContain('2022年12月');
  expect(calendar.text()).toContain('运动 0 天');
  expect(
    calendar.get('[aria-label="运动日历上个月"]').attributes('disabled'),
  ).toBeDefined();
  expect(mocks.summary).toHaveBeenCalledTimes(1);
});

it('同名运动按二级 ID 分开统计，不同分组在图例中显示路径', async () => {
  const another = '9223372036854775001';
  mocks.dictionary.mockResolvedValueOnce([
    parent,
    { id: '92', dictLabel: '其他训练' },
    { id: typeId, parentId: parent.id, dictLabel: '臂屈伸' },
    { id: another, parentId: '92', dictLabel: '臂屈伸' },
  ]);
  mocks.summary.mockResolvedValueOnce(
    [typeId, another].map((exerciseTypeId) => ({
      exerciseTypeId,
      exerciseDate: '2026-12-21',
      exerciseCount: 10,
      recordCount: 1,
    })),
  );
  await queryPage();
  await vi.advanceTimersByTimeAsync(100);
  const bars = mocks.render.mock.calls.find(
    ([chart]) => chart.series[0]?.type === 'bar',
  )?.[0];
  expect(bars.legend.data).toEqual(['模拟分组 / 臂屈伸', '其他训练 / 臂屈伸']);
  expect(
    bars.series.slice(0, 2).map((item: { data: number[] }) => item.data),
  ).toEqual([[1], [1]]);
});

it('切换运动筛选后，先发后到的旧列表不能盖掉当前筛选', async () => {
  let resolve!: (value: unknown) => void;
  mocks.query.mockReturnValueOnce(
    new Promise((done) => {
      resolve = done;
    }),
  );
  const older = queryPage(1, { exerciseTypeId: parent.id });
  await flushPromises();
  const current = await queryPage(1, { exerciseTypeId: typeId });
  resolve({ items: [], total: 0 });
  expect(await older).toEqual(current);
});

it('窄屏明细未知总数可续页，保留失败页，按实际行数去重并停止', async () => {
  wrapper.unmount();
  mocks.mobile = true;
  wrapper = mount(Exercise);
  const first = { id: '9007199254740993' };
  const second = { id: '9007199254740994' };
  mocks.getTableData.mockReturnValue({ fullData: [first] });
  mocks.query
    .mockResolvedValueOnce({ items: [first], total: null })
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce({ items: [first, second], total: 2 });
  await queryPage();
  const scroll = () => window.dispatchEvent(new Event('scroll'));
  scroll();
  await flushPromises();
  scroll();
  expect(mocks.query).toHaveBeenCalledTimes(2);
  await wrapper.get('button[aria-label="重试加载运动记录"]').trigger('click');
  await flushPromises();
  scroll();
  expect(mocks.loadData).toHaveBeenCalledWith([first, second]);
  expect(mocks.query.mock.calls.map(([args]) => args.page)).toEqual([1, 2, 2]);
});

it('窄屏切换筛选后，旧续页失败不能干扰新请求或继续请求旧页', async () => {
  wrapper.unmount();
  mocks.mobile = true;
  wrapper = mount(Exercise);
  let rejectOld!: (error: Error) => void;
  let finishNew!: (value: unknown) => void;
  mocks.query
    .mockResolvedValueOnce({ items: [{ id: '1' }], total: 3 })
    .mockReturnValueOnce(
      new Promise((_, reject) => {
        rejectOld = reject;
      }),
    )
    .mockReturnValueOnce(
      new Promise((resolve) => {
        finishNew = resolve;
      }),
    );
  await queryPage();
  window.dispatchEvent(new Event('scroll'));
  const current = queryPage(1, { description: '新条件' });
  rejectOld(new Error('offline'));
  await flushPromises();
  window.dispatchEvent(new Event('scroll'));
  finishNew({ items: [], total: null });
  await current;
  window.dispatchEvent(new Event('scroll'));
  expect(mocks.query.mock.calls.map(([args]) => args.page)).toEqual([1, 2, 1]);
  expect(wrapper.find('button[aria-label="重试加载运动记录"]').exists()).toBe(
    false,
  );
  expect(mocks.loadData).not.toHaveBeenCalled();
});

it('窄屏首屏失败允许主动重试，不把失败视作末页或触发续页', async () => {
  wrapper.unmount();
  mocks.mobile = true;
  wrapper = mount(Exercise);
  mocks.query.mockRejectedValueOnce(new Error('offline'));
  await expect(queryPage()).rejects.toThrow('offline');
  window.dispatchEvent(new Event('scroll'));
  expect(mocks.query).toHaveBeenCalledTimes(1);
  expect(wrapper.text()).not.toContain('已经到底啦');
  await wrapper.get('button[aria-label="重试加载运动记录"]').trigger('click');
  expect(mocks.reload).toHaveBeenCalledOnce();
  await queryPage();
  expect(wrapper.find('button[aria-label="重试加载运动记录"]').exists()).toBe(
    false,
  );
});
