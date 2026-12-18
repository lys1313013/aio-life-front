<script setup lang="ts">
import { nextTick, ref, shallowRef } from 'vue';

import { Expand, Shrink, X } from '@vben/icons';

import { useSwipe } from '@vueuse/core';

export interface Screenshot {
  name: string;
  caption?: string;
  detail?: string;
  src: string;
}

const dialog = ref<HTMLDialogElement>();
const viewport = ref<HTMLElement>();
const image = ref<HTMLImageElement>();
const screen = ref<Screenshot>();
const gallery = shallowRef<Screenshot[]>([]);
const zoomed = ref(false);

let dragStart: undefined | { left: number; top: number; x: number; y: number };
let dragged = false;

function startDrag(event: PointerEvent) {
  dragged = false;
  const area = viewport.value;
  if (
    !area ||
    !zoomed.value ||
    event.pointerType !== 'mouse' ||
    event.button !== 0
  )
    return;

  dragStart = {
    left: area.scrollLeft,
    top: area.scrollTop,
    x: event.clientX,
    y: event.clientY,
  };
  image.value?.parentElement?.setPointerCapture(event.pointerId);
}

function drag(event: PointerEvent) {
  const area = viewport.value;
  if (!dragStart || !area) return;
  const dx = dragStart.x - event.clientX;
  const dy = dragStart.y - event.clientY;
  if (!dragged && Math.hypot(dx, dy) < 4) return;

  dragged = true;
  area.scrollLeft = dragStart.left + dx;
  area.scrollTop = dragStart.top + dy;
}

function select(value: Screenshot) {
  screen.value = value;
  zoomed.value = false;
}

function switchBy(step: number) {
  const items = gallery.value;
  if (zoomed.value || items.length <= 1) return;
  const current = items.findIndex((item) => item.src === screen.value?.src);
  const next = items[(current + step + items.length) % items.length];
  if (next) select(next);
}

useSwipe(viewport, {
  onSwipeEnd(_, direction) {
    if (direction === 'left') switchBy(1);
    if (direction === 'right') switchBy(-1);
  },
});

function open(value: Screenshot | Screenshot[]) {
  gallery.value = Array.isArray(value) ? value : [value];
  const first = gallery.value[0];
  if (!first) return;
  select(first);
  dialog.value?.showModal();
}

async function zoom(event?: MouseEvent) {
  if (event?.detail && dragged) return;
  const area = viewport.value;
  const bounds = image.value?.getBoundingClientRect();
  if (!area || !bounds) return;

  const x = event?.detail ? (event.clientX - bounds.left) / bounds.width : 0.5;
  const y = event?.detail ? (event.clientY - bounds.top) / bounds.height : 0.5;
  zoomed.value = !zoomed.value;
  await nextTick();
  if (zoomed.value) {
    area.scrollLeft = x * area.scrollWidth - area.clientWidth / 2;
    area.scrollTop = y * area.scrollHeight - area.clientHeight / 2;
  }
}

defineExpose({ open });
</script>

<template>
  <dialog
    ref="dialog"
    class="viewer"
    :class="{ series: gallery.length > 1 }"
    aria-labelledby="screenshot-title"
    @close="screen = undefined"
    @keydown.left="switchBy(-1)"
    @keydown.right="switchBy(1)"
    @click.self="dialog?.close()"
  >
    <div class="tools">
      <p id="screenshot-title" aria-live="polite">
        <span v-if="gallery.length > 1">示例 · </span
        >{{ screen?.caption ?? screen?.name }}
      </p>
      <button :aria-label="zoomed ? '适应屏幕' : '放大截图'" @click="zoom()">
        <Shrink v-if="zoomed" :size="20" />
        <Expand v-else :size="20" />
      </button>
      <button aria-label="关闭预览" @click="dialog?.close()">
        <X :size="23" />
      </button>
    </div>
    <div
      :class="{ presented: gallery.length > 1 && !zoomed }"
      class="panes"
      @click.self="dialog?.close()"
    >
      <div
        ref="viewport"
        class="viewport"
        :class="{ zoomed }"
        @click.self="dialog?.close()"
      >
        <button
          v-if="screen"
          class="photo"
          :aria-label="zoomed ? '缩回截图' : '查看截图细节'"
          @pointerdown="startDrag"
          @pointermove="drag"
          @lostpointercapture="dragStart = undefined"
          @click="zoom"
        >
          <img
            ref="image"
            :src="screen.src"
            :alt="screen.name"
            draggable="false"
          />
        </button>
      </div>
      <div v-if="gallery.length > 1" class="guide">
        <div v-if="screen" class="explanation">
          <p class="label">AIO Life · {{ screen.name }}</p>
          <h3>{{ screen.caption }}</h3>
          <p>{{ screen.detail }}</p>
        </div>
        <div class="switcher" role="group" aria-label="移动端页面">
          <button
            v-for="item in gallery"
            :key="item.src"
            :aria-pressed="item.src === screen?.src"
            @click="select(item)"
          >
            {{ item.name }}
          </button>
        </div>
      </div>
    </div>
  </dialog>
