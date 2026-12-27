<script lang="ts" setup>
import type { Dayjs } from 'dayjs';

import type { EchartsUIType } from '@vben/plugins/echarts';

import type { VbenFormProps } from '#/adapter/form';
import type { VxeGridProps } from '#/adapter/vxe-table';
import type { ExerciseStatisticsPoint } from '#/api/core/exerciseRecord';

import {
  computed,
  onBeforeUnmount,
  onMounted,
  reactive,
  ref,
  watch,
} from 'vue';

import { EchartsUI, useEcharts } from '@vben/plugins/echarts';
import { usePreferences } from '@vben/preferences';

import {
  ColumnWidthOutlined,
  DeleteOutlined,
  EditOutlined,
  ReloadOutlined,
} from '@ant-design/icons-vue';
import {
  Button,
  Card,
  Popconfirm,
  RangePicker,
  Spin,
  Tag,
} from 'ant-design-vue';

import { appDialog } from '#/adapter/modal-dialog';
import { useVbenVxeGrid } from '#/adapter/vxe-table';
import {
  deleteBatch,
  getStatisticsSummary,
  query,
} from '#/api/core/exerciseRecord';
import { MAX_PAGE_SIZE } from '#/api/pagination';
import { AppModal as Modal } from '#/components/app-modal';
import ExerciseTypeField from '#/components/ExerciseTypeField.vue';
import GlobalFloatBtn from '#/components/global-float-btn/index.vue';
import { getCategoryIcon } from '#/utils/dict-icon';
import { useExerciseTypes } from '#/utils/exercise-types';

import ExerciseCalendar from './components/ExerciseCalendar.vue';
import FormDrawerDemo from './form-drawer.vue';

interface RowType {
  id: string;
  userId: string;
  exerciseTypeId: string;
  exerciseCount: number;
  exerciseDate: string;
  description: string;
}

// 图表相关引用
const lineChartRef = ref<EchartsUIType>();
const pieChartRef = ref<EchartsUIType>();
const dailyChartRef = ref<EchartsUIType>();
const { renderEcharts: renderLineChart } = useEcharts(lineChartRef);
const { renderEcharts: renderPieChart } = useEcharts(pieChartRef);
const { renderEcharts: renderDailyChart } = useEcharts(dailyChartRef);
const { isMobile } = usePreferences();

// 运动类型筛选
const selectedExerciseType = ref<string | undefined>(undefined);
// 每日统计时间区间筛选
const globalDateRange = ref<[Dayjs, Dayjs] | undefined>(undefined);

const filterTypeId = ref<string>();
const {
  types: exerciseTypes,
  failed: typesFailed,
  load: loadExerciseTypes,
} = useExerciseTypes();
const typesById = computed(() => {
  const items = exerciseTypes.value.filter((item) => item.parentId);
  const parents = new Map(
    exerciseTypes.value
      .filter((item) => !item.parentId)
      .map((item) => [item.id, item.dictLabel]),
  );
  const counts = new Map<string, number>();
  for (const item of items)
    counts.set(item.dictLabel, (counts.get(item.dictLabel) ?? 0) + 1);
  const seen = new Map<string, number>();
  return new Map(
    items.map((item) => {
      const parent = parents.get(item.parentId!);
      const path = parent
        ? [parent, item.dictLabel].join(' / ')
        : item.dictLabel;
      const title = counts.get(item.dictLabel) === 1 ? item.dictLabel : path;
      const occurrence = (seen.get(title) ?? 0) + 1;
      seen.set(title, occurrence);
      return [
        item.id,
        {
          label: occurrence === 1 ? title : `${title}（${occurrence}）`,
          path,
          icon: getCategoryIcon(item.icon),
          color: item.color,
        },
      ] as const;
    }),
  );
});
const dailyTypes = computed(() => {
  const id = filterTypeId.value;
  if (!id) return exerciseTypes.value;
  const row = exerciseTypes.value.find((item) => item.id === id);
  return exerciseTypes.value.filter(
    (item) =>
      item.id === id || item.id === row?.parentId || item.parentId === id,
  );
});

const statisticsData = ref<ExerciseStatisticsPoint[]>([]);
const statisticsLoading = ref(false);
const statisticsError = ref(false);
let statisticsGeneration = 0;
let statisticsKey = '';
const calendarRange = ref<{ endDate?: string; startDate?: string }>();
let listRevision = 0;
let latestPage: ReturnType<typeof query>;

const getExerciseTypeLabel = (id: string) =>
  typesById.value.get(id)?.label || '未知类型';

// 手机卡片沿用按运动类型 ID 派生的标签颜色
const typeColorMap = [
  'blue',
  'green',
  'orange',
  'purple',
  'cyan',
  'magenta',
  'gold',
  'geekblue',
  'volcano',
];
const getExerciseTypeColor = (value: string) => {
  if (!value) return 'default';
  let hash = 0;
  for (let i = 0; i < value.length; i++) {
    hash = (hash * 31 + value.charCodeAt(i)) >>> 0;
  }
  return typeColorMap[hash % typeColorMap.length];
};

// 接口每一项就是一个运动日内的一个类型，不再从明细记录去重。
const monthlyStats = computed(() => {
  const monthlyData: Record<string, Record<string, number>> = {};
  for (const point of statisticsData.value) {
    const month = point.exerciseDate.slice(0, 7);
    const values = (monthlyData[month] ??= {});
    values[point.exerciseTypeId] = (values[point.exerciseTypeId] ?? 0) + 1;
  }
  return monthlyData;
});

