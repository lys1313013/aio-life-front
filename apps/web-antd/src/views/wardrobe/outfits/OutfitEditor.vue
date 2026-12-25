<script setup lang="ts">
import type { Start } from './engine/editor';

import type { WardrobeOutfitVO } from '#/api/payload';

import { onBeforeUnmount, onMounted, ref } from 'vue';
import { onBeforeRouteLeave } from 'vue-router';

import {
  AppstoreOutlined,
  ArrowLeftOutlined,
  BorderOuterOutlined,
  CheckOutlined,
  ColumnHeightOutlined,
  EditOutlined,
  MinusOutlined,
  PlusOutlined,
  QuestionCircleOutlined,
  RedoOutlined,
  ReloadOutlined,
  RotateRightOutlined,
  SkinOutlined,
  UndoOutlined,
} from '@ant-design/icons-vue';
import { Popover, Spin } from 'ant-design-vue';

import { appDialog } from '#/adapter/modal-dialog';
import {
  getCategories,
  getWardrobeItem,
  getWardrobeItems,
} from '#/api/wardrobe';
import { outfitApi } from '#/api/wardrobe/outfits';
import { AppModal } from '#/components/app-modal';

import { useEditor } from './engine/editor';
import { useGestures } from './engine/gestures';
import { modes } from './engine/model';
import OutfitBoard from './OutfitBoard.vue';
import OutfitDetails from './OutfitDetails.vue';
import OutfitFrame from './OutfitFrame.vue';
import OutfitImage from './OutfitImage.vue';
import OutfitStock from './OutfitStock.vue';

