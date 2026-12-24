<script setup lang="ts">
import type { Editor } from './engine/editor';
import type { BoardRect, useGestures } from './engine/gestures';
import type { Garment } from './engine/model';

import { ref, watch } from 'vue';

import { CheckOutlined, SearchOutlined } from '@ant-design/icons-vue';
import { Empty, Input, Spin } from 'ant-design-vue';

import { groups } from './engine/model';
import OutfitImage from './OutfitImage.vue';

const props = defineProps<{
  editor: Editor;
  gesture: ReturnType<typeof useGestures>;
  rect: () => BoardRect | undefined;
}>();
const emit = defineEmits<{ add: []; selected: [] }>();
const limit = ref(48);
const stock = ref<HTMLElement>();
watch(
  () => [props.editor.group, props.editor.kind, props.editor.search],
  () => {
    limit.value = 48;
    stock.value?.scrollTo(0, 0);
  },
);
function scroll() {
  const box = stock.value;
  if (box && box.scrollHeight - box.scrollTop - box.clientHeight < 120)
    limit.value += 48;
}
function down(event: PointerEvent, item: Garment) {
  const box = props.rect();
  if (event.pointerType === 'touch' || event.button !== 0 || !box) return;
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  props.gesture.grab(item, { x: event.clientX, y: event.clientY }, box, false);
}
function pointer(event: PointerEvent, end = false) {
  if (event.pointerType === 'touch') return;
  const pt = { x: event.clientX, y: event.clientY };
  if (end) props.gesture.release(pt);
  else props.gesture.carry(pt);
}
function touch(e: TouchEvent, item: Garment) {
  const box = props.rect();
  const t = e.touches[0];
  if (!t || e.touches.length !== 1 || !box) return props.gesture.cancel();
  props.gesture.grab(item, { x: t.clientX, y: t.clientY }, box, true);
}
function touchMove(e: TouchEvent) {
  const t = e.touches[0];
  if (!t || e.touches.length !== 1 || !e.cancelable)
    return props.gesture.cancel();
  if (props.gesture.carry({ x: t.clientX, y: t.clientY })) e.preventDefault();
}
function touchEnd(e: TouchEvent) {
  const t = e.changedTouches[0];
  if (!t) return props.gesture.cancel();
  if (e.cancelable && props.gesture.state.ghost) e.preventDefault();
  props.gesture.release({ x: t.clientX, y: t.clientY });
}
</script>

