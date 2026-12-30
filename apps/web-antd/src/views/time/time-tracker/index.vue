<script setup lang="ts">
import type { CSSProperties } from 'vue';

import type { TimeSlot } from './types';

import {
  computed,
  nextTick,
  onActivated,
  onDeactivated,
  onMounted,
  onUnmounted,
  ref,
  watch,
} from 'vue';

import { createIconifyIcon } from '@vben/icons';

import {
  AppstoreOutlined,
  ClockCircleOutlined,
  LeftOutlined,
  RightOutlined,
} from '@ant-design/icons-vue';
import {
  Button,
  ConfigProvider,
  DatePicker,
  Radio,
  Spin,
  theme,
} from 'ant-design-vue';
import dayjs from 'dayjs';

import {
  listCategories,
  timeCategoryRevision,
} from '#/api/core/time-tracker-category';
import GlobalFloatBtn from '#/components/global-float-btn/index.vue';

import { categoryMatches, slotCategories } from './category-tree';
import CategoryFilter from './components/CategoryFilter.vue';
import TimeTrackerModal from './components/TimeTrackerModal.vue';
import TrackerCards from './components/TrackerCards.vue';
import TrackerStatistics from './components/TrackerStatistics.vue';
import { defaultConfig } from './config';
import { createDaySwipe, daySwipeStyle } from './day-swipe';
import { groupSlotsByDate } from './tracker-summary';
import { useTrackerCalendar } from './useTrackerCalendar';
import { useTrackerDrag } from './useTrackerDrag';
import { useTrackerPeriods } from './useTrackerPeriods';
import {
  formatDuration,
  formatSlotTime,
  getSlotDuration,
  getSlotPosition,
} from './utils';

const { useToken } = theme;
const { token } = useToken();

// 响应式数据
const timelineRef = ref<HTMLElement>();
const timelineContainerRef = ref<HTMLElement>();
const weekTimelineContainerRef = ref<HTMLElement>();
const weekDaysContainerRef = ref<HTMLElement>();
const monthTimelineContainerRef = ref<HTMLElement>();
const monthHeaderRef = ref<HTMLElement>();
const monthDaysContainerRef = ref<HTMLElement>();
const mobileTimelineHeight = ref<number>(800);

const selectedFilterCategoryIds = ref<string[]>([]);
const timeTrackerModalRef = ref();
const currentTime = ref(0);
const {
  selectedDate,
  statMode,
  weekDays,
  monthDays,
  currentDayInfo,
  selectDay,
  shiftPeriod,
} = useTrackerCalendar();
const isMobile = ref(window.innerWidth < 1024);
const currentQuote = ref('');
const trendRefreshKey = ref(0);

// 视图模式：timeline 时间轴 / card 时间卡片
const VIEW_MODE_STORAGE_KEY = 'time-tracker-view-mode';
const viewMode = ref<'card' | 'timeline'>(
  typeof window !== 'undefined' &&
    window.localStorage?.getItem(VIEW_MODE_STORAGE_KEY) === 'card'
    ? 'card'
    : 'timeline',
);
watch(viewMode, (mode) => {
  try {
    window.localStorage?.setItem(VIEW_MODE_STORAGE_KEY, mode);
  } catch (error) {
    console.warn('保存视图模式偏好失败', error);
  }
});

const quotes = [
  '人生没有白走的路，每一步都算数',
  '种一棵树最好的时间是十年前，其次是现在',
  '千里之行，始于足下',
  '不积跬步，无以至千里',
  '想做的事做完了吗？',
  'Stay hungry, stay foolish.',
  '慢慢走，会很快',
  '盛年不重来，一日难再晨',
  '知行合一',
  '做，才有答案；不做，全是问题。',
];

// 配置
const config = ref({ ...defaultConfig });
const categoriesRevision = ref(-1);
const categoriesLoaded = computed(
  () => categoriesRevision.value === timeCategoryRevision.value,
);
const categoryFailed = ref(false);
let categoryRequest = 0;
let preparingCategories: Promise<void> | undefined;

// 加载分类配置
const loadCategories = async () => {
  categoryFailed.value = false;
  const revision = timeCategoryRevision.value;
  const request = ++categoryRequest;
  try {
    const data = await listCategories(true);
    if (
      data &&
      request === categoryRequest &&
      revision === timeCategoryRevision.value
    ) {
      config.value.categories = slotCategories(data);
      categoriesRevision.value = revision;

      // 如果当前默认分类不在新加载的分类中，则将第一个分类设为默认分类
      if (
        config.value.categories.length > 0 &&
        !config.value.categories.find(
          (cat) => cat.id === config.value.defaultCategoryId && !cat.isHidden,
        )
      ) {
        config.value.defaultCategoryId =
          config.value.categories.find((cat) => !cat.isHidden)?.id || '';
      }
    }
  } catch {
    if (request === categoryRequest && revision === timeCategoryRevision.value)
      categoryFailed.value = true;
  }
};

