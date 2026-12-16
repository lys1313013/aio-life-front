<script setup lang="ts">
import type { MinuteRange } from '../time-selection';

import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';

import { ClockCircleOutlined } from '@ant-design/icons-vue';
import { Form, Popover, theme } from 'ant-design-vue';
import dayjs from 'dayjs';

import {
  clampTimeSelection,
  nearestTime,
  parseTimeInput,
} from '../time-selection';
import { minutesToTime } from '../utils';

defineOptions({ inheritAttrs: false });
const props = withDefaults(
  defineProps<{
    disabled?: boolean;
    label: string;
    max?: number;
    min?: number;
    ranges?: MinuteRange[];
    showNow?: boolean;
    value: string;
  }>(),
  { min: 0, max: 1439, ranges: undefined },
);
const emit = defineEmits<{
  'update:value': [value: string];
}>();
const open = ref(false);
const formItem = Form.useInjectFormItemContext();
const { token } = theme.useToken();
const inputLabel = computed(() => `${props.label}时间`);
const minuteValue = computed(() => parseTimeInput(props.value));
const selected = ref(0);
const trigger = ref<HTMLButtonElement>();
const hourColumn = ref<HTMLElement>();
const minuteColumn = ref<HTMLElement>();
const hours = Array.from({ length: 24 }, (_, i) => i);
// 绝对分钟连续排列：09:59 的下一行就是 10:00，不把跨小时误判成跳选。
const minutes = Array.from({ length: 1440 }, (_, i) => i);
const rowHeight = 32;
const available = computed(
  () =>
    !props.disabled &&
    (props.ranges ? props.ranges.length > 0 : props.min <= props.max),
);
const enabledMinutes = computed(() => {
  if (!props.ranges) return null;
  const enabled = Array.from({ length: 1440 }).fill(false);
  for (const range of props.ranges)
    enabled.fill(true, range.min, range.max + 1);
  return enabled;
});
const nowMinute = ref(0);
let resizeObserver: ResizeObserver | undefined;
let scrollTimer: ReturnType<typeof setTimeout> | undefined;
let clockTimer: ReturnType<typeof setInterval> | undefined;