const exerciseTypeStats = computed(() => {
  const counts = new Map<string, number>();
  for (const point of statisticsData.value) {
    const id = point.exerciseTypeId;
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return Array.from(counts, ([id, value]) => ({
    id,
    name: getExerciseTypeLabel(id),
    value,
  })).sort((a, b) => b.value - a.value);
});

const exerciseDays = computed(
  () => new Set(statisticsData.value.map((point) => point.exerciseDate)).size,
);
const recordCount = computed(() =>
  statisticsData.value.reduce((sum, point) => sum + point.recordCount, 0),
);

// 计算按天统计数据（支持按运动类型筛选）
const dailyStats = computed(() => {
  // 使用Map来统计每天的运动数量
  const dailyData = new Map<string, number>();

  // 时间区间过滤
  let startDate = '';
  let endDate = '';
  if (globalDateRange.value && globalDateRange.value.length === 2) {
    // 对于月份选择器，过滤区间应为所选月份的第一天和最后一天
    startDate = globalDateRange.value[0].startOf('month').format('YYYY-MM-DD');
    endDate = globalDateRange.value[1].endOf('month').format('YYYY-MM-DD');
  }

  statisticsData.value.forEach((row) => {
    if (row.exerciseDate) {
      // 如果选择了特定运动类型，只统计该类型
      if (row.exerciseTypeId !== selectedExerciseType.value) {
        return;
      }

      // 过滤时间区间
      if (
        startDate &&
        endDate &&
        (row.exerciseDate < startDate || row.exerciseDate > endDate)
      ) {
        return;
      }

      const dateStr = row.exerciseDate;
      const currentCount = dailyData.get(dateStr) || 0;
      dailyData.set(dateStr, currentCount + (Number(row.exerciseCount) || 0));
    }
  });

  // 按日期排序并转换为数组
  const sortedEntries = Array.from(dailyData.entries()).sort((a, b) =>
    a[0].localeCompare(b[0]),
  );

  return {
    dates: sortedEntries.map(([date]) => date),
    counts: sortedEntries.map(([, count]) => count),
  };
});

// 更新图表
const updateCharts = () => {
  const monthlyData = monthlyStats.value;
  const typeData = exerciseTypeStats.value;

  // 两张图使用相同顺序，确保相同类型分配到相同颜色。
  const allTypes = typeData.map((item) => item.name);

  // 准备柱状图数据，按类型分组
  const monthKeys = Object.keys(monthlyData).sort();

  // 计算每月总计
  const monthlyTotals = monthKeys.map((monthKey) => {
    let total = 0;
    Object.values(monthlyData[monthKey] || {}).forEach((count) => {
      total += count;
    });
    return total;
  });

  const seriesData = typeData.map(({ id, name }) => {
    return {
      name,
      type: 'bar',
      stack: '总量', // 堆叠显示
      data: monthKeys.map((monthKey) => {
        return monthlyData[monthKey]?.[id] || 0;
      }),
      label: {
        show: true,
        position: 'inside',
        formatter: (params: any) => {
          return params.value > 0 ? params.value : '';
        },
        fontSize: 10,
        color: '#fff',
      },
      labelLayout: { hideOverlap: true },
      emphasis: {
        focus: 'series',
      },
    };
  });

  // 添加一个系列显示每月总数（放在柱子顶部）
  seriesData.push({
    name: '本月合计',
    type: 'bar',
    data: monthlyTotals,
    barGap: '-100%', // 覆盖在柱子顶部
    z: 10,
    label: {
      show: true,
      position: 'top',
      formatter: (params: any) => {
        return params.value > 0 ? `${params.value}` : '';
      },
      fontSize: 12,
      color: '#666',
    },
    itemStyle: {
      color: 'transparent', // 透明柱子，只显示label
    },
    emphasis: {
      disabled: true,
    } as any,
  } as any);

  const shortTypeName = (name: string) => {
    const chars = Array.from(name);
    return chars.length > 7 ? `${chars.slice(0, 6).join('')}…` : name;
  };
  const typeLegend = {
    data: allTypes,
    bottom: '2%',
    type: 'scroll',
    orient: 'horizontal',
    tooltip: { show: true },
    formatter: shortTypeName,
    itemWidth: 20,
    pageButtonGap: 16,
    animationDurationUpdate: 250,
  } as const;

  // 渲染柱状图（按类型分类显示）
  renderLineChart({
    tooltip: {
      trigger: 'axis',
      axisPointer: {
        type: 'shadow',
      },
      formatter: (params: any) => {
        const month = params[0].name;
        let result = `<div style="font-weight:bold;margin-bottom:5px;">${month}</div>`;
        let total = 0;
        // 按值排序，大的显示在前面
        const sortedParams = [...params].sort((a, b) => b.value - a.value);
        sortedParams.forEach((item: any) => {
          // 排除本月合计这个透明系列
          if (item.seriesName !== '本月合计' && item.value > 0) {
            result += `<div style="display:flex;align-items:center;gap:4px;">
              <span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${item.color};"></span>
              <span style="flex:1;">${item.seriesName}:</span>
              <span style="font-weight:bold;">${item.value}次</span>
            </div>`;
            total += item.value;
          }
        });
        result += `<div style="border-top:1px solid #eee;margin-top:5px;padding-top:5px;font-weight:bold;">
          本月合计: ${total}次
        </div>`;
        return result;
      },
    },
    legend: typeLegend,
    grid: {
      left: '3%',
      right: '4%',
      bottom: 44,
      top: 36,
      containLabel: true,
    },
    xAxis: {
      type: 'category',
      data: monthKeys,
      axisLabel: {
        rotate: 45,
        interval: isMobile.value ? 0 : 'auto',
      },
    },
    yAxis: {
      type: 'value',
      name: '运动次数',
      axisLabel: {
        formatter: '{value}次',
      },
      splitLine: {
        lineStyle: {
          type: 'dashed',
        },
      },
    },
    series: seriesData as any,
  });

  // 底部留给分页图例，圆环周围只常驻次数最高的六项。
  const totalTimes = statisticsData.value.length;
  const legendHeightPercent = totalTimes > 0 ? 16 : 0;
  const pieData = typeData.map(({ name, value }, index) => {
    const show = index < 6;
    const percent = ((value / totalTimes) * 100).toFixed(2);
    return {
      name,
      value,
      percent,
      label: { show },
      labelLine: { show },
      tooltip: { formatter: `{b}: {c}次 (${percent}%)` },
    };
  });
  const formatPieLabel =
    (compact: boolean) =>
    ({ dataIndex }: { dataIndex: number }) => {
      const item = pieData[dataIndex];
      if (!item) return '';
      const detail = compact
        ? `${item.percent}%`
        : `${item.value}次 (${item.percent}%)`;
      return `${shortTypeName(item.name)}\n${detail}`;
    };
  renderPieChart({
    title: {
      text: `{value|${totalTimes}}\n{label|总次数}`,
      left: '50%',
      top: `${(100 - legendHeightPercent) / 2}%`,
      textAlign: 'center',
      textVerticalAlign: 'middle',
      padding: 0,
      textStyle: {
        rich: {
          value: { fontSize: 20, fontWeight: 'bold', lineHeight: 26 },
          label: { fontSize: 12, fontWeight: 'normal', lineHeight: 18 },
        },
      },
    },
    tooltip: { trigger: 'item' },
    legend: { ...typeLegend, show: totalTimes > 0 },
    series: [
      {
        name: '运动类型分布',
        type: 'pie',
        bottom: `${legendHeightPercent}%`,
        label: {
          position: 'outside',
          lineHeight: 16,
          bleedMargin: 4,
        },
        labelLayout: { hideOverlap: true },
        data: pieData,
      },
    ],
    media: [
      {
        query: { maxWidth: 419 },
        option: {
          series: [
            {
              radius: ['36%', '56%'],
              label: { fontSize: 11, formatter: formatPieLabel(true) },
              labelLine: { length: 10, length2: 5 },
            },
          ],
        },
      },
      {
        option: {
          series: [
            {
              radius: ['48%', '75%'],
              label: { fontSize: 12, formatter: formatPieLabel(false) },
              labelLine: { length: 10, length2: 10 },
            },
          ],
        },
      },
    ],
  });
};

// 监听设备变化，重新渲染图表（表格通过 Grid 的 :key 自动重建）
watch(isMobile, () => {
  setTimeout(() => {
    updateCharts();
    updateDailyChart();
  }, 200);
});

// 监听运动类型筛选变化，更新按天统计图表
watch([selectedExerciseType], () => {
  setTimeout(() => {
    updateDailyChart();
  }, 100);
});

// 监听全局时间区间变化，更新表格数据（会自动触发图表更新）
watch([globalDateRange, filterTypeId], () => {
  gridApi?.reload();
});

// 更新按天统计图表
const updateDailyChart = () => {
  const dailyData = dailyStats.value;

  // 渲染按天统计柱状图
  renderDailyChart({
    tooltip: {
      trigger: 'axis',
      axisPointer: {
        type: 'line',
      },
      formatter: (params: any) => {
        const data = params[0];
        return `<div style="font-weight:bold;margin-bottom:5px;">${data.name}</div>
                <div style="display:flex;align-items:center;gap:4px;">
                  <span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${data.color};"></span>
                  <span>运动量:</span>
                  <span style="font-weight:bold;">${data.value}</span>
                </div>`;
      },
    },
    dataZoom: [
      {
        type: 'inside',
        // 电脑端默认显示最近60天，手机端默认显示最近15天
        startValue:
          dailyData.dates.length > (isMobile.value ? 15 : 60)
            ? dailyData.dates.length - (isMobile.value ? 15 : 60)
            : 0,
        endValue: dailyData.dates.length > 0 ? dailyData.dates.length - 1 : 0,
        zoomOnMouseWheel: false, // 禁用滚轮缩放，只允许平移
        moveOnMouseWheel: true,
        moveOnMouseMove: true,
      },
    ],
    grid: {
      left: '3%',
      right: '4%',
      bottom: 10,
      top: 30,
      containLabel: true,
    },
    xAxis: {
      type: 'category',
      data: dailyData.dates,
      axisLabel: {
        rotate: 45,
        interval:
          (isMobile.value && dailyData.dates.length <= 15) ||
          (!isMobile.value && dailyData.dates.length <= 60)
            ? 0
            : 'auto',
        formatter: (value: string) => {
          // 只显示月-日
          return value.slice(5);
        },
      },
    },
    yAxis: {
      type: 'value',
      name: '运动量',
      axisLabel: {
        formatter: '{value}',
      },
      splitLine: {
        lineStyle: {
          type: 'dashed',
        },
      },
    },
    series: [
      {
        type: 'line',
        data: dailyData.counts,
        smooth: true,
        itemStyle: {
          color: '#4ecdc4',
        },
        areaStyle: {
          color: {
            type: 'linear',
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: 'rgba(78, 205, 196, 0.5)' },
              { offset: 1, color: 'rgba(78, 205, 196, 0.05)' },
            ],
          },
        },
        label: {
          show: true,
          position: 'top',
          formatter: (params: any) => {
            return params.value > 0 ? `${params.value}` : '';
          },
          fontSize: 10,
          color: '#666',
        },
      },
    ],
  });
};