const periods = useTrackerPeriods();
const {
  timeSlots,
  previousPeriodTimeSlots,
  loading,
  currentFailed,
  hasCurrent,
  previousFailed,
  hasComparison,
  readPeriods,
  invalidatePeriods,
} = periods;
const daySlots = computed(() => groupSlotsByDate(timeSlots.value));
const {
  canEditSlot,
  dragOperation,
  dragPreview,
  handleSlotPointerDown,
  handleTrackPointerDown,
  cancelDrag,
} = useTrackerDrag({
  track: timelineRef,
  config,
  periods,
  currentDate: () => currentDayInfo.value.date,
  enabled: () =>
    active &&
    !isMobile.value &&
    statMode.value === 'day' &&
    viewMode.value === 'timeline',
  changed: () => {
    trendRefreshKey.value++;
  },
});

// 分类与当期、上期记录并行请求。直到本次分类就绪才提交记录，避免先显示错误的分类。
let resumePeriods = false;
let active = false;
function activateTracker() {
  if (active) return;
  active = true;
  if (!categoriesLoaded.value) preparingCategories = loadCategories();
  if (resumePeriods) {
    resumePeriods = false;
    void loadData();
  }
  syncClock();
  updateIsMobile();
  document.addEventListener('visibilitychange', syncClock);
  window.addEventListener('resize', updateIsMobile);
  window.addEventListener('resize', updateMobileTimelineHeight);
  window.addEventListener('resize', syncTimelineHeight);
  void nextTick(syncTimelineHeight);
}

function suspendTracker() {
  categoryRequest++;
  active = false;
  syncClock();
  document.removeEventListener('visibilitychange', syncClock);
  window.removeEventListener('resize', updateIsMobile);
  window.removeEventListener('resize', updateMobileTimelineHeight);
  window.removeEventListener('resize', syncTimelineHeight);
  cancelDrag();
  daySwipe.cancel();
}

onMounted(() => {
  currentQuote.value = quotes[Math.floor(Math.random() * quotes.length)] || '';
  activateTracker();
  void loadData();
});
onActivated(activateTracker);
onUnmounted(() => {
  invalidatePeriods();
  suspendTracker();
});

onDeactivated(() => {
  resumePeriods = loading.value;
  invalidatePeriods();
  suspendTracker();
});

function loadData(retry = false) {
  if (retry && loading.value) return;
  if (retry && categoryFailed.value) preparingCategories = loadCategories();
  if (retry && !currentFailed.value && !previousFailed.value) return;
  cancelDrag();
  return readPeriods(
    selectedDate.value,
    statMode.value,
    preparingCategories,
    retry,
    () => void nextTick(syncTimelineHeight),
  );
}

// 日期处理函数
const handleFilterChange = (categoryIds: null | string[]) => {
  selectedFilterCategoryIds.value = categoryIds || [];
};

const handleDateChange = () => {
  loadData();
};

const handleStatModeChange = () => {
  loadData();
  void nextTick(updateMobileTimelineHeight);
};
function changePeriod(amount: -1 | 1) {
  shiftPeriod(amount);
  void loadData();
}

const swipeOffset = ref(0);
const swipeDragging = ref(false);
const daySwipe = createDaySwipe(
  () => statMode.value === 'day' && !loading.value && !dragOperation.value,
  (offset) => changePeriod(offset > 0 ? 1 : -1),
  (offset, dragging) => {
    swipeOffset.value = offset;
    swipeDragging.value = dragging;
  },
);
function preventSwipeClick(event: MouseEvent) {
  if (!daySwipe.ignoreClick()) return;
  event.preventDefault();
  event.stopPropagation();
}

// 当前时间更新器
let timeUpdater: number | undefined;
function syncClock() {
  window.clearInterval(timeUpdater);
  timeUpdater = undefined;
  if (!active || document.visibilityState === 'hidden') return;
  const updateCurrentTime = () => {
    const now = new Date();
    currentTime.value = now.getHours() * 60 + now.getMinutes();
  };
  updateCurrentTime();
  timeUpdater = window.setInterval(updateCurrentTime, 60_000);
}

const updateIsMobile = () => {
  isMobile.value = window.innerWidth < 1024;
  nextTick(() => updateMobileTimelineHeight());
};

const syncMonthScroll = () => {
  if (monthHeaderRef.value && monthDaysContainerRef.value) {
    monthHeaderRef.value.scrollLeft = monthDaysContainerRef.value.scrollLeft;
  }
};

// 计算手机端可用高度
const updateMobileTimelineHeight = () => {
  if (!isMobile.value) return;
  const containerEl =
    statMode.value === 'week'
      ? weekTimelineContainerRef.value
      : statMode.value === 'month'
        ? monthTimelineContainerRef.value
        : timelineContainerRef.value;
  if (!containerEl) return;
  const rect = containerEl.getBoundingClientRect();
  const viewportHeight = window.innerHeight;
  mobileTimelineHeight.value = Math.max(300, viewportHeight - rect.top);
};
const categoriesById = computed(
  () =>
    new Map(config.value.categories.map((category) => [category.id, category])),
);
const getSlotCategory = (slot: TimeSlot) =>
  categoriesById.value.get(slot.categoryId);