function isDisabled(value: number) {
  if (enabledMinutes.value) return !enabledMinutes.value[value];
  return value < props.min || value > props.max;
}
function hourDisabled(hour: number) {
  if (props.ranges) return nearestTime(hour * 60, props.ranges, true) < 0;
  return (
    !available.value || hour * 60 > props.max || hour * 60 + 59 < props.min
  );
}
function updateClock() {
  const now = dayjs();
  nowMinute.value = now.hour() * 60 + now.minute();
}
function alignColumns() {
  if (hourColumn.value)
    hourColumn.value.scrollTop = Math.floor(selected.value / 60) * rowHeight;
  if (minuteColumn.value)
    minuteColumn.value.scrollTop = selected.value * rowHeight;
}
function updateSelection(value: number, withinHour = false) {
  const next = props.ranges
    ? nearestTime(value, props.ranges, withinHour)
    : clampTimeSelection(value, props.min, props.max);
  if (next >= 0) selected.value = next;
}
function closeWheel() {
  open.value = false;
  trigger.value?.focus({ preventScroll: true });
}
function onTriggerEscape(event: KeyboardEvent) {
  if (open.value) {
    event.stopPropagation();
    closeWheel();
  }
}
function confirmSelection() {
  if (isDisabled(selected.value)) return;
  emit('update:value', minutesToTime(selected.value));
  closeWheel();
}
function select(value: number, withinHour = false) {
  clearTimeout(scrollTimer);
  if (!available.value) return;
  updateSelection(value, withinHour);
  alignColumns();
}
function selectHour(hour: number) {
  if (!hourDisabled(hour)) select(hour * 60 + (selected.value % 60), true);
}
function onScroll(field: 'hour' | 'minute', event: Event) {
  if (!open.value || !available.value) return;
  const column = event.target as HTMLElement;
  const expected =
    (field === 'hour' ? Math.floor(selected.value / 60) : selected.value) *
    rowHeight;
  // 另一列的联动定位不参与当前列的吸附计时。
  if (Math.abs(column.scrollTop - expected) < 1) return;
  clearTimeout(scrollTimer);
  const index = Math.round(column.scrollTop / rowHeight);
  updateSelection(
    field === 'hour' ? index * 60 + (selected.value % 60) : index,
    field === 'hour',
  );
  if (field === 'minute' && hourColumn.value) {
    hourColumn.value.scrollTop = Math.floor(selected.value / 60) * rowHeight;
  } else if (field === 'hour' && minuteColumn.value) {
    minuteColumn.value.scrollTop = selected.value * rowHeight;
  }
  scrollTimer = setTimeout(() => {
    if (open.value) alignColumns();
  }, 100);
}
function onKey(field: 'hour' | 'minute', event: KeyboardEvent) {
  if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
  event.preventDefault();
  const step = event.key === 'ArrowUp' ? -1 : 1;
  if (field === 'hour') {
    for (
      let h = Math.floor(selected.value / 60) + step;
      h >= 0 && h < 24;
      h += step
    ) {
      if (!hourDisabled(h)) return selectHour(h);
    }
  } else {
    for (let m = selected.value + step; m >= 0 && m < 1440; m += step) {
      if (!isDisabled(m)) return select(m);
    }
  }
}
function selectAndClose(value: number) {
  if (isDisabled(value)) return;
  select(value);
  confirmSelection();
}
function finishInput() {
  const minute = minuteValue.value;
  if (minute !== null) {
    const formatted = minutesToTime(minute);
    if (formatted !== props.value) emit('update:value', formatted);
  }
  formItem.onFieldBlur();
}
function useNow() {
  updateClock();
  selectAndClose(nowMinute.value);
}
watch(minuteValue, (minute) => {
  if (open.value) select(minute ?? props.min);
});
watch(
  () => minuteValue.value !== null && !isDisabled(minuteValue.value),
  (valid) => {
    if (valid) formItem.clearValidate();
  },
);
watch(open, async (visible) => {
  clearTimeout(scrollTimer);
  clearInterval(clockTimer);
  if (!visible) return;
  updateClock();
  clockTimer = setInterval(updateClock, 1000);
  updateSelection(minuteValue.value ?? props.min);
  await nextTick();
  alignColumns();
  hourColumn.value?.focus({ preventScroll: true });
});
// Popover 内容延迟挂载时也要对齐滚轮。
watch(
  [hourColumn, minuteColumn],
  () => {
    resizeObserver?.disconnect();
    resizeObserver = new ResizeObserver(() => {
      if (open.value) alignColumns();
    });
    for (const column of [hourColumn.value, minuteColumn.value]) {
      if (column) resizeObserver.observe(column);
    }
    alignColumns();
    if (open.value) hourColumn.value?.focus({ preventScroll: true });
  },
  { flush: 'post' },
);
watch(
  () => [props.min, props.max, props.disabled, props.ranges],
  () => {
    if (!available.value) open.value = false;
    else if (open.value) select(selected.value);
  },
);
onBeforeUnmount(() => {
  resizeObserver?.disconnect();
  clearTimeout(scrollTimer);
  clearInterval(clockTimer);
});
</script>

