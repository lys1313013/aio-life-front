import type { Dayjs } from 'dayjs';

import type { TimeSlot } from './types';
import type { TrackerMode } from './useTrackerCalendar';

import { computed, reactive, ref } from 'vue';

import { query, queryByDateRange, update } from '#/api/core/time-tracker';
import { useMediaTimeChanges } from '#/composables/useMediaTimeChanges';

import { periodRange } from './useTrackerCalendar';

type SlotTimes = Pick<TimeSlot, 'endMinute' | 'startMinute'>;
type Range = ReturnType<typeof periodRange>;

function periodState() {
  return {
    rows: ref<TimeSlot[]>([]),
    failed: ref(false),
    ready: ref(false),
    range: null as null | Range,
    additions: new Map<string, TimeSlot>(),
    edits: new Map<string, SlotTimes>(),
  };
}

function addIfMissing(rows: TimeSlot[], record: TimeSlot) {
  if (!rows.some((row) => row.id === record.id)) rows.push(record);
}

export function useTrackerPeriods() {
  const mediaTime = useMediaTimeChanges();
  const current = periodState();
  const previous = periodState();
  const loading = ref(false);
  const savingSlotTimes = reactive(new Map<string, SlotTimes>());
  let generation = 0;

  // 只记录当前这一轮读请求发出后完成的写入。切换周期不保留历史副本。
  function invalidatePeriods() {
    generation++;
    loading.value = false;
    for (const state of [current, previous]) {
      state.additions.clear();
      state.edits.clear();
    }
  }

  function addSlot(record: TimeSlot) {
    for (const state of [current, previous]) {
      const range = state.range;
      if (
        !range ||
        record.date < range.startDate ||
        record.date > range.endDate
      )
        continue;
      if (loading.value) state.additions.set(record.id, record);
      if (state.ready.value) addIfMissing(state.rows.value, record);
    }
  }

  function applySlotTimes(id: string, { startMinute, endMinute }: SlotTimes) {
    const times = { startMinute, endMinute };
    for (const state of [current, previous]) {
      const row = state.rows.value.find((item) => item.id === id);
      if (row) Object.assign(row, times);
      if (loading.value) state.edits.set(id, times);
    }
  }

  async function saveSlotTimes(slot: TimeSlot, original: SlotTimes) {
    const { id, startMinute, endMinute } = slot;
    if (savingSlotTimes.has(id)) return false;
    const times = { startMinute, endMinute };
    savingSlotTimes.set(id, times);
    try {
      await update({
        id,
        ...(startMinute !== original.startMinute && { startMinute }),
        ...(endMinute !== original.endMinute && { endMinute }),
      });
      if (endMinute !== original.endMinute) mediaTime.notify(slot.relateType);
      applySlotTimes(id, times);
      return true;
    } catch {
      applySlotTimes(id, original);
      return false;
    } finally {
      savingSlotTimes.delete(id);
    }
  }

  async function readPeriods(
    date: Dayjs,
    mode: TrackerMode,
    categories: Promise<void> | undefined,
    retry: boolean,
    afterRead: () => void,
  ) {
    if (retry && loading.value) return;
    invalidatePeriods();
    const request = generation;
    loading.value = true;
    async function read(state: ReturnType<typeof periodState>, range: Range) {
      if (
        state.range?.startDate !== range.startDate ||
        state.range.endDate !== range.endDate
      ) {
        state.rows.value = [];
        state.ready.value = false;
        state.range = range;
      } else if (retry && !state.failed.value && state.ready.value) return;
      state.failed.value = false;
      try {
        const fetch =
          mode === 'day'
            ? query({ condition: { date: range.startDate } })
            : queryByDateRange({ condition: range });
        const [rows] = await Promise.all([fetch, categories]);
        if (generation !== request) return;
        const next: TimeSlot[] = [...rows];
        for (const record of state.additions.values())
          addIfMissing(next, record);
        state.rows.value = next.map((row) => {
          const times = savingSlotTimes.get(row.id) ?? state.edits.get(row.id);
          return times ? { ...row, ...times } : row;
        });
        state.ready.value = true;
      } catch {
        if (generation === request) state.failed.value = true;
      }
    }
    await Promise.all([
      read(current, periodRange(date, mode)),
      read(previous, periodRange(date.subtract(1, mode), mode)),
    ]);
    if (generation === request) {
      invalidatePeriods();
      afterRead();
    }
  }
  return {
    timeSlots: current.rows,
    previousPeriodTimeSlots: previous.rows,
    addSlot,
    applySlotTimes,
    saveSlotTimes,
    savingSlotTimes,
    currentFailed: current.failed,
    previousFailed: previous.failed,
    hasCurrent: current.ready,
    loading,
    invalidatePeriods,
    readPeriods,
    hasComparison: computed(
      () =>
        current.ready.value &&
        previous.ready.value &&
        !previous.failed.value &&
        !current.failed.value &&
        !loading.value,
    ),
  };
}
