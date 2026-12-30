import type { Dayjs } from 'dayjs';

import { computed, ref } from 'vue';

import dayjs from 'dayjs';
import isoWeek from 'dayjs/plugin/isoWeek';

dayjs.extend(isoWeek);
export type TrackerMode = 'day' | 'month' | 'week';
const weekdays = ['一', '二', '三', '四', '五', '六', '日'];

export function periodRange(date: Dayjs, mode: TrackerMode) {
  const unit = mode === 'week' ? 'isoWeek' : mode;
  return {
    startDate: date.startOf(unit).format('YYYY-MM-DD'),
    endDate: date.endOf(unit).format('YYYY-MM-DD'),
  };
}

export function calendarDay(date: Dayjs) {
  return {
    date: date.format('YYYY-MM-DD'),
    weekday: weekdays[date.isoWeekday() - 1] ?? '',
  };
}

function daysFrom(first: Dayjs, count: number) {
  return Array.from({ length: count }, (_, index) =>
    calendarDay(first.add(index, 'day')),
  );
}

// 日期头、选中列和新增入口使用同一天，避免跨短月时沿用不存在的列序号。
export function useTrackerCalendar(initial = dayjs()) {
  const selectedDate = ref(initial);
  const statMode = ref<TrackerMode>('day');
  const currentDayInfo = computed(() => calendarDay(selectedDate.value));
  const weekDays = computed(() =>
    daysFrom(selectedDate.value.startOf('isoWeek'), 7),
  );
  const monthDays = computed(() =>
    daysFrom(
      selectedDate.value.startOf('month'),
      selectedDate.value.daysInMonth(),
    ),
  );

  function shiftPeriod(amount: -1 | 1) {
    selectedDate.value = selectedDate.value.add(amount, statMode.value);
  }

  function selectDay(date: string) {
    selectedDate.value = dayjs(date);
  }
  return {
    currentDayInfo,
    weekDays,
    monthDays,
    selectedDate,
    statMode,
    shiftPeriod,
    selectDay,
  };
}