<template>
  <div class="time-wheel-field">
    <Popover
      v-model:open="open"
      trigger="click"
      placement="bottom"
      :arrow="false"
    >
      <template #content>
        <div
          class="time-wheel-panel"
          :style="{ '--time-wheel-row-height': `${rowHeight}px` }"
          role="dialog"
          :aria-label="`选择${inputLabel}`"
          data-enter-submit="ignore"
          @keydown.esc.stop.prevent="closeWheel"
        >
          <div class="time-wheel-columns">
            <div
              ref="hourColumn"
              class="time-wheel-column"
              role="listbox"
              aria-label="小时"
              tabindex="0"
              @scroll="onScroll('hour', $event)"
              @keydown="onKey('hour', $event)"
              @keydown.enter.stop.prevent="confirmSelection"
            >
              <button
                v-for="hour in hours"
                :key="hour"
                type="button"
                role="option"
                tabindex="-1"
                :aria-selected="Math.floor(selected / 60) === hour"
                :disabled="hourDisabled(hour)"
                @click="selectHour(hour)"
              >
                {{ String(hour).padStart(2, '0') }}
              </button>
            </div>
            <div
              ref="minuteColumn"
              class="time-wheel-column"
              role="listbox"
              aria-label="分钟"
              tabindex="0"
              @scroll="onScroll('minute', $event)"
              @keydown="onKey('minute', $event)"
              @keydown.enter.stop.prevent="confirmSelection"
            >
              <button
                v-for="minute in minutes"
                :key="minute"
                type="button"
                role="option"
                tabindex="-1"
                :aria-label="`${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`"
                :aria-selected="selected === minute"
                :disabled="isDisabled(minute)"
                @click="select(minute)"
              >
                {{ String(minute % 60).padStart(2, '0') }}
              </button>
            </div>
          </div>
          <div class="time-wheel-toolbar">
            <button type="button" @click="closeWheel">取消</button>
            <button
              v-if="showNow"
              type="button"
              :aria-label="`${inputLabel}设为此刻`"
              :disabled="isDisabled(nowMinute)"
              @click="useNow"
            >
              此刻
            </button>
            <button
              type="button"
              :disabled="isDisabled(selected)"
              @click="confirmSelection"
            >
              确认
            </button>
          </div>
        </div>
      </template>
      <button
        ref="trigger"
        type="button"
        class="time-wheel-trigger"
        :aria-label="`选择${inputLabel}`"
        :disabled="!available"
        aria-haspopup="dialog"
        :aria-expanded="open"
        @keydown.esc="onTriggerEscape"
      >
        {{ label }}
        <ClockCircleOutlined aria-hidden="true" />
      </button>
    </Popover>
    <input
      v-bind="$attrs"
      :id="formItem.id.value"
      :value="value"
      :aria-label="inputLabel"
      :disabled="disabled"
      :aria-invalid="minuteValue === null || isDisabled(minuteValue)"
      class="time-wheel-input"
      inputmode="numeric"
      autocomplete="off"
      placeholder="HH:mm"
      @focus="($event.target as HTMLInputElement).select()"
      @input="emit('update:value', ($event.target as HTMLInputElement).value)"
      @blur="finishInput"
    />
  </div>
</template>

<style scoped>
.time-wheel-field {
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: 0;
}

.time-wheel-trigger {
  display: inline-flex;
  min-width: 44px;
  min-height: 24px;
  align-items: center;
  justify-content: center;
  gap: 6px;
  color: v-bind('token.colorTextSecondary');
  font-size: 13px;
}

.time-wheel-input {
  width: 100%;
  max-width: 8ch;
  padding: 0 4px;
  color: v-bind('token.colorText');
  font-size: clamp(24px, 6vw, 28px);
  font-weight: 300;
  font-variant-numeric: tabular-nums;
  line-height: 40px;
  text-align: center;
  background: transparent;
  border: 0;
  border-radius: 8px;
}

.time-wheel-input:focus,
.time-wheel-trigger:focus-visible {
  outline: 2px solid hsl(var(--primary));
  outline-offset: 1px;
}

.time-wheel-panel {
  width: 224px;
  color: hsl(var(--foreground));
}

.time-wheel-toolbar {
  display: flex;
  justify-content: space-between;
}

.time-wheel-toolbar button {
  min-width: 44px;
  height: 44px;
  color: hsl(var(--primary));
}

.time-wheel-toolbar button:first-child {
  color: hsl(var(--muted-foreground));
}

.time-wheel-columns {
  position: relative;
  display: flex;
}

.time-wheel-columns::before {
  position: absolute;
  top: calc(3 * var(--time-wheel-row-height));
  right: 0;
  left: 0;
  height: var(--time-wheel-row-height);
  pointer-events: none;
  content: '';
  background: hsl(var(--muted));
  border-radius: 6px;
}

.time-wheel-column {
  z-index: 1;
  width: 50%;
  height: calc(var(--time-wheel-row-height) * 7);
  padding-block: calc(var(--time-wheel-row-height) * 3);
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: none;
}

.time-wheel-column::-webkit-scrollbar {
  display: none;
}

.time-wheel-column button {
  display: block;
  width: 100%;
  height: var(--time-wheel-row-height);
  font-size: 16px;
  font-variant-numeric: tabular-nums;
}

.time-wheel-column button[aria-selected='true'] {
  color: hsl(var(--primary));
  font-weight: 600;
}

.time-wheel-panel button:disabled {
  cursor: not-allowed;
  opacity: 0.3;
}

.time-wheel-column:focus-visible {
  outline: 2px solid hsl(var(--primary));
  outline-offset: -2px;
}
</style>