const getSlotTitle = (slot: TimeSlot) =>
  slot.title || getSlotCategory(slot)?.name || '未知分类';
const categoryIcons = computed(
  () =>
    new Map(
      config.value.categories
        .filter((category) => category.icon)
        .map((category) => [category.id, createIconifyIcon(category.icon!)]),
    ),
);
const getSlotIcon = (slot: TimeSlot) =>
  categoryIcons.value.get(slot.categoryId);

// 判断时间槽是否应该显示图标（时间太短时不显示，避免拥挤）
const shouldShowSlotIcon = (slot: TimeSlot) => {
  const slotClass = getSlotClass(slot);
  return !slotClass; // 只有当 slotClass 为空（即高度 >= 40）时才显示图标
};

// 响应式时间轴高度，窗口大小变化时更新，触发 slot 位置重新计算
const timelineHeight = ref(800);

function syncTimelineHeight() {
  const container =
    statMode.value === 'week'
      ? weekDaysContainerRef.value
      : statMode.value === 'month'
        ? monthDaysContainerRef.value
        : timelineRef.value;
  if (container?.offsetHeight) timelineHeight.value = container.offsetHeight;
}

watch(
  [viewMode, statMode, hasCurrent],
  () => {
    cancelDrag();
    updateMobileTimelineHeight();
    void nextTick(syncTimelineHeight);
  },
  { flush: 'post' },
);

// 获取时间段样式类
const getSlotClass = (slot: TimeSlot) => {
  const { height } = getSlotPosition(slot, timelineHeight.value);
  if (height < 20) return 'is-tiny';
  if (height < 40) return 'is-small';
  return '';
};

// 样式计算
const getSlotStyle = (slot: TimeSlot) => {
  const { top, height } = getSlotPosition(slot, timelineHeight.value);
  const category = getSlotCategory(slot);

  // 高亮显示选中的分类
  const isHighlighted =
    selectedFilterCategoryIds.value.length > 0
      ? categoryMatches(
          slot.categoryId,
          selectedFilterCategoryIds.value,
          config.value.categories,
        )
      : false;

  // 判断是否是未来的时间段
  const today = dayjs().format('YYYY-MM-DD');
  const isFuture =
    slot.date > today ||
    (slot.date === today && slot.startMinute > currentTime.value);

  const style: CSSProperties = {
    top: `${top}px`,
    height: `${height}px`,
    backgroundColor: category?.color || token.value.colorFill,
    opacity:
      selectedFilterCategoryIds.value.length > 0 && !isHighlighted ? 0.3 : 1,
    zIndex: isHighlighted ? 10 : 1,
  };

  if (isHighlighted) {
    style.border = isFuture
      ? `2px dashed ${token.value.colorPrimary}`
      : `2px solid ${token.value.colorPrimary}`;
    style.boxShadow = `0 0 8px ${token.value.colorPrimary}80`; // Simple alpha approximation
  } else {
    style.border = isFuture ? '2px dashed #fff' : 'none';
    // 只在底部画分隔线，避免相邻卡片边框叠成 2px，且不占用内容高度。
    style.boxShadow = isFuture
      ? 'none'
      : `inset 0 -1px 0 ${token.value.colorBgContainer}`;
  }

  if (isFuture) {
    // 添加点状填充效果
    style.backgroundImage =
      'radial-gradient(rgba(255, 255, 255, 0.3) 1.5px, transparent 1.5px)';
    style.backgroundSize = '6px 6px';
  }

  return style;
};

const handleSlotClick = (slot: TimeSlot, event?: MouseEvent) => {
  if (!canEditSlot(slot.id, event)) return;
  timeTrackerModalRef.value?.open(slot, undefined, timeSlots.value);
};

const handleAddSlot = () => {
  const currentDate = currentDayInfo.value.date;
  timeTrackerModalRef.value?.open(undefined, currentDate, timeSlots.value);
};

const handleModalSuccess = () => {
  trendRefreshKey.value++;
  loadData();
};
</script>