// 监听筛选条件变化，重新加载统计图表数据
const reloadStatsData = async (formValues: any, force = true) => {
  const condition = processQueryCondition(formValues);
  const key = JSON.stringify(condition);
  if (!force && !statisticsError.value && statisticsKey === key) return;
  const current = ++statisticsGeneration;
  statisticsLoading.value = true;
  statisticsError.value = false;
  try {
    const result = await getStatisticsSummary(condition);
    if (current !== statisticsGeneration) return;
    statisticsData.value = result;
    statisticsKey = key;
    calendarRange.value = {
      startDate: condition.startDate,
      endDate: condition.endDate,
    };
    if (
      !selectedExerciseType.value ||
      !result.some((row) => row.exerciseTypeId === selectedExerciseType.value)
    ) {
      selectedExerciseType.value =
        result[0]?.exerciseTypeId ??
        dailyTypes.value.find((type) => type.parentId)?.id;
    }
    setTimeout(() => {
      updateCharts();
      updateDailyChart();
    }, 100);
  } catch {
    if (current === statisticsGeneration) statisticsError.value = true;
  } finally {
    if (current === statisticsGeneration) statisticsLoading.value = false;
  }
};

// 模态框相关
const modalVisible = ref(false);
const currentRow = ref<any>(null);

const openFormModal = (row?: any) => {
  currentRow.value = row;
  modalVisible.value = true;
};

