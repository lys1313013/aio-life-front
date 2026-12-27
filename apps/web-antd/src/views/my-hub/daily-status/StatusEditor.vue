<script setup lang="ts">
import type { DailyStatus } from './useDailyStatus';

import { ref, watch } from 'vue';

import { CloseOutlined, LoadingOutlined } from '@ant-design/icons-vue';

import { AppModal } from '#/components/app-modal';

import StatusSticker from './StatusSticker.vue';

const props = defineProps<{ state: DailyStatus }>();
const ds = props.state;
const panel = ref<HTMLDivElement>();

// 进场动画期间也把键盘事件留在弹窗内。焦点不落到输入框，避免手机自动弹出键盘。
watch(panel, (element) => element?.focus({ preventScroll: true }), {
  flush: 'post',
});

function onInput(event: Event) {
  ds.editText((event.target as HTMLInputElement).value);
}

function scrollHistory(event: Event) {
  const node = event.target as HTMLElement;
  if (
    node.scrollHeight - node.clientHeight - node.scrollTop < 32 &&
    !ds.historyError &&
    ds.hasMore
  ) {
    void ds.history();
  }
}
</script>

<template>
  <AppModal
    class="daily-status-editor"
    :open="!!ds.editor"
    :title="ds.editor?.title"
    :width="456"
    :confirm-loading="ds.saving"
    :ok-button-props="{ disabled: !ds.canSave, danger: ds.deleting }"
    :ok-text="ds.deleting ? '删除记录' : '保存'"
    :submit-on-enter="!ds.deleting"
    @cancel="ds.close"
    @ok="ds.save"
  >
    <div v-if="ds.editor" ref="panel" class="editor" tabindex="-1">
      <div class="head" :class="{ range: ds.editor.range }">
        <h2>{{ ds.editor.title }}</h2>
        <small>{{ ds.editor.subtitle }}</small>
        <button
          v-if="ds.draft.stickerKey"
          type="button"
          class="remove"
          @click="ds.pickSticker(null)"
        >
          移除贴纸
        </button>
      </div>
      <fieldset :disabled="ds.saving">
        <div class="field">
          <span v-if="ds.draft.stickerKey" class="preview">
            <StatusSticker :code="ds.draft.stickerKey" />
          </span>
          <input
            aria-label="状态"
            :value="ds.draft.statusText"
            placeholder="输入状态"
            autocomplete="off"
            maxlength="100"
            @input="onInput"
          />
          <button
            v-if="ds.draft.statusText"
            type="button"
            aria-label="清空文字"
            class="clear"
            @click="ds.editText('')"
          >
            <CloseOutlined />
          </button>
        </div>
        <div class="tabs" role="group" aria-label="选项">
          <button
            v-for="tab in ds.tabs"
            :key="tab.key"
            type="button"
            :aria-pressed="tab.key === ds.group"
            @click="ds.group = tab.key"
          >
            {{ tab.label }}
          </button>
        </div>
        <div
          v-if="ds.group === 'recent'"
          class="history"
          :class="{ extended: ds.recent.length > 6 }"
          @scroll="scrollHistory"
        >
          <div class="options">
            <button
              v-for="item in ds.recent"
              :key="item.statusText"
              type="button"
              class="option"
              :aria-pressed="item.statusText === ds.draft.statusText.trim()"
              :title="item.statusText"
              @click="ds.pickOption(item)"
            >
              <StatusSticker
                v-if="item.stickerKey"
                :code="item.stickerKey"
                :inverted="item.statusText === ds.draft.statusText.trim()"
              />
              <span>{{ item.statusText }}</span>
            </button>
          </div>
          <div v-if="ds.historyLoading" class="more" aria-label="正在加载历史">
            <LoadingOutlined />
          </div>
          <button
            v-else-if="ds.historyError || ds.hasMore"
            type="button"
            class="more"
            @click="ds.history()"
          >
            {{ ds.historyError ? '重试' : '更多' }}
          </button>
        </div>
        <div v-else class="stickers">
          <button
            v-for="icon in ds.stickerList"
            :key="icon.key"
            type="button"
            :aria-pressed="ds.draft.stickerKey === icon.key"
            @click="ds.pickSticker(icon)"
          >
            <StatusSticker :code="icon.key" />
            <span>{{ icon.label }}</span>
          </button>
        </div>
      </fieldset>
      <p v-if="ds.saveError" role="alert">{{ ds.saveError }}</p>
    </div>
  </AppModal>