<template>
  <div class="time-tracker">
    <!-- 标题和操作栏 -->
    <div class="header">
      <div class="header-left" v-if="!isMobile">
        <span class="quote-text">{{ currentQuote }}</span>
      </div>
      <div class="header-right">
        <!-- 日期切换区 -->
        <ConfigProvider :wave="{ disabled: true }">
          <div class="date-picker-container">
            <Button
              type="text"
              :aria-label="statMode === 'day' ? '前一天' : '上一周期'"
              @click="changePeriod(-1)"
              :disabled="loading"
              class="date-nav-button"
              :size="isMobile ? 'small' : 'middle'"
            >
              <template #icon><LeftOutlined /></template>
            </Button>
            <div class="date-picker-wrapper">
              <span class="date-text">{{
                selectedDate.format('YYYY-MM-DD')
              }}</span>
              <DatePicker
                class="hidden-date-picker"
                aria-label="选择日期"
                v-model:value="selectedDate"
                format="YYYY-MM-DD"
                :allow-clear="false"
                @change="handleDateChange"
                :disabled="loading"
                :size="isMobile ? 'small' : 'middle'"
              >
                <template #suffixIcon></template>
              </DatePicker>
            </div>
            <Button
              type="text"
              :aria-label="statMode === 'day' ? '后一天' : '下一周期'"
              @click="changePeriod(1)"
              :disabled="loading"
              class="date-nav-button"
              :size="isMobile ? 'small' : 'middle'"
            >
              <template #icon><RightOutlined /></template>
            </Button>
          </div>
        </ConfigProvider>
        <div class="toolbar-controls">
          <!-- 日周月切换区 -->
          <Radio.Group
            class="toolbar-segments"
            aria-label="统计周期"
            v-model:value="statMode"
            @change="handleStatModeChange"
            :disabled="loading"
            :size="isMobile ? 'small' : 'default'"
          >
            <Radio.Button value="day">日</Radio.Button>
            <Radio.Button value="week">周</Radio.Button>
            <Radio.Button value="month">月</Radio.Button>
          </Radio.Group>
          <!-- 视图模式切换：时间轴 / 时间卡片 -->
          <Radio.Group
            class="toolbar-segments"
            aria-label="记录展示方式"
            v-model:value="viewMode"
            :size="isMobile ? 'small' : 'default'"
            :disabled="loading"
          >
            <Radio.Button value="timeline" aria-label="时间轴视图">
              <ClockCircleOutlined />
            </Radio.Button>
            <Radio.Button value="card" aria-label="卡片视图">
              <AppstoreOutlined />
            </Radio.Button>
          </Radio.Group>
          <!-- 筛选始终位于操作区末尾 -->
          <div class="actions">
            <CategoryFilter
              :categories="config.categories"
              :loading="loading"
              :size="isMobile ? 'small' : 'middle'"
              multiple
              @filter-change="handleFilterChange"
            />
          </div>
        </div>
      </div>
    </div>

    <div
      v-if="currentFailed || previousFailed || categoryFailed"
      role="alert"
      class="flex items-center justify-center gap-2"
    >
      <span v-if="currentFailed">本期记录加载失败</span>
      <span v-if="previousFailed">上期对比加载失败</span>
      <span v-if="categoryFailed">分类加载失败</span>
      <Button size="small" :disabled="loading" @click="loadData(true)">
        重试
      </Button>
    </div>
    <div class="content-layout">
      <div
        class="left-panel"
        :class="{ 'day-swipe-panel': statMode === 'day' }"
        @touchstart="daySwipe.touchStart"
        @touchmove="daySwipe.touchMove"
        @touchend="daySwipe.touchEnd"
        @touchcancel="daySwipe.cancel"
        @click.capture="preventSwipeClick"
      >
        <Spin
          class="day-swipe-surface"
          :style="daySwipeStyle(swipeOffset, swipeDragging)"
          :spinning="loading"
          :size="isMobile ? 'small' : 'large'"
        >
          <div v-if="!hasCurrent && currentFailed"></div>
          <TrackerCards
            v-else-if="viewMode === 'card'"
            :time-slots="timeSlots"
            :selected="selectedFilterCategoryIds"
            :categories="config.categories"
            :grouped="statMode !== 'day'"
            :current-time="currentTime"
            @edit="handleSlotClick"
          />
          <template v-else>
            <template v-if="statMode === 'week'">
              <div
                class="week-timeline-container"
                ref="weekTimelineContainerRef"
                :style="isMobile ? { height: `${mobileTimelineHeight}px` } : {}"
              >
                <div class="week-header">
                  <div class="time-scale-header"></div>
                  <div
                    v-for="day in weekDays"
                    :key="day.date"
                    class="week-day-header"
                    @click="selectDay(day.date)"
                    :class="{ active: currentDayInfo.date === day.date }"
                  >
                    <div class="day-name">{{ day.weekday }}</div>
                    <div class="day-date">
                      {{ dayjs(day.date).format('MM-DD') }}
                    </div>
                  </div>
                </div>

                <div class="week-timeline-wrapper">
                  <div class="time-scale">
                    <div
                      v-for="hour in 24"
                      :key="hour"
                      class="hour-marker"
                      :style="{ top: `${(hour / 24) * 100}%` }"
                    >
                      <span class="hour-label" v-if="hour < 24">{{
                        hour
                      }}</span>
                    </div>
                  </div>

                  <div class="week-days-container" ref="weekDaysContainerRef">
                    <div
                      v-for="day in weekDays"
                      :key="day.date"
                      class="week-day-track"
                    >
                      <div
                        v-for="slot in daySlots.get(day.date) ?? []"
                        :key="slot.id"
                        class="time-slot"
                        :class="getSlotClass(slot)"
                        :style="{
                          ...getSlotStyle(slot),
                          pointerEvents: loading ? 'none' : 'auto',
                        }"
                        @mousedown="handleSlotPointerDown($event, slot)"
                        @click="handleSlotClick(slot, $event)"
                      >
                        <div class="slot-content">
                          <div
                            class="slot-info"
                            :style="
                              isMobile
                                ? {
                                    flexDirection: 'column',
                                    alignItems: 'center',
                                    gap: '0',
                                  }
                                : {}
                            "
                          >
                            <component
                              v-if="
                                getSlotIcon(slot) && shouldShowSlotIcon(slot)
                              "
                              :is="getSlotIcon(slot)"
                              class="slot-icon"
                            />
                            <span class="slot-title">{{
                              getSlotTitle(slot)
                            }}</span>
                            <span
                              class="slot-time"
                              :style="
                                isMobile
                                  ? { fontSize: '10px', lineHeight: '1.2' }
                                  : { fontSize: '11px' }
                              "
                            >
                              {{ formatDuration(getSlotDuration(slot)) }}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </template>

            <template v-else-if="statMode === 'month'">
              <div
                class="month-timeline-container"
                ref="monthTimelineContainerRef"
                :style="
                  isMobile
                    ? {
                        height: `${mobileTimelineHeight}px`,
                        '--month-day-count': monthDays.length,
                      }
                    : { '--month-day-count': monthDays.length }
                "
              >
                <div class="month-header" ref="monthHeaderRef">
                  <div class="time-scale-header"></div>
                  <div
                    v-for="day in monthDays"
                    :key="day.date"
                    class="month-day-header"
                    @click="selectDay(day.date)"
                    :class="{ active: currentDayInfo.date === day.date }"
                  >
                    <div class="day-name">{{ day.weekday }}</div>
                    <div class="day-date">
                      {{ dayjs(day.date).format('MM-DD') }}
                    </div>
                  </div>
                </div>

                <div class="month-timeline-wrapper">
                  <div class="time-scale">
                    <div
                      v-for="hour in 24"
                      :key="hour"
                      class="hour-marker"
                      :style="{ top: `${(hour / 24) * 100}%` }"
                    >
                      <span class="hour-label" v-if="hour < 24">{{
                        hour
                      }}</span>
                    </div>
                  </div>

                  <div
                    class="month-days-container"
                    ref="monthDaysContainerRef"
                    @scroll="syncMonthScroll"
                  >
                    <div
                      v-for="day in monthDays"
                      :key="day.date"
                      class="month-day-track"
                    >
                      <div
                        v-for="slot in daySlots.get(day.date) ?? []"
                        :key="slot.id"
                        class="time-slot"
                        :style="{
                          ...getSlotStyle(slot),
                          pointerEvents: loading ? 'none' : 'auto',
                        }"
                        @mousedown="handleSlotPointerDown($event, slot)"
                        @click="handleSlotClick(slot, $event)"
                      >
                        <div class="slot-content">
                          <div class="slot-info">
                            <component
                              v-if="
                                getSlotIcon(slot) && shouldShowSlotIcon(slot)
                              "
                              :is="getSlotIcon(slot)"
                              class="slot-icon"
                            />
                            <span class="slot-title">{{
                              getSlotTitle(slot)
                            }}</span>
                            <span
                              v-if="getSlotDuration(slot) > 60"
                              class="slot-time"
                              style="font-size: 10px"
                            >
                              {{ formatDuration(getSlotDuration(slot)) }}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </template>

            <template v-else>
              <div
                class="timeline-container"
                ref="timelineContainerRef"
                :style="isMobile ? { height: `${mobileTimelineHeight}px` } : {}"
              >
                <div class="day-header">
                  <div class="time-scale-header"></div>
                  <div class="day-column-header active">
                    <div class="day-name">{{ currentDayInfo.weekday }}</div>
                    <div class="day-date">
                      {{ dayjs(currentDayInfo.date).format('MM-DD') }}
                    </div>
                  </div>
                </div>

                <div class="timeline-body-wrapper">
                  <div class="time-scale">
                    <div
                      v-for="hour in 24"
                      :key="hour"
                      class="hour-marker"
                      :style="{ top: `${(hour / 24) * 100}%` }"
                    >
                      <span class="hour-label" v-if="hour < 24">{{
                        hour
                      }}</span>
                    </div>
                  </div>

                  <div
                    ref="timelineRef"
                    class="timeline-track"
                    @mousedown="handleTrackPointerDown"
                    :style="{
                      cursor: loading
                        ? 'not-allowed'
                        : isMobile
                          ? 'default'
                          : 'crosshair',
                    }"
                  >
                    <div
                      v-for="slot in timeSlots"
                      :key="slot.id"
                      class="time-slot"
                      :class="getSlotClass(slot)"
                      :style="{
                        ...getSlotStyle(slot),
                        pointerEvents: loading ? 'none' : 'auto',
                      }"
                      @mousedown="handleSlotPointerDown($event, slot)"
                      @click="handleSlotClick(slot, $event)"
                    >
                      <div class="slot-content">
                        <div class="slot-info">
                          <component
                            v-if="getSlotIcon(slot) && shouldShowSlotIcon(slot)"
                            :is="getSlotIcon(slot)"
                            class="slot-icon"
                          />
                          <span class="slot-title">{{
                            getSlotTitle(slot)
                          }}</span>
                          <span class="slot-time">
                            {{ formatSlotTime(slot) }}
                            <span style="margin-left: 4px; opacity: 0.8">
                              {{ formatDuration(getSlotDuration(slot)) }}
                            </span>
                          </span>
                        </div>
                      </div>
                    </div>
                    <div
                      v-if="dragPreview"
                      class="drag-preview"
                      :style="dragPreview"
                    ></div>
                  </div>
                </div>
              </div>
            </template>
          </template>
        </Spin>
      </div>
      <div class="right-panel">
        <div>
          <TrackerStatistics
            :time-slots="timeSlots"
            :previous="previousPeriodTimeSlots"
            :categories="config.categories"
            :selected-date="selectedDate"
            :selected-filter-category-ids="selectedFilterCategoryIds"
            :stat-mode="statMode"
            :trend-refresh-key="trendRefreshKey"
            :has-current="hasCurrent"
            :has-comparison="hasComparison"
          />
        </div>
      </div>
    </div>

    <GlobalFloatBtn @click="handleAddSlot" :disabled="loading" />

    <!-- 时间段编辑模态框 -->
    <TimeTrackerModal
      ref="timeTrackerModalRef"
      :category-options="categoriesLoaded ? config.categories : undefined"
      @success="handleModalSuccess"
    />
  </div>