const closeFormModal = () => {
  modalVisible.value = false;
  currentRow.value = null;
};

const formOptions: VbenFormProps = {
  // 手机端默认折叠，桌面端默认展开
  collapsed: isMobile.value,
  schema: [
    {
      component: 'Input',
      fieldName: 'description',
      label: '描述',
    },
  ],
  // 控制表单是否显示折叠按钮
  showCollapseButton: true,
  submitButtonOptions: {
    content: '查询',
  },
  // 是否在字段值改变时提交表单
  submitOnChange: true,
  // 按下回车时提交表单
  submitOnEnter: true,
};

// ...

const handleCellClick = (params: any) => {
  // 如果是手机端
  if (
    isMobile.value && // 只有点击数据列才触发编辑
    ['exerciseCount', 'exerciseDate', 'exerciseTypeId'].includes(
      params.column.field,
    )
  ) {
    openFormModal(params.row);
  }
};

const gridOptions = computed<VxeGridProps<RowType>>(() => ({
  // 手机端使用卡片式布局：隐藏表头/表尾/边框/斑马纹
  // 注意：scrollY（虚拟滚动）会强制固定行高裁剪卡片内容，且 vxe 初始化后不可热切换，
  // 因此结构性配置只能在初始化时按端确定，断点变化时通过 Grid 的 :key 重建表格
  border: !isMobile.value,
  stripe: !isMobile.value,
  // 手机端去掉表格圆角外框，避免多套一层壳
  round: !isMobile.value,
  showHeader: !isMobile.value,
  showFooter: !isMobile.value,
  maxHeight: isMobile.value ? undefined : 800,
  size: isMobile.value ? 'mini' : 'medium',
  scrollY: {
    enabled: !isMobile.value,
  },
  // 手机端卡片列占满整行宽度
  scrollX: {
    enabled: !isMobile.value,
  },
  rowClassName: isMobile.value ? 'mobile-row' : '',
  checkboxConfig: {
    isShiftKey: true,
  },
  rowConfig: {
    isHover: !isMobile.value,
    isCurrent: !isMobile.value,
  },
  cellConfig: isMobile.value
    ? { padding: false }
    : { padding: true, height: 52 },
  footerMethod: ({ columns, data }) => {
    const footerData = columns.map((column) => {
      if (column.field === 'exerciseCount') {
        if (new Set(data.map((row) => row.exerciseTypeId)).size !== 1)
          return '';
        const total = data.reduce(
          (sum, row) => sum + (Number(row.exerciseCount) || 0),
          0,
        );
        return total;
      }
      if (column.field === 'exerciseTypeId') {
        return '合计';
      }
      return '';
    });
    return [footerData];
  },
  columns: [
    {
      type: 'checkbox',
      title: '',
      width: 40,
      fixed: 'left',
      visible: !isMobile.value,
    },
    {
      title: '序号',
      type: 'seq',
      width: 48,
      fixed: 'left',
      visible: !isMobile.value,
    },
    { title: '主键', visible: false },
    {
      field: 'exerciseDate',
      minWidth: 104,
      title: '运动日期',
      sortable: true,
      headerAlign: 'center',
      align: 'center',
      visible: !isMobile.value,
    },
    {
      field: 'exerciseTypeId',
      minWidth: 120,
      title: '类型',
      sortable: true,
      headerAlign: 'center',
      align: 'center',
      slots: { default: 'exerciseType' },
      visible: !isMobile.value,
    },
    {
      field: 'exerciseCount',
      minWidth: 68,
      title: '数量',
      sortable: true,
      headerAlign: 'center',
      align: 'right',
      slots: { default: 'exerciseCount' },
      visible: !isMobile.value,
    },
    {
      field: 'description',
      minWidth: 52,
      title: '备注',
      headerAlign: 'center',
      align: 'left',
      showOverflow: 'tooltip',
      visible: !isMobile.value,
    },
    {
      field: 'action',
      slots: { default: 'action' },
      fixed: 'right',
      title: '操作',
      width: 80,
      align: 'center',
      visible: !isMobile.value,
    },
    {
      field: 'mobileCard',
      title: '详情',
      visible: isMobile.value,
      slots: { default: 'mobile-card' },
      align: 'left',
      showOverflow: false,
      className: 'mobile-card-col',
    },
  ],
  keepSource: true,
  // 手机端分页器用 CSS 隐藏（滚动加载），不能用 enabled:false，否则 vxe 不再维护分页状态
  pagerConfig: isMobile.value
    ? { pageSize: 20 }
    : {
        pageSize: 50,
        pageSizes: [10, 20, 30, 50, 100, MAX_PAGE_SIZE],
      },
  proxyConfig: {
    ajax: {
      query: async ({ page }, formValues) => {
        const revision = ++listRevision;
        await loadExerciseTypes();
        // 处理查询条件
        const processedCondition = processQueryCondition(formValues);
        mobileLoadState.formValues = formValues ?? {};
        // 过期请求回到当前页的结果，避免网格将迟到的旧分组重新渲染出来。
        latestPage = query({
          page: page.currentPage,
          pageSize: page.pageSize,
          condition: processedCondition,
        });
        const [result] = await Promise.all([
          latestPage,
          reloadStatsData(formValues, page.currentPage === 1),
        ]);
        if (revision !== listRevision) return latestPage;

        // 手机端滚动加载：记录分页状态供 loadMore 使用
        if (isMobile.value) {
          mobileLoadState.page = page.currentPage;
          mobileLoadState.pageSize = page.pageSize;
          mobileLoadState.total = result?.total ?? 0;
          mobileLoadState.formValues = formValues ?? {};
          mobileLoadState.finished =
            (result?.items?.length ?? 0) >= mobileLoadState.total;
        }

        return result;
      },
    },
  },
  toolbarConfig: {
    // 是否显示搜索表单控制按钮
    // @ts-ignore 正式环境时有完整的类型声明
    search: true,
    // 隐藏默认列配置按钮，使用自定义按钮
    custom: false,
  },
}));