const props = defineProps<{ input: Start }>();
const emit = defineEmits<{
  add: [];
  back: [];
  saved: [record: WardrobeOutfitVO];
}>();
const editor = useEditor(outfitApi, {
  categories: getCategories,
  garment: getWardrobeItem,
  page: (page, pageSize) => getWardrobeItems({ page, pageSize }),
});
const gesture = useGestures(editor);
const board = ref<InstanceType<typeof OutfitBoard>>();
const dialog = ref('');
const name = ref('');
function load() {
  void editor.start(props.input);
}
function cancel() {
  board.value?.cancel();
}
function leave() {
  if (editor.saving) return false;
  if (!editor.dirty) return true;
  return new Promise<boolean>((resolve) => {
    appDialog.confirm({
      title: '放弃未保存的搭配？',
      okText: '放弃',
      cancelText: '继续编辑',
      onOk: () => resolve(true),
      onCancel: () => resolve(false),
    });
  });
}
async function back() {
  if (await leave()) emit('back');
}
function rename() {
  name.value = editor.look.name;
  dialog.value = 'name';
}
function saveName() {
  editor.look.name = name.value.trim();
  dialog.value = '';
}
function unload(e: BeforeUnloadEvent) {
  if (editor.dirty) e.preventDefault();
}
onBeforeRouteLeave(leave);
onMounted(() => {
  load();
  window.addEventListener('blur', cancel);
  window.addEventListener('resize', cancel);
  window.addEventListener('beforeunload', unload);
});
onBeforeUnmount(() => {
  cancel();
  editor.reset();
  window.removeEventListener('blur', cancel);
  window.removeEventListener('resize', cancel);
  window.removeEventListener('beforeunload', unload);
});
defineExpose({ reload: load });
</script>
<template>
  <section class="outfit-studio">
    <div class="studio-header">
      <button class="tool" type="button" aria-label="返回" @click="back">
        <ArrowLeftOutlined />
      </button>
      <button
        type="button"
        class="name"
        aria-label="修改搭配名称"
        :disabled="editor.busy || !!editor.error"
        @click="rename"
      >
        <strong v-if="editor.look.name">{{ editor.look.name }}</strong>
        <EditOutlined />
      </button>
      <Popover trigger="click" placement="bottomRight">
        <template #content>
          <p>点选衣物后，可换成同类衣物。</p>
          <p>单指拖出画布移除，双指缩放或旋转。方向键微调。</p>
        </template>
        <button type="button" class="tool" aria-label="操作帮助">
          <QuestionCircleOutlined />
        </button>
      </Popover>
      <button
        type="button"
        class="save"
        :disabled="editor.pieces.length === 0 || editor.saving"
        @click="dialog = 'save'"
      >
        保存
      </button>
    </div>
    <div v-if="editor.error" role="alert" class="py-16 text-center">
      {{ editor.error }}
      <button type="button" class="ml-2" @click="load">重试</button>
    </div>
    <div v-else-if="editor.busy" class="workspace loading"><Spin /></div>
    <div v-else class="workspace">
      <div class="desk">
        <div class="toolbar">
          <div class="modes">
            <button
              v-for="m in modes"
              :key="m.value"
              :aria-label="m.label"
              type="button"
              :aria-pressed="editor.look.displayMode === m.value"
              @click="editor.changeMode(m.value)"
            >
              <AppstoreOutlined v-if="m.value === 'FLAT'" /><SkinOutlined
                v-else
              />{{ m.label }}
            </button>
          </div>
          <button
            v-if="editor.canRestore"
            type="button"
            class="tool"
            aria-label="恢复排版"
            title="恢复排版"
            @click="editor.restore"
          >
            <ReloadOutlined />
          </button>
          <button
            type="button"
            class="tool"
            aria-label="撤销"
            title="撤销"
            :disabled="!editor.canUndo"
            @click="editor.travel(false)"
          >
            <UndoOutlined />
          </button>
          <button
            type="button"
            class="tool"
            aria-label="重做"
            title="重做"
            :disabled="!editor.canRedo"
            @click="editor.travel(true)"
          >
            <RedoOutlined />
          </button>
        </div>
        <OutfitBoard
          ref="board"
          :look="editor.look"
          :editor="editor"
          :gesture="gesture"
        />
        <div class="toolbar editing">
          <template v-if="editor.picked">
            <span class="truncate">{{ editor.picked.item.name }}</span>
            <button
              type="button"
              class="tool"
              aria-label="缩小"
              title="缩小"
              @click="editor.adjust('minus')"
            >
              <MinusOutlined />
            </button>
            <button
              type="button"
              class="tool"
              aria-label="放大"
              title="放大"
              @click="editor.adjust('plus')"
            >
              <PlusOutlined />
            </button>
            <button
              type="button"
              class="tool"
              aria-label="旋转"
              title="旋转"
              @click="editor.adjust('rotate')"
            >
              <RotateRightOutlined />
            </button>
            <button
              type="button"
              class="tool"
              aria-label="置顶"
              title="置顶"
              @click="editor.adjust('front')"
            >
              <ColumnHeightOutlined />
            </button>
            <button
              v-if="editor.picked.item.fileId"
              type="button"
              class="tool"
              aria-label="取景"
              title="取景"
              @click="dialog = 'frame'"
            >
              <BorderOuterOutlined />
            </button>
            <button
              type="button"
              class="tool"
              aria-label="完成调整"
              title="完成调整"
              @click="editor.chooseGroup('全部')"
            >
              <CheckOutlined />
            </button>
          </template>
        </div>
      </div>
      <OutfitStock
        :editor="editor"
        :gesture="gesture"
        :rect="() => board?.rect()"
        @add="emit('add')"
        @selected="dialog = 'selected'"
      />
    </div>
    <OutfitDetails
      v-if="dialog === 'save'"
      :editor="editor"
      @close="dialog = ''"
      @saved="emit('saved', $event)"
      @unchanged="emit('back')"
    />
    <OutfitFrame
      v-if="dialog === 'frame' && editor.picked"
      :editor="editor"
      @close="dialog = ''"
    />
    <AppModal
      v-if="dialog === 'name'"
      open
      title="修改搭配名称"
      :width="360"
      ok-text="确定"
      @ok="saveName"
      @cancel="dialog = ''"
    >
      <input
        v-model="name"
        aria-label="名称"
        maxlength="100"
        placeholder="选填"
        class="w-full rounded-lg border bg-transparent p-2"
      />
    </AppModal>
    <AppModal
      v-if="dialog === 'selected'"
      open
      title="已选衣物"
      :width="420"
      :footer="null"
      @cancel="dialog = ''"
    >
      <div v-for="p in editor.pieces" :key="p.item.id" class="selected-row">
        <button
          type="button"
          @click="
            editor.select(p.item.id, true);
            dialog = '';
          "
        >
          <span class="selected-thumb"><OutfitImage :item="p.item" /></span>
          <span class="truncate">{{ p.item.name }}</span>
        </button>
        <button
          type="button"
          @click="
            editor.remove(p.item.id);
            if (editor.pieces.length === 0) dialog = '';
          "
        >
          移出搭配
        </button>
      </div>
    </AppModal>
    <Teleport to="body">
      <div
        v-if="gesture.state.ghost"
        class="outfit-ghost"
        :class="{ away: gesture.state.away }"
        :style="{ left: `${gesture.state.x}px`, top: `${gesture.state.y}px` }"
      >
        <OutfitImage :item="gesture.state.ghost" />
      </div>
    </Teleport>
  </section>
