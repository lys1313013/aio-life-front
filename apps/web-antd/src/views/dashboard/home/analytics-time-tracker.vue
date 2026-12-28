<script lang="ts" setup>
import type { TimeTrackerCategoryEntity } from '#/api/core/time-tracker-category';
import type { TimeSlot } from '#/views/time/time-tracker/types';

import {
  computed,
  onActivated,
  onBeforeUnmount,
  onDeactivated,
  onMounted,
  ref,
  shallowRef,
  watch,
} from 'vue';

import dayjs from 'dayjs';

import { queryByDateRange } from '#/api/core/time-tracker';
import {
  listCategories,
  timeCategoryRevision,
} from '#/api/core/time-tracker-category';
import { slotCategories } from '#/views/time/time-tracker/category-tree';
import {
  freeMinutesBefore,
  freeTimeRanges,
} from '#/views/time/time-tracker/time-selection';
import { formatDuration } from '#/views/time/time-tracker/utils';

import TimeCardDay from './components/TimeCardDay.vue';
import { createTimeCardSwipe } from './utils/time-card-swipe';
import { useHomeRequest } from './utils/useHomeRequest';

const props = defineProps<{
  nowMinutes: number;
  sorting?: boolean;
  today: string;
}>();
const emit = defineEmits<{
  edit: [record: TimeSlot, date: string, records: TimeSlot[]];
  'update:date': [value: string];
}>();

const viewport = ref<HTMLDivElement>();
const displayedDate = ref('');
// 空值跟随今天，历史日期在刷新和返回首页时保留。
let selectedDate = '';
let requestedDate = '';
const snapshots = shallowRef<Record<string, TimeSlot[]>>({});
const freeRanges = computed(() => {
  const date = displayedDate.value;
  const records = snapshots.value[date];
  return date === props.today && records?.length
    ? freeTimeRanges({ date }, records)
    : null;
});
const unrecordedText = computed(() =>
  freeRanges.value === null
    ? ''
    : formatDuration(freeMinutesBefore(freeRanges.value, props.nowMinutes)),
);
const categories = shallowRef<TimeTrackerCategoryEntity[]>([]);
const animateChartDate = ref('');
const dragOffset = ref(0);
const snapStep = ref(0);
const snapDuration = ref(0);
let snapTimer: ReturnType<typeof setTimeout> | undefined;
let commitSnap: (() => void) | undefined;
let active = true;

const shiftDate = (date: string, step: number) =>
  dayjs(date).add(step, 'day').format('YYYY-MM-DD');
const pages = computed(() => {
  if (!displayedDate.value) return [{ date: '', step: 0 }];
  return [-1, 0, 1].flatMap((step) => {
    const date = shiftDate(displayedDate.value, step);
    return date <= props.today || step === 0 ? [{ date, step }] : [];
  });
});
const trackStyle = computed(() => ({
  transform: `translate3d(calc(${-snapStep.value * 100}% + ${dragOffset.value}px), 0, 0)`,
  transitionDuration: `${snapDuration.value}ms`,
}));

function display(date: string) {
  if (!snapshots.value[date]) return;
  displayedDate.value = date;
  emit('update:date', date);
}

function targetDate() {
  return selectedDate || dayjs().format('YYYY-MM-DD');
}