</template>

<style scoped>
.day-swipe-panel {
  overflow: hidden;
  touch-action: pan-y pinch-zoom;
}

@media (prefers-reduced-motion: reduce) {
  .day-swipe-surface {
    transition: none !important;
  }
}

.time-tracker {
  max-width: none;
  padding: 20px;
  margin: 0;
}

.header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}

.header-left {
  display: flex;
  flex: 1;
  align-items: center;
  margin-right: 20px;
}

.quote-text {
  font-size: 14px;
  color: v-bind('token.colorTextSecondary');
  letter-spacing: 0.9px;
}

.header-right {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  justify-content: flex-end;
  align-items: center;
}

.toolbar-controls {
  display: flex;
  flex-shrink: 0;
  gap: 8px;
  align-items: center;
}

.actions {
  display: flex;
  flex-shrink: 0;
  align-items: center;
}

.toolbar-segments {
  display: inline-flex;
  flex-wrap: nowrap;
}

.toolbar-segments :deep(.ant-radio-button-wrapper) {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 32px;
  height: 32px;
  padding: 0 10px;
  background: transparent;
}

.toolbar-segments
  :deep(
    .ant-radio-button-wrapper-checked:not(.ant-radio-button-wrapper-disabled)
  ) {
  background: transparent;
}