</template>
<style scoped>
.outfit-studio {
  max-width: 1260px;
  margin: 0 auto;
}
.studio-header,
.toolbar,
.name,
.tool,
.modes,
.modes button,
.selected-row,
.selected-row button {
  display: flex;
  align-items: center;
}
.studio-header {
  gap: 10px;
  margin-bottom: 16px;
  min-height: 44px;
}
.name {
  min-width: 0;
  gap: 8px;
  margin-right: auto;
  font-size: 16px;
}
.name strong {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.name .anticon {
  font-size: 14px;
  opacity: 0.65;
}
.workspace {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(320px, 1fr);
  gap: 24px;
  justify-content: center;
  align-items: stretch;
}
.loading {
  display: grid;
  place-items: center;
  grid-template-columns: 1fr;
  min-height: 60vh;
}
.desk {
  width: min(100%, max(355px, 100dvh - 302px));
  min-width: 0;
  justify-self: center;
}
.workspace :deep(.library) {
  height: 0;
  min-height: 100%;
}
.toolbar {
  gap: 3px;
  min-height: 50px;
}
.editing span:first-child {
  margin-right: auto;
  font-size: 13px;
}
.tool {
  height: 38px;
  width: 38px;
  flex-shrink: 0;
  justify-content: center;
  border-radius: 10px;
  font-size: 17px;
}
.tool:hover:enabled,
.modes {
  background: hsl(var(--foreground) / 6%);
}
.modes {
  margin-right: auto;
  padding: 3px;
  border-radius: 12px;
}
.modes button {
  gap: 6px;
  justify-content: center;
  white-space: nowrap;
  color: hsl(var(--muted-foreground));
  border-radius: 9px;
  padding: 7px 11px;
  font-size: 13px;
}
.modes button[aria-pressed='true'] {
  background: hsl(var(--background));
  color: hsl(var(--foreground));
  box-shadow: 0 1px 4px #0001;
}
.save {
  color: hsl(var(--background));
  background: hsl(var(--foreground));
  padding: 8px 24px;
  border-radius: 12px;
  white-space: nowrap;
}
button:disabled {
  opacity: 0.36;
  cursor: default;
}
.selected-row {
  gap: 12px;
  margin: 8px 0;
}
.selected-row button:first-child {
  flex: 1;
  gap: 10px;
  min-width: 0;
}
.selected-row button:last-child {
  font-size: 13px;
  color: hsl(var(--muted-foreground));
}
.selected-thumb {
  flex-shrink: 0;
  width: 52px;
  height: 52px;
  border-radius: 7px;
}
.outfit-ghost {
  position: fixed;
  z-index: 3000;
  pointer-events: none;
  width: 74px;
  height: 74px;
  transform: translate(-50%, -105%) rotate(-4deg);
  box-shadow: 0 8px 18px #0003;
  border-radius: 10px;
  overflow: hidden;
}
.outfit-ghost.away {
  width: 55px;
  height: 55px;
  transform: translate(-50%, -50%) rotate(5deg);
  opacity: 0.7;
}
@media (max-width: 960px) {
  .workspace {
    gap: 12px;
  }
  .tool {
    width: 34px;
  }
  .modes button {
    font-size: 12px;
    padding: 7px;
  }
  .modes .anticon {
    display: none;
  }
}
@media (max-width: 760px) {
  .workspace {
    grid-template-columns: minmax(0, 1fr);
    gap: 6px;
  }
  .workspace :deep(.library) {
    height: auto;
    max-height: 420px;
  }
  .desk {
    width: min(100%, 440px);
  }
  .toolbar {
    min-height: 44px;
    gap: 0;
  }
  .studio-header {
    margin-bottom: 4px;
    gap: 5px;
  }
  .save {
    padding: 8px 13px;
  }
}
</style>