</template>

<style scoped>
.viewer {
  --bar: 60px;
  --bottom: 0px;

  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  max-width: none;
  max-height: none;
  padding: 0;
  border: 0;
  color: #f8f9fc;
  background: transparent;
}

.viewer.series {
  --bottom: calc(68px + env(safe-area-inset-bottom));
}

.panes {
  height: calc(100% - var(--bar));
}

.explanation {
  display: none;
}

.switcher {
  background: #e9f2ff1f;
  width: max-content;
  max-width: 96%;
  display: flex;
  gap: 3px;
  padding: 4px;
  margin: 6px auto 0;
  border-radius: 32px;
}

.switcher button {
  height: 40px;
  white-space: nowrap;
  font-size: clamp(13px, 3.6vw, 15px);
  padding: 0 clamp(9px, 3vw, 22px);
  border-radius: 28px;
}

.switcher button[aria-pressed='true'] {
  background: #f2f3f6;
  color: #131722;
}

.viewer::backdrop {
  background: #070a12e0;
  backdrop-filter: blur(18px);
}

.tools {
  display: flex;
  align-items: center;
  gap: 4px;
  height: var(--bar);
  padding: 0 12px 0 22px;
  font-size: 15px;
  font-weight: 520;
}

.tools p {
  margin-right: auto;
}

.tools button {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 44px;
  height: 44px;
  border-radius: 50%;
}

.tools button:hover {
  background: #a0a4b530;
}

.viewport {
  display: flex;
  overflow: auto;
  overscroll-behavior: contain;
  width: 100%;
  height: calc(100% - var(--bottom));
}

button.photo {
  flex: none;
  margin: auto;
  overflow: hidden;
  border-radius: 10px;
  cursor: zoom-in;
}

.photo img {
  display: block;
  max-width: 96vw;
  max-height: calc(100dvh - var(--bar) - var(--bottom) - 18px);
  width: auto;
  height: auto;
}

.presented .photo {
  touch-action: pan-y pinch-zoom;
}

@media (min-width: 900px) and (min-height: 540px) {
  .presented {
    display: flex;
    justify-content: center;
    align-items: center;
    gap: clamp(60px, 8vw, 160px);
    padding-bottom: var(--bar);
  }

  .presented .viewport {
    width: max-content;
    height: 100%;
    max-width: 43vw;
  }

  .presented .photo {
    border-radius: 24px;
    border: 1px solid #f8f9fc30;
  }

  .presented .photo img {
    max-width: 42vw;
    max-height: min(980px, calc(100dvh - 2 * var(--bar) - 26px));
  }

  .presented .guide {
    width: clamp(380px, 34vw, 536px);
  }

  .presented .explanation {
    display: block;
    font-size: clamp(16px, 1.28vw, 20px);
    line-height: 1.9;
    color: #e5eaf0cc;
    margin-bottom: 40px;
  }

  .explanation .label {
    font-size: 16px;
    font-weight: 550;
    color: #f8f9fcab;
  }

  .explanation h3 {
    margin: 14px 0 24px;
    font-weight: 620;
    color: #fafbfd;
    line-height: 1.25;
    letter-spacing: -0.035em;
    font-size: clamp(36px, 3.5vw, 54px);
  }

  .presented .switcher {
    margin: 0;
  }

  .presented .switcher button {
    padding-inline: clamp(12px, 1.5vw, 22px);
  }
}

.zoomed button.photo {
  cursor: grab;
}

.zoomed button.photo:active {
  cursor: grabbing;
}

.zoomed img {
  max-width: none;
  max-height: none;
}
</style>