</template>

<style scoped>
.editor {
  --ink: hsl(var(--foreground));
  --sub: hsl(var(--foreground) / 65%);
  --fill: hsl(var(--foreground) / 5%);

  color: var(--ink);
}

button {
  color: inherit;
  cursor: pointer;
}

button:focus-visible {
  outline: 2px solid var(--ink);
  outline-offset: -2px;
}

.head,
.field,
.tabs,
.option,
.preview {
  display: flex;
  align-items: center;
}

.head {
  min-height: 32px;
  gap: 10px;
  margin-bottom: 16px;
}

h2 {
  margin: 0;
  font-size: 21px;
  font-weight: 650;
  line-height: 1.4;
  font-variant-numeric: tabular-nums;
}

small,
.remove,
.clear,
.more {
  color: var(--sub);
  font-size: 13px;
}

.remove {
  margin-left: auto;
  min-height: 32px;
}

.head.range {
  flex-wrap: wrap;
  gap: 4px;
}

.range h2 {
  font-size: 18px;
}

.range small {
  order: 3;
  flex-basis: 100%;
}

fieldset {
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
}

.field {
  gap: 12px;
  height: 50px;
  border-radius: 13px;
  padding: 0 6px 0 15px;
  background: var(--fill);
}

.field:focus-within {
  box-shadow: inset 0 0 0 1px hsl(var(--foreground) / 25%);
}

.preview {
  height: 22px;
  padding-right: 12px;
  border-right: 1px solid hsl(var(--border));
}

input {
  min-width: 0;
  flex: 1;
  font-size: 16px;
  border: 0;
  outline: none;
  background: transparent;
}

.clear {
  width: 40px;
  height: 40px;
}

.tabs {
  justify-content: space-between;
  margin: 10px 0 11px;
}

.tabs button {
  position: relative;
  height: 42px;
  padding: 0 3px;
  color: var(--sub);
  font-weight: 500;
}

.tabs button[aria-pressed='true'] {
  color: var(--ink);
  font-weight: 650;
}

.tabs button[aria-pressed='true']::after {
  position: absolute;
  content: '';
  inset: auto calc(50% - 9px) 2px;
  height: 2px;
  background: currentcolor;
  border-radius: 2px;
}

.stickers,
.options {
  display: grid;
  gap: 8px;
}

.stickers {
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 6px 3px;
}

.stickers button {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 60px;
  border-radius: 12px;
  gap: 5px;
  font-size: 12px;
  color: var(--sub);
}

.stickers button:hover,
.option:hover {
  background: var(--fill);
}

.stickers button[aria-pressed='true'] {
  background: var(--fill);
  color: var(--ink);
  font-weight: 600;
  box-shadow: inset 0 0 0 1px var(--ink);
}

.history {
  height: 126px;
  overflow: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
}

.history.extended {
  height: 148px;
}

.options {
  grid-template-columns: repeat(3, minmax(0, 1fr));
  align-content: center;
  min-height: 126px;
}

.option {
  --sticker-size: 20px;

  justify-content: center;
  min-height: 44px;
  padding-inline: 9px;
  border: 1px solid hsl(var(--border));
  border-radius: 19px;
  gap: 6px;
  font-size: 13px;
}

.option :deep(img) {
  margin: 0;
}

.option span {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.option[aria-pressed='true'] {
  color: hsl(var(--card));
  background: var(--ink);
  border-color: var(--ink);
}

.more {
  display: block;
  margin: 6px auto;
  text-align: center;
}

.options:empty {
  min-height: 0;
}

.options:empty + .more {
  margin-top: 44px;
}

p {
  color: hsl(var(--destructive));
  margin-top: 8px;
}

:global(.daily-status-editor .ant-btn-primary:not(:disabled, :disabled:hover)) {
  color: hsl(var(--card)) !important;
  background: hsl(var(--foreground)) !important;
  border-color: transparent !important;
  box-shadow: none !important;
}

@media (max-width: 405px) {
  .tabs button {
    font-size: 13px;
    padding-inline: 1px;
  }

  .options {
    gap: 6px;
  }

  .option {
    font-size: 12px;
    padding-inline: 5px;
    gap: 4px;
  }

  .range h2 {
    font-size: 16px;
  }
}
</style>