<template>
  <div class="library">
    <div class="bar">
      <strong>我的衣物</strong>
      <button
        v-if="editor.picked"
        type="button"
        @click="editor.chooseGroup(editor.group)"
      >
        继续添加
      </button>
      <button
        v-if="editor.pieces.length > 0"
        type="button"
        @click="emit('selected')"
      >
        已选 {{ editor.pieces.length }} 件
      </button>
    </div>
    <Input
      :value="editor.search"
      placeholder="搜索衣物"
      allow-clear
      @update:value="editor.searchFor($event ?? '')"
    >
      <template #prefix>
        <SearchOutlined class="text-muted-foreground" />
      </template>
    </Input>
    <div class="groups">
      <button
        v-for="g in groups"
        :key="g"
        type="button"
        :aria-pressed="editor.group === g"
        @click="editor.chooseGroup(g)"
      >
        {{ g }}
      </button>
    </div>
    <div v-if="editor.kinds.length > 1 || editor.kind" class="groups types">
      <button
        type="button"
        :aria-pressed="!editor.kind"
        @click="editor.filterKind('')"
      >
        全部{{ editor.group }}
      </button>
      <button
        v-for="t in editor.kinds"
        :key="t.id"
        type="button"
        :aria-pressed="t.id === editor.kind"
        @click="editor.filterKind(t.id)"
      >
        {{ t.label }}
      </button>
    </div>
    <div ref="stock" class="stock" @scroll="scroll">
      <div class="choices">
        <button
          v-for="item in editor.choices.slice(0, limit)"
          :key="item.id"
          type="button"
          class="choice"
          :aria-label="item.name"
          :title="item.name"
          :aria-pressed="editor.selectedIds.includes(item.id)"
          @click="gesture.clickAllowed() && editor.choose(item)"
          @pointerdown="down($event, item)"
          @pointermove="pointer($event)"
          @pointerup="pointer($event, true)"
          @pointercancel="$event.pointerType !== 'touch' && gesture.cancel()"
          @touchstart="touch($event, item)"
          @touchmove="touchMove"
          @touchend="touchEnd"
          @touchcancel="gesture.cancel"
          @contextmenu.prevent
        >
          <span class="thumb">
            <OutfitImage :item="item" />
            <span v-if="editor.selectedIds.includes(item.id)" class="check"
              ><CheckOutlined
            /></span>
          </span>
          <span class="name">{{ item.name }}</span>
        </button>
      </div>
      <button
        v-if="limit < editor.choices.length"
        type="button"
        class="mx-auto block py-3"
        @click="limit += 48"
      >
        加载更多
      </button>
      <Spin v-if="editor.loading" class="block py-3" size="small" />
      <button
        v-else-if="editor.stockError"
        type="button"
        @click="editor.loadStock"
      >
        重试加载衣物
      </button>
      <Empty
        v-else-if="editor.choices.length === 0"
        :description="
          editor.inventory.length > 0 ? '没有匹配的衣物' : '暂无衣物'
        "
      >
        <button
          v-if="editor.inventory.length === 0"
          class="add"
          type="button"
          @click="emit('add')"
        >
          新增衣物
        </button>
      </Empty>
    </div>
  </div>
</template>

<style scoped>
.library {
  min-height: 0;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
  border-radius: 18px;
  padding: 20px;
  background: hsl(var(--card));
}
.bar {
  display: flex;
  gap: 16px;
  align-items: center;
}
.bar strong {
  flex: 1;
  font-size: 16px;
}
.bar button {
  font-size: 13px;
}
.groups {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.groups button,
.add {
  padding: 7px 11px;
  color: hsl(var(--muted-foreground));
  border-radius: 10px;
  line-height: 1.45;
}
.groups button[aria-pressed='true'],
.add {
  color: hsl(var(--background));
  background: hsl(var(--foreground));
}
.types button {
  padding: 5px 9px;
  font-size: 12px;
}
.types button[aria-pressed='true'] {
  background: hsl(var(--foreground) / 10%);
  color: inherit;
}
.stock {
  flex: 1;
  min-height: 130px;
  overflow: auto;
  overscroll-behavior: contain;
}
.choices {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(90px, 28%), 1fr));
  gap: 15px 11px;
  padding: 3px;
}
.choice {
  display: block;
  min-width: 0;
  cursor: grab;
  user-select: none;
  -webkit-touch-callout: none;
}
.thumb {
  position: relative;
  display: block;
  aspect-ratio: 1;
  border-radius: 10px;
  background: hsl(var(--foreground) / 4%);
}
.choice[aria-pressed='true'] .thumb,
.choice:hover .thumb {
  outline: 1.5px solid hsl(var(--foreground));
  outline-offset: 1px;
}
.check {
  position: absolute;
  right: 4px;
  bottom: 4px;
  display: grid;
  place-items: center;
  width: 19px;
  height: 19px;
  color: hsl(var(--background));
  background: hsl(var(--foreground));
  border-radius: 50%;
  font-size: 10px;
}
.name {
  display: block;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;
  margin-top: 6px;
}
@media (max-width: 760px) {
  .library {
    padding: 12px;
    gap: 9px;
  }
  .groups {
    flex-wrap: nowrap;
    overflow: auto;
    flex-shrink: 0;
  }
  .groups button {
    flex-shrink: 0;
    padding: 6px 8px;
  }
}
</style>
