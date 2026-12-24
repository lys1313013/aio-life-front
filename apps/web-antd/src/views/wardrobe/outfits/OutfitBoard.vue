<script setup lang="ts">
import type { Editor, Point } from './engine/editor';
import type { useGestures } from './engine/gestures';
import type { Look } from './engine/model';

import { computed, onBeforeUnmount, ref } from 'vue';

import { PlusOutlined, SkinOutlined } from '@ant-design/icons-vue';

import { active, pieceStyle } from './engine/model';
import OutfitImage from './OutfitImage.vue';

const props = defineProps<{
  editor?: Editor;
  gesture?: ReturnType<typeof useGestures>;
  look: Look;
}>();
const key = computed(() => active(props.look));
const board = ref<HTMLElement>();
const points = new Map<number, Point>();
function rect() {
  return board.value?.getBoundingClientRect();
}
function down(e: PointerEvent, id: string) {
  const box = rect();
  if (!props.gesture || !box || e.button !== 0 || points.size >= 2) return;
  e.preventDefault();
  e.stopPropagation();
  board.value?.setPointerCapture(e.pointerId);
  points.set(e.pointerId, { x: e.clientX, y: e.clientY });
  props.gesture.begin(id, [...points.values()], box);
}
function background(e: PointerEvent) {
  if (points.size > 0) down(e, '');
  else if (e.target === board.value && props.editor?.selected)
    props.editor.chooseGroup('全部');
}
function move(e: PointerEvent) {
  if (!points.has(e.pointerId)) return;
  points.set(e.pointerId, { x: e.clientX, y: e.clientY });
  props.gesture?.move([...points.values()]);
}
function release(e: PointerEvent) {
  if (!points.delete(e.pointerId)) return;
  props.gesture?.end({ x: e.clientX, y: e.clientY }, [...points.values()]);
}
function cancel(e?: PointerEvent) {
  if (e && !points.has(e.pointerId)) return;
  points.clear();
  props.gesture?.cancel();
}
function keyboard(e: KeyboardEvent, id: string) {
  const editor = props.editor;
  if (!editor) return;
  const arrows = {
    ArrowDown: 'down',
    ArrowUp: 'up',
    ArrowLeft: 'left',
    ArrowRight: 'right',
  } as const;
  if (['Backspace', 'Delete'].includes(e.key)) editor.remove(id);
  else if (e.key in arrows) {
    editor.select(id, true);
    editor.adjust(arrows[e.key as keyof typeof arrows]);
  } else if (e.key === 'Enter' || e.key === ' ') editor.select(id);
  else return;
  e.preventDefault();
}
onBeforeUnmount(() => cancel());
defineExpose({ rect, cancel });
</script>

<template>
  <div
    ref="board"
    class="outfit-board"
    :class="{ live: !!editor, over: gesture?.state.over === 'board' }"
    @pointerdown="background"
    @pointermove="move"
    @pointerup="release"
    @pointercancel="cancel"
    @lostpointercapture="cancel"
  >
    <SkinOutlined
      v-if="editor && look.pieces.length === 0 && editor.slots.length === 0"
      class="empty"
    />
    <button
      v-for="slot in editor?.slots"
      :key="slot.group"
      type="button"
      class="slot"
      :style="slot.style"
      :aria-label="`选择${slot.group}`"
      :aria-pressed="editor?.group === slot.group && !editor.selected"
      @click="editor?.chooseGroup(slot.group)"
    >
      <PlusOutlined />{{ slot.group }}
    </button>
    <div
      v-for="p in look.pieces"
      :key="p.item.id"
      class="piece"
      :class="{
        moving: gesture?.state.moving === p.item.id,
        away: gesture?.state.away && gesture.state.moving === p.item.id,
        over: gesture?.state.over === p.item.id,
      }"
      :style="pieceStyle(p[key])"
      :role="editor ? 'button' : undefined"
      :tabindex="editor ? 0 : undefined"
      :aria-label="editor ? p.item.name : undefined"
      :aria-pressed="editor ? editor.selected === p.item.id : undefined"
      @pointerdown="down($event, p.item.id)"
      @keydown="keyboard($event, p.item.id)"
    >
      <OutfitImage :item="p.item" :frame="p[key].frame" />
    </div>
  </div>
</template>

<style scoped>
.outfit-board {
  position: relative;
  width: 100%;
  aspect-ratio: 1;
  overflow: hidden;
  isolation: isolate;
  border-radius: 14px;
  background: color-mix(
    in srgb,
    hsl(var(--foreground)) 5%,
    hsl(var(--background))
  );
}
.live {
  touch-action: none;
  user-select: none;
}
.empty {
  position: absolute;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
  font-size: 56px;
  opacity: 0.14;
}
.piece,
.slot {
  position: absolute;
  border-radius: 9px;
}
.slot {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  font-size: 13px;
  color: hsl(var(--muted-foreground));
  border: 1px dashed hsl(var(--foreground) / 25%);
}
.slot[aria-pressed='true'],
.slot:hover {
  color: inherit;
  border-color: currentColor;
  background: hsl(var(--foreground) / 5%);
}
.live .piece {
  cursor: grab;
}
.live .piece:hover,
.piece[aria-pressed='true'],
.over {
  outline: 2px solid hsl(var(--foreground) / 70%);
  outline-offset: 2px;
}
.piece.moving {
  cursor: grabbing;
  z-index: 9999 !important;
}
.away {
  opacity: 0.22;
}
</style>
