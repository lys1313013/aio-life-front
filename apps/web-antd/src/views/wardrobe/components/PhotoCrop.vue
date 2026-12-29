<script setup lang="ts">
import { computed, ref } from 'vue';

import { useObjectUrl } from '@vueuse/core';
import { Button, Spin } from 'ant-design-vue';

import { AppModal } from '#/components/app-modal';

const props = defineProps<{ source: File | string }>();
const emit = defineEmits<{ close: []; confirm: [file: File] }>();
const local = useObjectUrl(() =>
  typeof props.source === 'string' ? undefined : props.source,
);
const url = computed(() =>
  typeof props.source === 'string' ? props.source : local.value,
);
const image = ref<HTMLImageElement>();
const frame = ref<HTMLElement>();
const failed = ref(false);
const busy = ref(false);
const error = ref('');
const ratio = ref(0);
const zoom = ref(100);
const x = ref(0);
const y = ref(0);
const aspect = 3 / 4;

// 位置和尺寸均相对于裁剪框，窗口变化不改变取景，导出直接复用预览坐标。
const width = computed(
  () => (Math.max(1, ratio.value / aspect) * zoom.value) / 100,
);
const height = computed(
  () => (Math.max(1, aspect / (ratio.value || aspect)) * zoom.value) / 100,
);
const left = computed(() => (1 - width.value) / 2 + x.value);
const top = computed(() => (1 - height.value) / 2 + y.value);
const ready = computed(() => ratio.value > 0 && !busy.value);

function loaded() {
  const img = image.value;
  if (img?.naturalWidth && img.naturalHeight)
    ratio.value = img.naturalWidth / img.naturalHeight;
  else failed.value = true;
}

function reset() {
  zoom.value = 100;
  x.value = y.value = 0;
}

function clamp(offset: number, size: number) {
  const limit = (size - 1) / 2;
  return Math.min(limit, Math.max(-limit, offset));
}

function adjust(value: number, dx = 0, dy = 0, focusX = 0, focusY = 0) {
  if (!ready.value) return;
  const next = Math.min(400, Math.max(100, value));
  const scale = next / zoom.value;
  zoom.value = next;
  x.value = clamp((x.value - focusX) * scale + focusX + dx, width.value);
  y.value = clamp((y.value - focusY) * scale + focusY + dy, height.value);
}

const pointers = new Map<number, PointerEvent>();
function start(event: PointerEvent) {
  if (!ready.value || event.button !== 0 || pointers.size >= 2) return;
  frame.value?.setPointerCapture(event.pointerId);
  pointers.set(event.pointerId, event);
}
function position() {
  const [first, second] = [...pointers.values()];
  const a = first!;
  const b = second ?? a;
  return {
    x: (a.clientX + b.clientX) / 2,
    y: (a.clientY + b.clientY) / 2,
    distance: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
  };
}
function move(event: PointerEvent) {
  if (!pointers.has(event.pointerId) || !frame.value) return;
  const prev = position();
  pointers.set(event.pointerId, event);
  const next = position();
  const rect = frame.value.getBoundingClientRect();
  adjust(
    prev.distance ? (zoom.value * next.distance) / prev.distance : zoom.value,
    (next.x - prev.x) / rect.width,
    (next.y - prev.y) / rect.height,
    (prev.x - rect.left) / rect.width - 0.5,
    (prev.y - rect.top) / rect.height - 0.5,
  );
}
function wheel(event: WheelEvent) {
  if (!frame.value) return;
  const rect = frame.value.getBoundingClientRect();
  adjust(
    zoom.value - Math.sign(event.deltaY) * 10,
    0,
    0,
    (event.clientX - rect.left) / rect.width - 0.5,
    (event.clientY - rect.top) / rect.height - 0.5,
  );
}