.actions :deep(.ant-btn) {
  width: 32px;
  height: 32px;
  padding: 0;
  background: transparent;
  box-shadow: none;
}

.content-layout {
  display: flex;
  gap: 16px;
  align-items: flex-start;
}

.left-panel {
  flex: 2;
  min-width: 500px;
}

.right-panel {
  display: flex;
  flex: 3;
  flex-direction: column;
  gap: 16px;
  min-width: 300px;
}

.date-picker-container {
  display: flex;
  flex-shrink: 0;
  align-items: center;
}

.date-nav-button.ant-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px !important;
  height: 32px !important;
  padding: 0 !important;
  color: v-bind('token.colorTextSecondary');
  background: transparent !important;
  border: none !important;
  border-radius: 6px !important;
  box-shadow: none !important;
  transition:
    color 0.2s,
    background-color 0.2s;
}

.date-nav-button.ant-btn:hover {
  color: v-bind('token.colorPrimary');
  background-color: v-bind('token.controlItemBgHover') !important;
}

.date-nav-button.ant-btn:active {
  color: v-bind('token.colorPrimaryActive');
  background-color: v-bind('token.controlItemBgActive') !important;
}

.date-picker-wrapper {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 32px;
  padding: 0 4px;
  cursor: pointer;
}

.date-picker-wrapper:hover {
  background-color: v-bind('token.controlItemBgHover');
}

.date-text {
  font-size: 14px;
  font-variant-numeric: tabular-nums;
  line-height: 1.5;
  color: v-bind('token.colorText');
}

.hidden-date-picker {
  position: absolute;
  top: 0;
  left: 0;
  z-index: 1;
  visibility: visible;
  width: 100% !important;
  min-width: 0 !important;
  height: 100% !important;
  padding: 0 !important;
  margin: 0 !important;
  opacity: 0;
}

.hidden-date-picker,
.hidden-date-picker :deep(input) {
  cursor: pointer;
}

/* 覆盖之前的样式，避免冲突 */
.date-picker-container .ant-picker {
  width: auto !important;
  background: transparent !important;
  border: none !important;
  box-shadow: none !important;
}

.date-picker-container .ant-picker::before,
.date-picker-container .ant-picker::after {
  display: none;
}