const categoriesRevision = ref(-1);
const request = useHomeRequest({
  intervalSeconds: 300,
  initialLoading: true,
  onStart: () => {
    requestedDate = targetDate();
  },
  onResume() {
    if (categoriesRevision.value !== timeCategoryRevision.value)
      void loadData();
  },
  fetch: async () => {
    const revision = timeCategoryRevision.value;
    const today = dayjs().format('YYYY-MM-DD');
    const date = requestedDate;
    const startDate = shiftDate(date, -1);
    const endDate = date === today ? date : shiftDate(date, 1);
    const [nextCategories, records] = await Promise.all([
      listCategories(true),
      queryByDateRange({ condition: { startDate, endDate } }),
    ]);
    const days: Record<string, TimeSlot[]> = {};
    for (let day = startDate; day <= endDate; day = shiftDate(day, 1)) {
      days[day] = [];
    }
    for (const record of records) days[record.date]?.push(record);
    return { date, days, nextCategories, revision };
  },
  apply: ({ date, days, nextCategories, revision }) => {
    if (date !== targetDate() || revision !== timeCategoryRevision.value) {
      void Promise.resolve().then(() => loadData(true));
      return;
    }
    const commit = () => {
      animateChartDate.value = displayedDate.value ? '' : date;
      snapshots.value = days;
      categories.value = nextCategories;
      categoriesRevision.value = revision;
      display(date);
    };
    // 滑动时保留两侧已有图表，吸附完成后再更新数据和标题。
    if (snapStep.value) commitSnap = commit;
    else commit();
  },
  onSettled: () => finishSnap(),
});
const { failed, loaded, loading } = request;
const loadData = (force = false) => request.load(force);
watch(
  () => props.today,
  (today) => {
    if (
      selectedDate ||
      displayedDate.value === today ||
      (loading.value && requestedDate === today)
    )
      return;
    void loadData(true);
  },
);
const busy = computed(() => snapStep.value !== 0 || snapDuration.value > 0);
const moving = computed(() => dragOffset.value !== 0 || busy.value);

function resetTrack() {
  clearTimeout(snapTimer);
  snapTimer = undefined;
  commitSnap = undefined;
  snapStep.value = 0;
  snapDuration.value = 0;
  dragOffset.value = 0;
}

function finishSnap() {
  if (!snapStep.value || snapTimer || loading.value) return;
  if (failed.value) {
    animateTo(0);
    return;
  }
  if (!commitSnap) return;
  // 相邻日期已经在屏内，复位轨道时保留这一个日期的 DOM 和滚动位置。
  commitSnap();
  resetTrack();
}

function animateTo(step: number) {
  clearTimeout(snapTimer);
  const reduceMotion = window.matchMedia(
    '(prefers-reduced-motion: reduce)',
  ).matches;
  snapDuration.value = reduceMotion ? 0 : step === 0 ? 260 : 360;
  snapStep.value = step;
  dragOffset.value = 0;
  if (snapDuration.value) {
    snapTimer = setTimeout(() => {
      snapTimer = undefined;
      if (step === 0) resetTrack();
      else finishSnap();
    }, snapDuration.value);
  } else {
    snapTimer = undefined;
  }
}

function canChange(step: number) {
  return (
    Boolean(displayedDate.value) &&
    shiftDate(displayedDate.value, step) <= props.today
  );
}

function changeDate(step: number) {
  if (step === 0) {
    if (dragOffset.value) animateTo(0);
    return;
  }
  const date = shiftDate(displayedDate.value, step);
  selectedDate = date === props.today ? '' : date;
  animateTo(step);
  void loadData(true);
}

const swipe = createTimeCardSwipe({
  canChange,
  enabled: () =>
    active && loaded.value && !loading.value && !busy.value && !props.sorting,
  onDrag: (offset) => {
    dragOffset.value = offset;
  },
  onRelease: changeDate,
  width: () => viewport.value?.clientWidth || 0,
});

function ignoreClick() {
  return moving.value || swipe.ignoreClick();
}
function blockSwipeClick(event: MouseEvent) {
  if (!ignoreClick()) return;
  event.preventDefault();
  event.stopPropagation();
}
function cancelSwipe() {
  swipe.cancel();
  if (dragOffset.value) animateTo(0);
}
watch(
  () => props.sorting,
  (sorting) => {
    if (sorting) cancelSwipe();
  },
);
function handleWheel(event: WheelEvent) {
  if (swipe.wheel(event)) return;
  const list = viewport.value?.querySelector<HTMLDivElement>(
    '.time-day-page-active .time-record-scroll',
  );
  if (!list || event.ctrlKey || event.deltaY === 0) return;

  const maxScrollTop = list.scrollHeight - list.clientHeight;
  if (maxScrollTop <= 0) return;
  const unit =
    event.deltaMode === 1
      ? list.clientHeight / 5
      : event.deltaMode === 2
        ? list.clientHeight
        : 1;
  const nextScrollTop = Math.max(
    0,
    Math.min(maxScrollTop, list.scrollTop + event.deltaY * unit),
  );
  // 还能滚动明细时，饼图和列表区域统一带动明细；边界交还页面滚动。
  if (nextScrollTop === list.scrollTop) return;
  event.preventDefault();
  event.stopPropagation();
  list.scrollTop = nextScrollTop;
}

