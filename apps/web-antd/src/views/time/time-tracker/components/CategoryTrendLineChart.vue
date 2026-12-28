<script setup lang="ts">
import type { EchartsUIType } from '@vben/plugins/echarts';

import type { MergedCategory, TimeSlot, TimeSlotCategory } from '../types';

import { computed, ref, shallowRef, watch } from 'vue';

import { EchartsUI, useEcharts } from '@vben/plugins/echarts';

import { Card } from 'ant-design-vue';
import dayjs from 'dayjs';
import isoWeek from 'dayjs/plugin/isoWeek';

import { queryByDateRange } from '#/api/core/time-tracker';

import { categoryStatistics } from '../category-tree';
import { getCategoryColor, getCategoryName } from '../config';
import { getSlotDuration } from '../utils';

interface Props {
  categories: (MergedCategory | TimeSlotCategory)[];
  selectedDate: dayjs.Dayjs;
  statMode: 'day' | 'month' | 'week';
  selectedFilterCategoryIds?: null | string[];
  refreshKey?: number;
}

const props = defineProps<Props>();

dayjs.extend(isoWeek);

const chartRef = ref<EchartsUIType>();
const { renderEcharts } = useEcharts(chartRef);
const loading = ref(true);
const trendData = shallowRef<TimeSlot[]>([]);
const periods = computed(() => {
  const unit = props.statMode === 'week' ? 'isoWeek' : props.statMode;
  return Array.from({ length: 10 }, (_, i) => {
    const date = props.selectedDate.subtract(9 - i, props.statMode);
    return {
      start: date.startOf(unit).format('YYYY-MM-DD'),
      end: date.endOf(unit).format('YYYY-MM-DD'),
      label:
        unit === 'isoWeek'
          ? `${date.isoWeek()}周`
          : date.format(unit === 'day' ? 'MM/DD' : 'M月'),
    };
  });
});

// 接口按日期范围返回全部记录，切换分类只需在本地重算。较早的响应不能覆盖新日期。
watch(
  [
    () => periods.value[0]!.start,
    () => periods.value.at(-1)!.end,
    () => props.refreshKey,
  ],
  async ([startDate, endDate], _, onCleanup) => {
    let current = true;
    onCleanup(() => {
      current = false;
    });
    loading.value = true;
    try {
      const rows = await queryByDateRange({
        condition: { startDate, endDate },
      });
      if (current) trendData.value = rows;
    } catch {
      if (current) trendData.value = [];
    } finally {
      if (current) loading.value = false;
    }
  },
  { immediate: true },
);

const statistics = computed(() =>
  categoryStatistics(
    props.categories,
    trendData.value,
    props.selectedFilterCategoryIds,
  ),
);
// 周、月的分母始终是该周期全部有记录的日期数，不随分类筛选变化。
const calendar = computed(() => {
  const byDate = new Map<string, number>();
  const active = periods.value.map(() => 0);
  for (const { date } of trendData.value) {
    if (byDate.has(date)) continue;
    const index = periods.value.findIndex(
      ({ start, end }) => date >= start && date <= end,
    );
    if (index === -1) continue;
    byDate.set(date, index);
    active[index] = (active[index] ?? 0) + 1;
  }
  return { active, byDate };
});

const chartData = computed(() => {
  const { active, byDate } = calendar.value;
  const { categories: filteredCategories, timeSlots } = statistics.value;
  const seriesData = new Map(
    filteredCategories.map((cat) => [
      cat.id,
      Array.from({ length: periods.value.length }, () => 0),
    ]),
  );
  for (const slot of timeSlots) {
    const index = byDate.get(slot.date);
    const row = seriesData.get(slot.categoryId);
    if (row && index !== undefined)
      row[index] = (row[index] ?? 0) + getSlotDuration(slot);
  }
  for (const row of seriesData.values()) {
    row.forEach((value, index) => {
      row[index] = Math.round(value / (active[index] || 1));
    });
  }
  return {
    xAxisData: periods.value.map((period) => period.label),
    seriesData,
    filteredCategories,
  };
});

function renderChart() {
  if (!chartRef.value) return;

  const { xAxisData, seriesData, filteredCategories } = chartData.value;

  const formatLabel = (v: number) => {
    if (!v) return '';
    const h = Math.floor(v / 60);
    const m = Math.floor(v % 60);
    return h > 0 ? `${h}h${m}m` : `${m}m`;
  };

  const series = filteredCategories
    .map((cat) => {
      const rawData = seriesData.get(cat.id) ?? [];
      const maxVal = Math.max(...rawData, 0);
      return {
        name: getCategoryName(cat.id, statistics.value.categories),
        type: 'line',
        data: rawData.map((v) => ({
          value: v,
          label: {
            show: v === maxVal && v > 0,
            position: 'top',
            fontSize: 10,
            color: getCategoryColor(cat.id, statistics.value.categories),
            formatter: () => formatLabel(v),
          },
        })),
        itemStyle: {
          color: getCategoryColor(cat.id, statistics.value.categories),
        },
        showSymbol: true,
        symbol: 'circle',
        symbolSize: 4,
        smooth: false,
        emphasis: { focus: 'series' },
      };
    })
    .filter((s) => s.data.some((d: any) => d.value > 0))
    .sort((a, b) => {
      const sumA = (a.data as any[]).reduce((x, d) => x + d.value, 0);
      const sumB = (b.data as any[]).reduce((x, d) => x + d.value, 0);
      return sumB - sumA;
    });

  // 没有筛选时只展示前五个分类。
  const displaySeries =
    !props.selectedFilterCategoryIds ||
    props.selectedFilterCategoryIds.length === 0
      ? series.slice(0, 5)
      : series;

  const options = {
    tooltip: {
      trigger: 'axis',
      formatter: (params: any) => {
        const items = Array.isArray(params) ? params : [params];
        const nonZero = items.filter((p: any) => p.value > 0);
        if (nonZero.length === 0) return '';
        let result = `${nonZero[0].axisValueLabel}<br/>`;
        nonZero.forEach((p: any) => {
          const hours = Math.floor(p.value / 60);
          const minutes = Math.floor(p.value % 60);
          const timeStr = hours > 0 ? `${hours}h${minutes}m` : `${minutes}m`;
          result += `${p.marker} ${p.seriesName}: ${timeStr}<br/>`;
        });
        return result;
      },
    },
    legend: { show: false },
    grid: { left: '20px', right: '20px', top: '40px', bottom: '10px' },
    xAxis: { type: 'category', boundaryGap: false, data: xAxisData },
    yAxis: {
      type: 'value',
      axisLabel: { show: false },
    },
    series: displaySeries,
  };

  void renderEcharts(options as any);
}

watch(
  () => (loading.value ? undefined : chartData.value),
  (value) => {
    if (value) renderChart();
  },
  { flush: 'post' },
);
</script>

<template>
  <Card
    class="chart-card overflow-hidden shadow-sm"
    :body-style="{ padding: '12px' }"
  >
    <div class="chart-container">
      <EchartsUI ref="chartRef" />
    </div>
  </Card>
</template>

<style scoped>
.chart-card {
  flex: 2;
  width: 100%;
  min-width: 300px;
}

.chart-container {
  width: 100%;
  height: 320px;
}

.shadow-sm {
  box-shadow: 0 1px 2px 0 rgb(0 0 0 / 5%);
}
</style>
