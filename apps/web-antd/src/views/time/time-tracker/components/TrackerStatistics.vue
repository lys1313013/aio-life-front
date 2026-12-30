<script setup lang="ts">
import type { Dayjs } from 'dayjs';

import type { TimeSlot, TimeSlotCategory } from '../types';
import type { TrackerMode } from '../useTrackerCalendar';

import { computed } from 'vue';

import { theme } from 'ant-design-vue';

import { compareCategories, summarizeSlots } from '../tracker-summary';
import { formatDuration } from '../utils';
import CategoryTrendLineChart from './CategoryTrendLineChart.vue';
import DailyCategoryBarChart from './DailyCategoryBarChart.vue';
import DailyStatsPieChart from './DailyStatsPieChart.vue';
import TimeCategoryBarChart from './TimeCategoryBarChart.vue';
import TimeCategoryPieChart from './TimeCategoryPieChart.vue';
import TimeCategoryStackedAreaChart from './TimeCategoryStackedAreaChart.vue';

const props = defineProps<{
  categories: TimeSlotCategory[];
  hasComparison: boolean;
  hasCurrent: boolean;
  previous: TimeSlot[];
  selectedDate: Dayjs;
  selectedFilterCategoryIds: string[];
  statMode: TrackerMode;
  timeSlots: TimeSlot[];
  trendRefreshKey: number;
}>();
const { token } = theme.useToken();
const summary = computed(() =>
  summarizeSlots(
    props.timeSlots,
    props.selectedFilterCategoryIds,
    props.categories,
  ),
);
const previousSummary = computed(() =>
  summarizeSlots(props.previous, [], props.categories),
);
const trackTimeComparisons = computed(() =>
  compareCategories(
    props.categories,
    summary.value.totals,
    previousSummary.value.totals,
  ),
);
const maxDuration = computed(() => {
  if (props.statMode === 'week') return 7 * 1440;
  if (props.statMode === 'month')
    return props.selectedDate.daysInMonth() * 1440;
  return 1440;
});
const freeTime = computed(() =>
  Math.max(0, maxDuration.value - summary.value.totalDuration),
);
const freeTimeCardStyle = computed(() => {
  const categoryDurations = summary.value.durations;
  // 按时长降序生成空闲时间卡片的渐变色。
  const colors = new Map(
    props.categories.map((category) => [category.id, category.color]),
  );
  const sortedCategories = [...categoryDurations.entries()]
    .map(([id, duration]) => ({ duration, color: colors.get(id) || '#d9d9d9' }))
    .sort((a, b) => b.duration - a.duration);

  if (sortedCategories.length === 0) {
    return {};
  }

  const gradientStops: string[] = [];
  let currentPercent = 0;
  const totalMax = maxDuration.value;

  // 辅助函数：调整颜色透明度，支持 hex 和 rgb/rgba
  const adjustColorOpacity = (color: string, alpha: number) => {
    if (!color) return color;
    if (color.startsWith('#')) {
      if (color.length < 7) return color;
      const r = Number.parseInt(color.slice(1, 3), 16);
      const g = Number.parseInt(color.slice(3, 5), 16);
      const b = Number.parseInt(color.slice(5, 7), 16);
      return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    }
    if (color.startsWith('rgb')) {
      const match = color.match(/\d+/g);
      if (match && match.length >= 3) {
        return `rgba(${match[0]}, ${match[1]}, ${match[2]}, ${alpha})`;
      }
    }
    return color;
  };

  const bgContainer = token.value.colorBgContainer;
  const separatorColor = adjustColorOpacity(bgContainer, 0.5);
  const remainingColor = adjustColorOpacity(bgContainer, 0.9);

  sortedCategories.forEach((item) => {
    const percent = (item.duration / totalMax) * 100;
    const start = currentPercent;
    const end = Math.min(100, currentPercent + percent);
    const color = adjustColorOpacity(item.color, 0.6); // 降低透明度

    // 只有当该段长度足够时，才显示分割线，避免渲染错误
    const gap = 0.5;
    if (percent > gap) {
      gradientStops.push(`${color} ${start.toFixed(2)}%`);
      gradientStops.push(`${color} ${(end - gap).toFixed(2)}%`);
      gradientStops.push(`${separatorColor} ${(end - gap).toFixed(2)}%`); // 分割线开始
      gradientStops.push(`${separatorColor} ${end.toFixed(2)}%`); // 分割线结束
    } else {
      // 长度不够，直接纯色填充
      gradientStops.push(`${color} ${start.toFixed(2)}%`);
      gradientStops.push(`${color} ${end.toFixed(2)}%`);
    }

    currentPercent = end;
  });

  // 填充剩余部分为带纹理的白色背景
  if (currentPercent < 100) {
    gradientStops.push(
      `${remainingColor} ${currentPercent.toFixed(2)}%`,
      `${remainingColor} 100%`,
    );
  }

  return {
    backgroundImage: `linear-gradient(to top, ${gradientStops.join(', ')})`,
    backgroundRepeat: 'no-repeat',
    backgroundColor: bgContainer,
  };
});
</script>
<template>
  <div class="stats-row">
    <div v-show="hasCurrent" class="stats-cards-group">
      <div class="stat-square-card">
        <span class="stat-label-corner">时长</span>
        <span class="stat-value-center">{{
          formatDuration(summary.totalDuration)
        }}</span>
      </div>
      <div
        class="stat-square-card"
        v-if="
          (statMode === 'week' || statMode === 'month') &&
          selectedFilterCategoryIds.length > 0
        "
      >
        <span class="stat-label-corner">平均</span>
        <span class="stat-value-center">{{
          formatDuration(Math.round(summary.averageDuration))
        }}</span>
      </div>
      <div
        class="stat-square-card"
        v-if="selectedFilterCategoryIds.length === 0"
        :style="freeTimeCardStyle"
      >
        <span class="stat-label-corner">空闲</span>
        <span class="stat-value-center">{{ formatDuration(freeTime) }}</span>
      </div>
      <div
        class="stat-square-card"
        v-for="comp in trackTimeComparisons"
        :key="comp.id"
      >
        <span class="stat-label-corner">{{ comp.name }}</span>
        <div
          v-if="hasComparison"
          class="stat-diff-corner"
          :style="{
            color:
              comp.diff === 0
                ? '#8c8c8c'
                : comp.diff > 0
                  ? token.colorError
                  : token.colorSuccess,
          }"
        >
          <span v-if="comp.diff !== 0" style="margin-right: 2px">
            {{ comp.diff > 0 ? '↑' : '↓' }}
          </span>
          <span v-if="comp.diff !== 0">
            {{ formatDuration(comp.absDiff) }}
          </span>
          <span v-else> - </span>
        </div>
        <div class="stat-value-center">
          {{ formatDuration(comp.currentDuration) }}
        </div>
      </div>
    </div>

    <CategoryTrendLineChart
      :categories="categories"
      :selected-date="selectedDate"
      :stat-mode="statMode"
      :selected-filter-category-ids="selectedFilterCategoryIds"
      :refresh-key="trendRefreshKey"
    />

    <!-- 在周/月视图且有分类筛选时显示每日分类柱状图 -->
    <DailyCategoryBarChart
      v-if="
        (statMode === 'week' || statMode === 'month') &&
        selectedFilterCategoryIds.length > 0
      "
      :time-slots="timeSlots"
      :categories="categories"
      :selected-date="selectedDate"
      :stat-mode="statMode"
      :selected-filter-category-ids="selectedFilterCategoryIds"
    />
    <!-- 默认显示分类柱状图 -->
    <TimeCategoryBarChart
      v-if="selectedFilterCategoryIds.length === 0 || statMode === 'day'"
      :time-slots="timeSlots"
      :categories="categories"
      :selected-date="selectedDate"
      :selected-filter-category-ids="selectedFilterCategoryIds"
    />
    <DailyStatsPieChart
      v-if="
        (statMode === 'week' || statMode === 'month') &&
        selectedFilterCategoryIds.length > 0
      "
      :time-slots="timeSlots"
      :categories="categories"
      :selected-date="selectedDate"
      :stat-mode="statMode"
      :selected-filter-category-ids="selectedFilterCategoryIds"
    />
    <TimeCategoryPieChart
      v-if="statMode === 'day' && selectedFilterCategoryIds.length === 0"
      :time-slots="timeSlots"
      :categories="categories"
      :selected-date="selectedDate"
      :selected-filter-category-ids="selectedFilterCategoryIds"
    />
    <TimeCategoryStackedAreaChart
      v-if="
        (statMode === 'week' || statMode === 'month') &&
        selectedFilterCategoryIds.length === 0
      "
      :time-slots="timeSlots"
      :categories="categories"
      :selected-date="selectedDate"
      :stat-mode="statMode"
      :selected-filter-category-ids="selectedFilterCategoryIds"
    />
  </div>
