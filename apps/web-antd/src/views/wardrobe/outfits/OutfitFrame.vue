<script setup lang="ts">
import type { Editor } from './engine/editor';
import type { Frame } from './engine/model';

import { ref } from 'vue';

import { AppModal } from '#/components/app-modal';

import { crop } from './engine/layout';
import OutfitImage from './OutfitImage.vue';

const props = defineProps<{ editor: Editor }>();
const emit = defineEmits<{ close: [] }>();
const p = props.editor.pickedLayout!;
const frame = ref<Frame>({ ...(p.frame || crop(1)) });
let pan:
  | undefined
  | { h: number; id: number; start: Frame; w: number; x: number; y: number };
function start(e: PointerEvent) {
  if (pan) return;
  const target = e.currentTarget as HTMLElement;
  target.setPointerCapture(e.pointerId);
  pan = {
    x: e.clientX,
    y: e.clientY,
    w: target.clientWidth,
    h: target.clientHeight,
    start: frame.value,
    id: e.pointerId,
  };
}
function move(e: PointerEvent) {
  if (pan?.id !== e.pointerId) return;
  frame.value = crop(
    pan.start.zoom,
    pan.start.x + (e.clientX - pan.x) / pan.w,
    pan.start.y + (e.clientY - pan.y) / pan.h,
  );
}
function zoom(e: Event) {
  frame.value = crop(
    (e.target as HTMLInputElement).valueAsNumber,
    frame.value.x,
    frame.value.y,
  );
}
function confirm() {
  props.editor.setFrame(frame.value);
  emit('close');
}
</script>
<template>
  <AppModal
    open
    title="取景"
    :width="400"
    ok-text="确定"
    @ok="confirm"
    @cancel="emit('close')"
  >
    <div
      class="crop-area"
      :style="{
        aspectRatio: p.w / p.h,
        width: `${Math.min(290, (290 * p.w) / p.h)}px`,
      }"
      @pointerdown="start"
      @pointermove="move"
      @lostpointercapture="pan = undefined"
    >
      <OutfitImage
        v-if="editor.picked"
        :frame="frame"
        :item="editor.picked.item"
      />
    </div>
    <div class="mt-5 flex gap-4">
      <input
        aria-label="取景缩放"
        class="flex-1"
        type="range"
        :value="frame.zoom"
        min="1"
        max="4"
        step="0.01"
        @input="zoom"
      />
      <button type="button" @click="frame = crop(1)">重置</button>
    </div>
  </AppModal>
</template>
<style scoped>
.crop-area {
  max-width: 100%;
  margin: auto;
  cursor: move;
  touch-action: none;
  background: hsl(var(--muted));
  border-radius: 12px;
}
input {
  accent-color: hsl(var(--foreground));
}
</style>