// 手机端滚动加载状态（分页器隐藏，由滚动监听追加数据）
const mobileLoadState = reactive({
  page: 1,
  pageSize: 20,
  total: 0,
  loading: false,
  finished: false,
  formValues: {} as any,
});

// 加载下一页并追加到表格
const loadMoreMobile = async () => {
  if (
    !isMobile.value ||
    mobileLoadState.loading ||
    mobileLoadState.finished ||
    mobileLoadState.total === 0 // 首次查询未完成，不触发
  ) {
    return;
  }
  const grid = gridApi.grid;
  if (!grid?.loadData) return;

  mobileLoadState.loading = true;
  try {
    const revision = listRevision;
    const nextPage = mobileLoadState.page + 1;
    const condition = processQueryCondition(mobileLoadState.formValues);
    const result = await query({
      page: nextPage,
      pageSize: mobileLoadState.pageSize,
      condition,
    });
    if (revision !== listRevision) return;
    const items = result?.items ?? [];
    if (items.length === 0) {
      mobileLoadState.finished = true;
      return;
    }
    mobileLoadState.page = nextPage;
    const { fullData } = grid.getTableData();
    await grid.loadData([...fullData, ...items]);
    mobileLoadState.finished =
      fullData.length + items.length >= mobileLoadState.total;
  } catch (error) {
    console.error('加载更多失败:', error);
  } finally {
    mobileLoadState.loading = false;
  }
};

// 滚动到底部附近时加载更多
const handleMobileScroll = () => {
  const scrollTop = window.scrollY || document.documentElement.scrollTop;
  const remaining =
    document.documentElement.scrollHeight - (scrollTop + window.innerHeight);
  if (remaining < 300) {
    loadMoreMobile();
  }
};

onMounted(() => {
  window.addEventListener('scroll', handleMobileScroll, { passive: true });
});

onBeforeUnmount(() => {
  window.removeEventListener('scroll', handleMobileScroll);
});

// 新增运动记录
const openAddFormModal = () => {
  openFormModal();
};

const submitDeleteData = async () => {
  const checkboxRecords = gridApi.grid.getCheckboxRecords();
  if (checkboxRecords.length === 0) {
    return;
  }

  try {
    // 调用批量删除接口
    await deleteBatch({
      idList: checkboxRecords.map((item) => item.id),
    });
    // 删除完成后刷新表格
    gridApi.reload();
  } catch (error) {
    console.error('批量删除失败:', error);
  }
};

const [Grid, gridApi] = useVbenVxeGrid({
  formOptions,
  // 初始挂载使用快照；断点变化时通过模板上的 :grid-options + :key 重建表格
  gridOptions: gridOptions.value,
  gridEvents: {
    cellClick: handleCellClick,
    // vxe-table 不直接支持 rowTouchStart 事件，需要通过 cell-mouseenter 等间接方式或者自定义事件
    // 但 vxe-grid 组件支持 v-on 绑定所有 vxe-table 事件
  },
} as any);