async function confirm() {
  if (!ready.value || !image.value) return;
  busy.value = true;
  error.value = '';
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = canvas.width / aspect;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');
    // JPEG 没有透明通道，透明区域与移动端一致使用白底。
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(
      image.value,
      left.value * canvas.width,
      top.value * canvas.height,
      width.value * canvas.width,
      height.value * canvas.height,
    );
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', 0.92),
    );
    if (!blob) throw new Error('JPEG unavailable');
    if (image.value)
      emit('confirm', new File([blob], 'wardrobe.jpg', { type: blob.type }));
  } catch {
    error.value = '照片裁剪失败，请重试';
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <AppModal
    open
    title="裁剪衣物照片"
    :width="424"
    ok-text="确认裁剪"
    :confirm-loading="busy"
    :ok-button-props="{ disabled: !ready }"
    @cancel="emit('close')"
    @ok="confirm"
  >
    <div class="mb-3 flex items-center justify-between">
      <span class="text-sm text-muted-foreground">拖动调整位置</span>
      <div>
        <Button
          v-if="typeof source !== 'string'"
          type="link"
          :disabled="!ready"
          @click="emit('confirm', source)"
        >
          用原图
        </Button>
        <Button type="text" :disabled="!ready" @click="reset">重置</Button>
      </div>
    </div>
    <div
      ref="frame"
      class="crop-frame bg-muted"
      :class="{ ready }"
      role="group"
      aria-label="取景框，使用方向键调整位置"
      tabindex="0"
      @pointerdown="start"
      @pointermove="move"
      @lostpointercapture="pointers.delete($event.pointerId)"
      @pointerup="pointers.delete($event.pointerId)"
      @pointercancel="pointers.delete($event.pointerId)"
      @wheel.prevent="wheel"
      @keydown.left.prevent="adjust(zoom, -0.02)"
      @keydown.right.prevent="adjust(zoom, 0.02)"
      @keydown.up.prevent="adjust(zoom, 0, -0.02)"
      @keydown.down.prevent="adjust(zoom, 0, 0.02)"
    >
      <Button v-if="failed" @click="failed = false">重新加载照片</Button>
      <template v-else>
        <Spin v-if="!ratio" />
        <img
          v-if="url"
          ref="image"
          :src="url"
          alt="裁剪预览"
          draggable="false"
          :style="{
            width: `${width * 100}%`,
            height: `${height * 100}%`,
            left: `${left * 100}%`,
            top: `${top * 100}%`,
            opacity: ratio ? 1 : 0,
          }"
          @load="loaded"
          @error="failed = true"
        />
      </template>
    </div>
    <div class="mt-4 flex items-center gap-3">
      <input
        class="min-w-0 flex-1 accent-primary"
        type="range"
        data-enter-submit="ignore"
        min="100"
        max="400"
        aria-label="照片缩放"
        :value="zoom"
        :disabled="!ready"
        @input="adjust(($event.target as HTMLInputElement).valueAsNumber)"
      />
      <span class="w-12 text-right tabular-nums">{{ Math.round(zoom) }}%</span>
    </div>
    <div v-if="error" class="text-destructive" role="alert">{{ error }}</div>
  </AppModal>
</template>

<style scoped>
.crop-frame {
  position: relative;
  display: grid;
  width: min(100%, max(160px, 42dvh));
  aspect-ratio: 3 / 4;
  margin: auto;
  overflow: hidden;
  user-select: none;
  place-items: center;
}

.crop-frame img {
  position: absolute;
  max-width: none;
  pointer-events: none;
  background: #fff;
}

.ready {
  cursor: grab;
  touch-action: none;
}

.ready:active {
  cursor: grabbing;
}

.ready::before,
.ready::after {
  position: absolute;
  z-index: 1;
  inset: 0 33.333%;
  border-inline: 1px solid rgb(255 255 255 / 60%);
  content: '';
  pointer-events: none;
}

.ready::after {
  inset: 33.333% 0;
  border-block: 1px solid rgb(255 255 255 / 60%);
  border-inline: none;
}
</style>