.category-label {
  margin-right: 15px;
  font-weight: 500;
  color: v-bind('token.colorTextSecondary');
}

.category-buttons {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.category-popover {
  max-width: 280px;
}

.category-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.category-button-content {
  display: flex;
  gap: 6px;
  align-items: center;
}

.color-indicator {
  width: 12px;
  height: 12px;
}

.timeline-container,
.week-timeline-container,
.month-timeline-container {
  --time-scale-width: 32px;
}

.timeline-container {
  position: relative;
  display: flex;
  flex-direction: column;
  height: calc(100vh - 160px);
  overflow: hidden;
  background: v-bind('token.colorBgContainer');
  border: 1px solid v-bind('token.colorBorder');
  border-radius: 6px;
}

.day-header {
  display: grid;
  grid-template-columns: var(--time-scale-width) 1fr;
  height: 45px;
  background: v-bind('token.colorBgContainer');
  border-bottom: 1px solid v-bind('token.colorSplit');
}

.day-column-header {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  cursor: default;
  transition: background-color 0.2s;
}

.day-column-header.active {
  font-weight: 500;
}

.timeline-body-wrapper {
  display: flex;
  flex: 1;
  overflow: hidden;
}

/* 按周统计样式 */
.week-timeline-container {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: calc(100vh - 160px);
}

.month-timeline-container {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: calc(100vh - 160px);

  /* 声明默认值以消除 IDE/Linter 警告 */
  --month-day-count: 30;
}

.month-header {
  display: grid;
  grid-template-columns: var(--time-scale-width) repeat(
      var(--month-day-count, 30),
      1fr
    );
  height: 45px;
  overflow: hidden;
  background: v-bind('token.colorBgContainer');
  border-bottom: 1px solid v-bind('token.colorSplit');
}

.month-day-header {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-width: 80px;
  cursor: pointer;
  border-right: 1px solid v-bind('token.colorSplit');
  transition: background-color 0.2s;
}

.month-day-header:hover {
  background: v-bind('token.controlItemBgHover');
}

.month-day-header.active {
  font-weight: 500;
  background: v-bind('token.controlItemBgActive');
}

.month-timeline-wrapper {
  display: flex;
  flex: 1;
  overflow: hidden;
}

.month-days-container {
  display: grid;
  flex: 1;
  grid-template-columns: repeat(var(--month-day-count, 30), minmax(80px, 1fr));
  overflow-x: auto;
}

.month-day-track {
  position: relative;
  min-width: 80px;
  background: v-bind('token.colorBgContainer');
  border-right: 1px solid v-bind('token.colorSplit');
}

.month-day-track .time-slot {
  left: 2px;
  width: calc(100% - 4px);
}

.month-day-track .slot-content {
  padding: 3px;
}

.month-day-track .slot-info {
  flex-direction: column;
  gap: 2px;
}

.month-day-track .slot-title {
  font-size: 11px;
  line-height: 1.2;
}

.week-header {
  display: grid;
  grid-template-columns: var(--time-scale-width) repeat(7, 1fr);
  height: 45px;
  background: v-bind('token.colorBgContainer');
  border-bottom: 1px solid v-bind('token.colorSplit');
}

.time-scale-header {
  flex-shrink: 0;
  width: var(--time-scale-width);
  border-right: 1px solid v-bind('token.colorBorderSecondary');
}

.week-day-header {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  border-right: 1px solid v-bind('token.colorSplit');
  transition: background-color 0.2s;
}

.week-day-header:hover {
  background: v-bind('token.controlItemBgHover');
}

.week-day-header.active {
  font-weight: 500;
  background: v-bind('token.controlItemBgActive');
}

.day-name {
  margin-bottom: 4px;
  font-size: 14px;
  color: v-bind('token.colorText');
}

.day-date {
  font-size: 8px;
  color: v-bind('token.colorTextSecondary');
}

.week-timeline-wrapper {
  display: flex;
  flex: 1;
  overflow: hidden;
}

.week-days-container {
  display: grid;
  flex: 1;
  grid-template-columns: repeat(7, minmax(0, 1fr));
}

.week-day-track {
  position: relative;
  min-width: 0;
  background: v-bind('token.colorBgContainer');
  border-right: 1px solid v-bind('token.colorSplit');
}

/* 调整时间槽在周视图中的样式 */
.week-day-track .time-slot {
  left: 5px;
  width: calc(100% - 10px);
}

.week-day-track .slot-content {
  padding: 4px;
}

.week-day-track .slot-info {
  flex-direction: column;
  gap: 2px;
}

.week-day-track .slot-title {
  font-size: 12px;
  line-height: 1.2;
}

.time-scale {
  position: relative;
  flex-shrink: 0;
  width: var(--time-scale-width);
  background: v-bind('token.colorBgContainer');
  border-right: 1px solid v-bind('token.colorBorderSecondary');
}

.hour-marker {
  position: absolute;
  left: 0;
  width: 100%;
  height: 1px;
}

.hour-marker::after {
  position: absolute;
  right: 0;
  width: 4px;
  height: 1px;
  content: '';
  background: v-bind('token.colorSplit');
}

.hour-label {
  position: absolute;
  top: 50%;
  left: 0;
  width: 100%;
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  color: v-bind('token.colorTextSecondary');
  text-align: center;
  transform: translateY(-50%);
}

.timeline-track {
  position: relative;
  flex: 1;
  cursor: crosshair;
  user-select: none;
  background: v-bind('token.colorBgContainer');
}

.time-slot {
  position: absolute;
  left: 10px;
  width: calc(100% - 20px);
  cursor: move;
  border: 1px solid v-bind('token.colorBgContainer');
  border-radius: 4px;
  transition: all 0.2s;
}

.time-slot:hover {
  border-color: v-bind('token.colorText');
  box-shadow: 0 2px 8px rgb(0 0 0 / 15%);
  transform: translateX(-1px);
}

.time-slot.is-small .slot-content {
  padding: 0 4px;
}

.time-slot.is-small .slot-info {
  gap: 4px;
}

.time-slot.is-small .slot-title {
  font-size: 12px;
}

.time-slot.is-small .slot-time {
  font-size: 12px;
  transform: scale(0.85);
  transform-origin: center center;
}

.time-slot.is-tiny .slot-content {
  padding: 0 2px;
}

.time-slot.is-tiny .slot-info {
  gap: 2px;
}

.time-slot.is-tiny .slot-title {
  font-size: 12px;
  transform: scale(0.85);
  transform-origin: center center;
}

.time-slot.is-tiny .slot-time {
  font-size: 12px;
  transform: scale(0.85);
  transform-origin: center center;
}

.slot-content {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  padding: 8px;
  overflow: hidden;
  font-weight: 500;
  color: white;
}

.slot-info {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: center;
  width: 100%;
}

.slot-title {
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 14px;
  white-space: nowrap;
}

.slot-time {
  font-size: 12px;
  white-space: nowrap;
  opacity: 0.9;
}

.slot-icon {
  flex-shrink: 0;
  width: 14px;
  height: 14px;
}

/* 上下边缘光标指示，仅支持 hover 的设备生效 */
@media (hover: hover) {
  .time-slot::before,
  .time-slot::after {
    content: '';
    position: absolute;
    left: 0;
    width: 100%;
    height: 8px;
    z-index: 1;
  }

  .time-slot::before {
    top: 0;
    cursor: row-resize;
  }

  .time-slot::after {
    bottom: 0;
    cursor: row-resize;
  }
}

.drag-preview {
  position: absolute;
  left: 10px;
  width: calc(100% - 20px);
  pointer-events: none;
  border: 2px dashed rgb(0 0 0 / 30%);
  border-radius: 4px;
}

/* 手机端样式 */
@media (max-width: 1024px) {
  .date-nav-button.ant-btn {
    width: 44px !important;
    height: 44px !important;
  }

  .date-picker-wrapper {
    height: 44px;
  }

  .toolbar-segments :deep(.ant-radio-button-wrapper),
  .actions :deep(.ant-btn) {
    min-width: 44px;
    height: 44px;
  }

  .timeline-container,
  .week-timeline-container,
  .month-timeline-container {
    --time-scale-width: 28px;
  }
}

@media (max-width: 1024px) {
  .time-tracker {
    padding: 10px;
  }

  .content-layout {
    flex-direction: column;
  }

  .left-panel,
  .right-panel {
    width: 100%;
    min-width: 0;
  }

  .header {
    align-items: center;
  }

  .header-right {
    width: 100%;
  }

  .date-picker-container {
    margin-right: auto;
  }

  .timeline-container {
    height: calc(100vh - 320px);
  }

  .week-timeline-container {
    height: calc(100vh - 320px);
  }

  .month-timeline-container {
    height: calc(100vh - 320px);
  }

  .month-header {
    grid-template-columns: var(--time-scale-width) repeat(
        var(--month-day-count, 30),
        minmax(45px, 1fr)
      );
  }

  .month-day-header {
    min-width: 45px;
    padding: 2px;
  }

  .month-days-container {
    grid-template-columns: repeat(
      var(--month-day-count, 30),
      minmax(45px, 1fr)
    );
  }

  .month-day-track {
    min-width: 45px;
    overflow: hidden;
  }

  .hour-label {
    font-size: 10px;
  }

  .slot-title {
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 10px;
    white-space: nowrap;
  }

  .slot-time {
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 9px;
    white-space: nowrap;
  }

  .week-day-track {
    min-width: 0;
  }

  /* 月视图时间槽：与日/周一致，高度严格按时长比例，不设最小高度 */
  .month-day-track .time-slot {
    left: 1px;
    width: calc(100% - 2px);
  }

  .month-day-track .slot-content {
    padding: 2px 1px;
    overflow: hidden;
  }

  .month-day-track .slot-info {
    flex-wrap: wrap;
    gap: 2px;
  }

  .day-name {
    font-size: 12px;
  }

  .day-date {
    font-size: 7px;
  }
}
</style>