const openColumnConfig = () => {
  gridApi.grid?.openCustom();
};

const deleteRow = async (row: RowType) => {
  try {
    await deleteBatch({
      idList: [row.id],
    }).then(() => gridApi.reload());
  } catch (error) {
    console.error('捕获异常：', error);
  }
};

// 移动端卡片交互：点击编辑，长按删除
const longPressTriggered = ref(false);
let longPressTimer: ReturnType<typeof setTimeout> | undefined;

const handleCardClick = (row: RowType) => {
  // 长按已触发删除确认，忽略本次点击
  if (longPressTriggered.value) {
    longPressTriggered.value = false;
    return;
  }
  openFormModal(row);
};

const handleCardTouchStart = (row: RowType) => {
  longPressTriggered.value = false;
  longPressTimer = setTimeout(() => {
    longPressTriggered.value = true;
    appDialog.confirm({
      title: '是否确认删除该条运动记录?',
      okText: '是',
      cancelText: '否',
      onOk: () => deleteRow(row),
    });
  }, 500);
};

const handleCardTouchEnd = () => {
  clearTimeout(longPressTimer);
};

// 处理查询条件，将日期区间转换为开始时间和结束时间
const processQueryCondition = (formValues: any) => {
  const condition = { ...formValues };
  if (filterTypeId.value) condition.exerciseTypeId = filterTypeId.value;

  // 处理全局时间区间
  if (globalDateRange.value && globalDateRange.value.length === 2) {
    // 对于月份选择器，startDate是当月第一天，endDate是当月最后一天
    condition.startDate = globalDateRange.value[0]
      .startOf('month')
      .format('YYYY-MM-DD');
    condition.endDate = globalDateRange.value[1]
      .endOf('month')
      .format('YYYY-MM-DD');
  }

  return condition;
};

const tableReload = () => {
  void loadExerciseTypes(true);
  gridApi.reload();
};
</script>

<template>
  <div class="vp-raw exercise-wrapper w-full">
    <div v-if="typesFailed" role="alert" class="mb-2">
      运动类型加载失败
      <Button type="link" @click="tableReload">重试</Button>
    </div>
    <!-- 图表区域 -->
    <Spin :spinning="statisticsLoading">
      <div class="charts-section">
        <!-- 运动汇总 -->
        <div class="total-card">
          <div
            class="total-content flex flex-col items-center justify-between gap-4 sm:flex-row"
          >
            <div
              class="grid w-full grid-cols-2 gap-4 text-center sm:w-auto sm:flex-1"
            >
              <div>
                <div class="total-label">
                  运动天数
                  <Button
                    v-if="statisticsError"
                    class="retry-stats"
                    aria-label="重试运动统计"
                    type="text"
                    @click="reloadStatsData(mobileLoadState.formValues)"
                  >
                    <ReloadOutlined />
                  </Button>
                </div>
                <div class="total-amount">{{ exerciseDays }}天</div>
              </div>
              <div>
                <div class="total-label">记录条数</div>
                <div class="total-amount">{{ recordCount }}条</div>
              </div>
            </div>
            <div
              class="flex w-full flex-col items-center gap-2 sm:w-auto lg:flex-row"
            >
              <ExerciseTypeField
                v-model:value="filterTypeId"
                label="筛选运动类型"
                class="w-full sm:w-[240px]"
                :types="exerciseTypes"
                allow-clear
                allow-groups
                history
                placeholder="全部运动"
              />
              <RangePicker
                v-model:value="globalDateRange"
                picker="month"
                format="YYYY-MM"
                class="w-full sm:w-[240px]"
                allow-clear
              />
            </div>
          </div>
        </div>

        <!-- 图表容器 -->
        <div class="chart-container mb-3 grid grid-cols-1 gap-3 md:grid-cols-2">
          <Card class="chart-item">
            <EchartsUI ref="lineChartRef" style="width: 100%; height: 300px" />
          </Card>
          <Card class="chart-item">
            <EchartsUI ref="pieChartRef" style="width: 100%; height: 300px" />
          </Card>
        </div>

        <div class="daily-section">
          <ExerciseCalendar
            :points="statisticsData"
            :types="typesById"
            :start="calendarRange?.startDate"
            :end="calendarRange?.endDate"
            :ready="calendarRange !== undefined"
          />
          <!-- 按天统计图表 -->
          <Card class="daily-chart-card mb-3" title="每日运动统计">
            <template #extra>
              <ExerciseTypeField
                v-model:value="selectedExerciseType"
                :types="dailyTypes"
                history
                label="每日运动量类型"
                class="w-full sm:w-[220px]"
              />
            </template>
            <EchartsUI ref="dailyChartRef" style="width: 100%; height: 300px" />
          </Card>
        </div>
      </div>
    </Spin>
    <!-- 表格区域 -->
    <Card
      class="table-card"
      :class="{ 'mobile-naked': isMobile }"
      :title="isMobile ? undefined : '运动记录'"
      :bordered="false"
    >
      <!-- 断点变化时通过 key 重建表格（虚拟滚动等结构性配置不可热切换） -->
      <Grid
        :key="isMobile ? 'mobile' : 'desktop'"
        :grid-options="gridOptions"
        :show-search-form="!isMobile"
        viewport-fill="card"
      >
        <template v-if="!isMobile" #toolbar-tools>
          <Popconfirm
            title="确认删除选中的记录吗?"
            ok-text="确定"
            cancel-text="取消"
            @confirm="submitDeleteData"
          >
            <Button class="mr-2" type="primary" danger> 删除 </Button>
          </Popconfirm>
          <Button class="ml-auto" type="text" @click="openColumnConfig">
            <ColumnWidthOutlined />
          </Button>
        </template>
        <template #action="{ row }">
          <Button type="link" size="small" @click="openFormModal(row)">
            <template #icon><EditOutlined /></template>
          </Button>
          <Popconfirm
            title="是否确认删除?"
            ok-text="是"
            cancel-text="否"
            @confirm="deleteRow(row)"
          >
            <Button type="link" size="small" danger>
              <template #icon><DeleteOutlined /></template>
            </Button>
          </Popconfirm>
        </template>
        <template #exerciseType="{ row }">
          <Tag
            class="type-tag category-tag"
            :title="typesById.get(row.exerciseTypeId)?.path"
            :style="{ color: typesById.get(row.exerciseTypeId)?.color }"
          >
            <component
              :is="typesById.get(row.exerciseTypeId)?.icon"
              v-if="typesById.get(row.exerciseTypeId)?.icon"
              class="size-4 shrink-0"
              aria-hidden="true"
            />
            <span class="truncate">
              {{ getExerciseTypeLabel(row.exerciseTypeId) }}
            </span>
          </Tag>
        </template>
        <template #exerciseCount="{ row }">
          <span class="count-cell text-card-foreground">{{
            row.exerciseCount
          }}</span>
        </template>
        <template #mobile-card="{ row }">
          <!-- 点击编辑，长按删除 -->
          <div
            class="mobile-card-item"
            @click="handleCardClick(row)"
            @touchstart="handleCardTouchStart(row)"
            @touchend="handleCardTouchEnd"
            @touchmove="handleCardTouchEnd"
          >
            <div class="card-main">
              <Tag
                :color="getExerciseTypeColor(row.exerciseTypeId)"
                class="type-tag"
              >
                {{ getExerciseTypeLabel(row.exerciseTypeId) }}
              </Tag>
              <span class="card-count">{{ row.exerciseCount }}</span>
              <span class="card-date">{{ row.exerciseDate }}</span>
            </div>
            <div class="card-desc" v-if="row.description">
              {{ row.description }}
            </div>
          </div>
        </template>
      </Grid>
      <!-- 手机端滚动加载提示 -->
      <div v-if="isMobile" class="mobile-load-tip">
        <span v-if="mobileLoadState.loading">加载中...</span>
        <span v-else-if="mobileLoadState.finished && mobileLoadState.total > 0">
          已经到底啦
        </span>
      </div>
    </Card>

    <!-- 表单模态框 -->
    <Modal
      v-model:open="modalVisible"
      :title="currentRow ? '编辑运动记录' : '新增运动记录'"
      :width="isMobile ? '90%' : 600"
      :footer="null"
      :destroy-on-close="true"
    >
      <FormDrawerDemo
        :values="currentRow"
        @table-reload="tableReload"
        @close="closeFormModal"
      />
    </Modal>

    <GlobalFloatBtn @click="openAddFormModal" />
  </div>
