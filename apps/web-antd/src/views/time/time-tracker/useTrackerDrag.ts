import type { Ref } from 'vue';

import type { MinuteRange } from './time-selection';
import type { TimeSlot, TimeTrackerConfig } from './types';
import type { useTrackerPeriods } from './useTrackerPeriods';

import { computed, onScopeDispose, ref, shallowRef } from 'vue';

import { message } from 'ant-design-vue';

import { recommendType, save } from '#/api/core/time-tracker';

import { freeTimeRanges } from './time-selection';
import {
  getSlotDuration,
  getSlotPosition,
  getTimeFromPosition,
  hasOverlap,
  isValidSlot,
  moveSlot,
  resizeSlot,
  snapToGrid,
} from './utils';

type Times = Pick<TimeSlot, 'endMinute' | 'startMinute'>;
type Drag =
  | { date: string; range: MinuteRange; startMinute: number; type: 'create' }
  | {
      direction: 'bottom' | 'top';
      original: Times;
      slot: TimeSlot;
      startY: number;
      type: 'move' | 'resize';
    };

function rangeBetween(start: number, end: number) {
  return { startMinute: Math.min(start, end), endMinute: Math.max(start, end) };
}

export function useTrackerDrag(options: {
  changed: () => void;
  config: Ref<TimeTrackerConfig>;
  currentDate: () => string;
  enabled: () => boolean;
  periods: ReturnType<typeof useTrackerPeriods>;
  track: Ref<HTMLElement | undefined>;
}) {
  const { track, config, periods } = options;
  const dragOperation = shallowRef<Drag | null>(null);
  const cursor = ref(0);
  const creatingDates = new Set<string>();
  let draggedId: string | undefined;
  let disposed = false;

  const dragPreview = computed(() => {
    const drag = dragOperation.value;
    if (!drag || drag.type !== 'create' || !track.value) return;
    const interval = rangeBetween(drag.startMinute, cursor.value);
    if (getSlotDuration(interval) < 5) return;
    const unit = track.value.offsetHeight / 1440;
    const category = config.value.categories.find(
      (item) => item.id === config.value.defaultCategoryId,
    );
    return {
      top: `${interval.startMinute * unit}px`,
      height: `${getSlotDuration(interval) * unit}px`,
      backgroundColor: category ? `${category.color}80` : undefined,
    };
  });

  function start(drag: Drag) {
    dragOperation.value = drag;
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', finish);
    window.addEventListener('blur', cancelDrag);
    window.addEventListener('keydown', cancelOnEscape);
  }

  function stop() {
    dragOperation.value = null;
    window.removeEventListener('mousemove', move);
    window.removeEventListener('mouseup', finish);
    window.removeEventListener('blur', cancelDrag);
    window.removeEventListener('keydown', cancelOnEscape);
  }

  function cancelOnEscape(event: KeyboardEvent) {
    if (event.key === 'Escape') cancelDrag();
  }

  function cancelDrag() {
    const drag = dragOperation.value;
    if (!drag) return;
    stop();
    if (drag.type !== 'create') {
      draggedId = drag.slot.id;
      periods.applySlotTimes(drag.slot.id, drag.original);
    }
  }

  onScopeDispose(() => {
    disposed = true;
    cancelDrag();
  });

  function canStart(event: MouseEvent) {
    return (
      event.button === 0 &&
      !dragOperation.value &&
      options.enabled() &&
      periods.hasCurrent.value &&
      !periods.loading.value
    );
  }

  function handleTrackPointerDown(event: MouseEvent) {
    const el = track.value;
    const date = options.currentDate();
    if (!el || !canStart(event) || creatingDates.has(date)) return;
    const y = event.clientY - el.getBoundingClientRect().top;
    const startMinute = Math.max(
      0,
      Math.min(1439, snapToGrid(getTimeFromPosition(y, el.offsetHeight))),
    );
    // 每次按下仅计算一次可拖动空档，避免每次移动都过滤、排序。
    const range = freeTimeRanges({ date }, periods.timeSlots.value).find(
      (gap) => gap.min <= startMinute && startMinute <= gap.max,
    );
    if (!range) return;
    cursor.value = startMinute;
    start({ type: 'create', date, range, startMinute });
  }

  function handleSlotPointerDown(event: MouseEvent, slot: TimeSlot) {
    event.stopPropagation();
    draggedId = undefined;
    const el = track.value;
    if (!el || !canStart(event) || periods.savingSlotTimes.has(slot.id)) return;
    const startY = event.clientY - el.getBoundingClientRect().top;
    const { top, height } = getSlotPosition(slot, el.offsetHeight);
    const edge = 8;
    const atTop = startY - top <= edge;
    const atBottom = startY - top >= height - edge;
    start({
      type: atTop || atBottom ? 'resize' : 'move',
      direction: atTop ? 'top' : 'bottom',
      slot,
      startY,
      original: { startMinute: slot.startMinute, endMinute: slot.endMinute },
    });
  }

  function canEditSlot(id: string, event?: MouseEvent) {
    // 拖动或按 Esc 取消后，浏览器松键时还可能派发 click。下次按下时重新判断。
    if (event?.detail && draggedId === id) return false;
    return !dragOperation.value && !periods.savingSlotTimes.has(id);
  }

  function move(event: MouseEvent) {
    const drag = dragOperation.value;
    const el = track.value;
    if (!el || !drag) return;
    const y = event.clientY - el.getBoundingClientRect().top;
    if (drag.type === 'create') {
      const minute = snapToGrid(getTimeFromPosition(y, el.offsetHeight));
      cursor.value = Math.max(drag.range.min, Math.min(drag.range.max, minute));
      return;
    }
    const { slot, original, direction } = drag;
    const delta = getTimeFromPosition(y - drag.startY, el.offsetHeight);
    const next =
      drag.type === 'move'
        ? moveSlot(periods.timeSlots.value, slot, original.startMinute + delta)
        : resizeSlot(
            periods.timeSlots.value,
            slot,
            direction,
            (direction === 'top' ? original.startMinute : original.endMinute) +
              delta,
            config.value.minSlotDuration,
          );
    slot.startMinute = next.startMinute;
    slot.endMinute = next.endMinute;
    if (
      next.startMinute !== original.startMinute ||
      next.endMinute !== original.endMinute
    )
      draggedId = slot.id;
  }

  function finish() {
    const drag = dragOperation.value;
    if (!drag) return;
    // 先释放手势，再等网络返回。旧请求结束时不能清掉下一次拖动。
    stop();
    if (drag.type === 'create') {
      void createSlot(drag.date, rangeBetween(drag.startMinute, cursor.value));
      return;
    }
    const { slot, original } = drag;
    if (
      slot.startMinute === original.startMinute &&
      slot.endMinute === original.endMinute
    )
      return;
    void periods.saveSlotTimes(slot, original).then((saved) => {
      if (saved && !disposed) options.changed();
    });
  }

  async function createSlot(date: string, times: Times) {
    if (
      !isValidSlot(times) ||
      getSlotDuration(times) < config.value.minSlotDuration ||
      creatingDates.has(date)
    )
      return;
    const originalRows = periods.timeSlots.value;
    const fallback = config.value.defaultCategoryId;
    creatingDates.add(date);
    const hide = message.loading('保存中', 0);
    try {
      const time = Math.floor((times.startMinute + times.endMinute) / 2);
      const recommended = await recommendType({ date, time }).catch(() => null);
      if (disposed) return;
      const record = {
        ...times,
        date,
        categoryId: recommended || fallback,
        title: '',
      };
      const candidate = { ...record, id: '' };
      if (
        hasOverlap(originalRows, candidate) ||
        hasOverlap(periods.timeSlots.value, candidate)
      ) {
        message.warning('时间段重叠，无法创建');
        return;
      }
      const id = await save(record);
      if (disposed) return;
      periods.addSlot({ ...record, id });
      options.changed();
    } catch {
      // 请求层已提示，失败时不插入临时记录。
    } finally {
      creatingDates.delete(date);
      hide();
    }
  }
  return {
    canEditSlot,
    cancelDrag,
    dragOperation,
    dragPreview,
    handleSlotPointerDown,
    handleTrackPointerDown,
  };
}