function handleEditRecord(record: TimeSlot) {
  if (loading.value || ignoreClick()) return;
  emit(
    'edit',
    record,
    displayedDate.value,
    snapshots.value[displayedDate.value] ?? [],
  );
}

onMounted(() => {
  window.addEventListener('pointermove', swipe.pointerMove);
  window.addEventListener('pointerup', swipe.pointerEnd);
  window.addEventListener('pointercancel', swipe.pointerCancel);
  window.addEventListener('blur', cancelSwipe);
  void loadData();
});
onActivated(() => {
  active = true;
});
onDeactivated(() => {
  active = false;
  swipe.cancel();
  resetTrack();
});
onBeforeUnmount(() => {
  active = false;
  swipe.cancel();
  resetTrack();
  window.removeEventListener('pointermove', swipe.pointerMove);
  window.removeEventListener('pointerup', swipe.pointerEnd);
  window.removeEventListener('pointercancel', swipe.pointerCancel);
  window.removeEventListener('blur', cancelSwipe);
});

defineExpose({
  categoryOptions: computed(() =>
    loaded.value &&
    !failed.value &&
    categoriesRevision.value === timeCategoryRevision.value
      ? slotCategories(categories.value)
      : undefined,
  ),
  date: displayedDate,
  unrecordedText,
  ignoreClick,
  loadData,
  loading,
  loaded,
  failed,
});
</script>

<template>
  <div
    ref="viewport"
    v-loading="{
      spinning: loading && !loaded,
      class: '!bg-transparent dark:!bg-transparent',
    }"
    class="time-day-swipe relative h-full w-full overflow-hidden"
    @pointerdown.capture="swipe.pointerStart"
    @click.capture="blockSwipeClick"
    @wheel.capture="handleWheel"
  >
    <button
      v-if="failed && !loaded"
      type="button"
      aria-label="时迹加载失败，重试"
      class="absolute inset-0 m-auto h-fit w-fit rounded p-2 text-xs text-primary"
      @click="loadData()"
    >
      加载失败，重试
    </button>
    <div
      v-else
      class="time-day-track relative h-full"
      :class="{ 'pointer-events-none': moving }"
      :style="trackStyle"
    >
      <div
        v-for="{ date, step } in pages"
        :key="date"
        class="absolute inset-y-0 w-full"
        :class="
          step === 0
            ? 'time-day-page-active left-0'
            : step < 0
              ? '-left-full'
              : 'left-full'
        "
        :inert="step !== 0 || snapStep !== 0"
        :aria-hidden="step !== 0 || snapStep !== 0"
        :data-date="date || undefined"
      >
        <TimeCardDay
          v-if="snapshots[date]"
          :animate="date === animateChartDate"
          :categories="categories"
          :date="date"
          :moving="moving"
          :records="snapshots[date]"
          @edit="handleEditRecord"
        />
        <div v-else class="time-day-placeholder" aria-hidden="true">
          <span></span><span></span><span></span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.time-day-swipe {
  cursor: grab;
  touch-action: pan-y pinch-zoom;
  user-select: none;
}

.time-day-swipe:active {
  cursor: grabbing;
}

.time-day-track {
  transition-property: transform;
  transition-timing-function: cubic-bezier(0.33, 1, 0.68, 1);
}

.time-day-placeholder {
  @apply flex h-full items-center justify-between gap-1 p-2 sm:py-4;

  span:first-child {
    @apply h-full w-2 shrink-0 rounded-full bg-secondary sm:ml-1 sm:w-2.5;
  }

  span:nth-child(2) {
    @apply mx-auto size-20 shrink-0 rounded-full border-[14px] border-secondary sm:size-28;
  }

  span:last-child {
    @apply h-[160px] w-[42%] shrink-0 sm:h-[180px];

    background: repeating-linear-gradient(
        to bottom,
        transparent 0 34%,
        hsl(var(--secondary)) 34% 66%,
        transparent 66% 100%
      )
      right / 65% 20% repeat-y;
  }
}
</style>