</template>

<style scoped>
.daily-section {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  column-gap: 12px;
}

@media (min-width: 1201px) {
  .daily-section {
    grid-template-columns: minmax(340px, 400px) minmax(0, 1fr);
  }
}

@media (max-width: 1200px) {
  .chart-container {
    grid-template-columns: 1fr;
    height: auto;
  }
}

@media (max-width: 768px) {
  .total-amount {
    font-size: 24px;
  }

  .table-card :deep(.ant-card-body) {
    padding: 8px;
  }

  .table-card :deep(.ant-card-head-title) {
    font-size: 14px;
  }

  .daily-chart-card :deep(.ant-card-head-wrapper) {
    flex-direction: column;
    align-items: flex-start;
    gap: 8px;
  }

  .daily-chart-card :deep(.ant-card-extra) {
    width: 100%;
  }

  .daily-chart-card :deep(.ant-select) {
    width: 100% !important;
  }
}

/* 手机端去掉卡片外壳，列表直接平铺 */
.table-card.mobile-naked {
  background: transparent;
  box-shadow: none;
}

.table-card.mobile-naked :deep(.ant-card-body) {
  padding: 0;
}

/* 去掉 vben/vxe 的白色包裹层与内边距，避免多套一层壳 */
.table-card.mobile-naked :deep(.vxe-grid) {
  padding: 0;
  background: transparent;
}

.table-card.mobile-naked :deep(.vxe-grid > div) {
  background: transparent;
  border-radius: 0;
}

.table-card.mobile-naked :deep(.vxe-table--layout-wrapper),
.table-card.mobile-naked :deep(.vxe-table--body-wrapper),
.table-card.mobile-naked :deep(.vxe-table--body-inner-wrapper),
.table-card.mobile-naked :deep(.vxe-table--viewport-wrapper),
.table-card.mobile-naked :deep(.vxe-table--main-wrapper) {
  background: transparent;
}

/* vxe 用 background-image 画行边框，手机端去掉 */
.table-card.mobile-naked :deep(.vxe-body--row),
.table-card.mobile-naked :deep(.vxe-body--column),
.table-card.mobile-naked :deep(.vxe-table--body) {
  background-image: none !important;
}

.mobile-load-tip {
  padding: 12px 0;
  font-size: 12px;
  color: hsl(var(--muted-foreground));
  text-align: center;
}