</template>

<style scoped>
.stats-row {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.stats-cards-group {
  display: flex;
  flex: none;
  flex-flow: row wrap;
  gap: 7px;
  width: 100%;
}

.stat-square-card {
  position: relative;
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  min-width: 100px;
  height: 100px;
  overflow: hidden; /* 确保背景不溢出圆角 */
  cursor: default;
  background: v-bind('token.colorBgContainer');
  border: 1px solid v-bind('token.colorBorderSecondary'); /* 更淡的边框 */
  border-radius: 12px;
  box-shadow: inset 0 0 20px rgb(0 0 0 / 2%); /* 内阴影增加质感 */
  transition: all 0.3s;
}

.stat-square-card:hover {
  border-color: transparent;
  box-shadow: 0 8px 24px rgb(0 0 0 / 12%); /* 更柔和的悬浮阴影 */
  transform: translateY(-2px);
}

.stat-label-corner {
  position: absolute;
  top: 12px;
  left: 14px;
  z-index: 2; /* 确保在背景之上 */
  font-size: 13px;
  font-weight: 500;
  line-height: 1;
  color: v-bind('token.colorTextSecondary');
  text-shadow: 0 0 4px v-bind('token.colorBgElevated'); /* 增加文字光晕，提高在复杂背景下的可读性 */
}

.stat-diff-corner {
  position: absolute;
  top: 12px;
  right: 14px;
  z-index: 2;
  display: flex;
  align-items: center;
  font-size: 12px;
  font-weight: normal;
  text-shadow: 0 0 4px v-bind('token.colorBgElevated');
}

.stat-value-center {
  z-index: 2; /* 确保在背景之上 */
  font-family:
    -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue',
    Arial, monospace;
  font-size: 18px;
  font-weight: 700;
  color: v-bind('token.colorText');
  text-shadow: 0 0 4px v-bind('token.colorBgElevated'); /* 增加文字光晕，提高在复杂背景下的可读性 */
}

.pie-chart-card {
  flex: 2;
  min-width: 300px;
}

/* Custom padding overrides */
:deep(.bar-chart-card .ant-card-body),
:deep(.daily-bar-chart-card .ant-card-body),
:deep(.pie-chart-card .ant-card-body) {
  padding: 10px !important;
}

@media (max-width: 1024px) {
  .stats-cards-group {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 8px;
    width: 100%;
  }

  .stat-square-card {
    width: 100%;
    min-width: 0;
    height: 80px;
  }

  .stat-label-corner {
    top: 8px;
    left: 10px;
    font-size: 12px;
  }

  .stat-diff-corner {
    top: 8px;
    right: 10px;
    font-size: 11px;
  }

  .stat-value-center {
    font-size: 15px;
  }
}
</style>