/* 手机端隐藏分页器（滚动加载），不能用 enabled:false，否则分页状态丢失 */
.table-card.mobile-naked :deep(.vxe-grid--pager-wrapper) {
  display: none;
}

.exercise-wrapper {
  padding: 12px;
}

.charts-section {
  padding: 0;
  margin-bottom: 12px;
}

.table-card {
  border-radius: 10px;
  box-shadow: 0 2px 8px rgb(0 0 0 / 4%);
}

.table-card :deep(.ant-card-head) {
  min-height: 48px;
  padding: 0 16px;
  border-bottom: 1px solid hsl(var(--border));
}

.table-card :deep(.ant-card-head-title) {
  font-size: 15px;
  font-weight: 600;
  color: hsl(var(--foreground));
}

.table-card :deep(.ant-card-body) {
  padding: 12px 16px 16px;
}

.table-card :deep(.vxe-table) {
  font-size: 14px;
}

.table-card :deep(.vxe-table--render-wrapper),
.table-card :deep(.vxe-table--main-wrapper) {
  width: 100%;
}

.table-card :deep(.vxe-table-vars) {
  position: absolute !important;
  width: 0 !important;
  height: 0 !important;
  margin: 0 !important;
  padding: 0 !important;
  overflow: hidden !important;
  visibility: hidden !important;
  pointer-events: none !important;
}

.table-card :deep(.vxe-header--column) {
  height: 44px;
  font-weight: 600;
  color: hsl(var(--foreground));
  background-color: hsl(var(--muted)) !important;
}

.count-cell {
  display: inline-block;
  width: 100%;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  text-align: right;
}

.table-card :deep(.vxe-body--row:hover) {
  background-color: hsl(var(--primary) / 8%) !important;
}

.table-card :deep(.vxe-body--row.row--current) {
  background-color: hsl(var(--primary) / 12%) !important;
}

.table-card :deep(.vxe-footer--column) {
  height: 44px;
  font-weight: 600;
  color: hsl(var(--foreground));
  background-color: hsl(var(--muted)) !important;
}

.type-tag {
  max-width: 100%;
  margin: 0;
  padding: 2px 10px;
  overflow: hidden;
  font-size: 12px;
  font-weight: 500;
  text-overflow: ellipsis;
  vertical-align: middle;
  border-radius: 10px;
}

.category-tag {
  display: inline-flex;
  gap: 4px;
  align-items: center;
  background-color: color-mix(in srgb, currentcolor 6%, transparent);
  border-color: color-mix(in srgb, currentcolor 20%, transparent);
}

:deep(.mobile-card-col) {
  padding: 0 !important;
  background-color: transparent !important;
}

:deep(.mobile-row) {
  background-color: transparent !important;
}

:deep(.mobile-row .vxe-body--column) {
  padding-top: 4px !important;
  padding-bottom: 4px !important;
}

/* 隐藏移动端的排序图标以节省空间，或者保留但变小 */
:deep(.mobile-row .vxe-cell--sort) {
  display: none;
}

.total-card {
  padding: 12px;
  margin-bottom: 12px;
  color: white;
  background: linear-gradient(135deg, #4ecdc4 0%, #26a69a 100%);
  border-radius: 12px;
  box-shadow: 0 4px 20px rgb(78 205 196 / 30%);
}

.total-label {
  position: relative;
  display: inline-block;
  margin-bottom: 8px;
  font-size: 16px;
  opacity: 0.9;
}

.retry-stats {
  position: absolute;
  top: 50%;
  left: 100%;
  color: inherit;
  transform: translateY(-50%);
}

.total-amount {
  font-size: 32px;
  font-weight: 700;
  letter-spacing: 0.5px;
}

.chart-item {
  min-width: 0; /* 防止 grid item 溢出 */
  overflow: hidden;

  /* background: #fff; */
  border-radius: 8px;
  box-shadow: 0 2px 8px rgb(0 0 0 / 10%);
}

.chart-item :deep(.ant-card-body) {
  height: 100%;
  padding: 12px;
}

.chart-item :deep(.echarts-ui) {
  height: 300px;
}

.daily-chart-card {
  margin-top: 12px;
  border-radius: 8px;
}

.daily-chart-card :deep(.ant-card-head) {
  min-height: 48px;
}

.daily-chart-card :deep(.ant-card-head-wrapper) {
  display: flex;
  flex-flow: row wrap;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}

.daily-chart-card :deep(.ant-card-extra) {
  margin: 0;
}

.daily-chart-card :deep(.ant-card-body) {
  padding: 12px;
}

.mobile-card-item {
  padding: 8px 12px;
  margin-bottom: 6px;
  cursor: pointer;
  background: hsl(var(--card));
  border: 1px solid hsl(var(--border));
  border-radius: 8px;
  -webkit-tap-highlight-color: transparent;
  user-select: none;
}

.mobile-card-item:active {
  background: hsl(var(--muted));
}

.card-main {
  display: flex;
  align-items: center;
  gap: 10px;
}

.card-count {
  font-size: 15px;
  font-weight: 600;
  color: hsl(var(--foreground));
  font-variant-numeric: tabular-nums;
}

.card-date {
  flex-shrink: 0;
  margin-left: auto;
  font-size: 12px;
  color: hsl(var(--muted-foreground));
}

.card-desc {
  margin-top: 6px;
  overflow: hidden;
  font-size: 12px;
  color: hsl(var(--muted-foreground));
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
