<script setup lang="ts">
import type { Editor } from './engine/editor';

import type { WardrobeOutfitVO } from '#/api/payload';

import { ref } from 'vue';

import { PlusOutlined } from '@ant-design/icons-vue';

import { AppModal } from '#/components/app-modal';
import ItemPreferences from '#/components/ItemPreferences.vue';

import { useDetails } from './engine/editor';
import { seasonNames, suggestions, toggle } from './engine/model';
import OutfitBoard from './OutfitBoard.vue';

const props = defineProps<{ editor: Editor }>();
const emit = defineEmits<{
  close: [];
  saved: [record: WardrobeOutfitVO];
  unchanged: [];
}>();
const error = ref('');
const { form, custom, draft, extras, chosen, chooseScene, addScene } =
  useDetails(props.editor);
const showRemark = ref(!!form.remark);
const neutral = {
  type: 'default' as const,
  style: {
    background: 'hsl(var(--foreground))',
    color: 'hsl(var(--background))',
    borderColor: 'transparent',
    boxShadow: 'none',
  },
};
function commitScene() {
  error.value = addScene() ? '' : '请填写具体场景，或留空';
  return !error.value;
}
async function save() {
  if (!commitScene()) return;
  try {
    const result = await props.editor.save(form);
    if (result === false) emit('unchanged');
    else if (result) emit('saved', result);
  } catch (error_) {
    error.value =
      error_ instanceof Error && error_.message
        ? error_.message
        : '保存失败，请重试';
  }
}
</script>

<template>
  <AppModal
    open
    title="保存搭配"
    :width="450"
    :confirm-loading="editor.saving"
    :ok-button-props="neutral"
    @ok="save"
    @cancel="emit('close')"
  >
    <div class="details">
      <OutfitBoard :look="editor.look" class="preview" />
      <label
        >名称<input v-model="form.name" maxlength="100" placeholder="选填"
      /></label>
      <ItemPreferences
        v-model:rating="form.rating"
        rating-only
        :disabled="editor.saving"
      />
      <div>
        <span>适用季节</span>
        <div class="choices">
          <button
            v-for="s in seasonNames"
            :key="s"
            type="button"
            :aria-pressed="form.season.includes(s)"
            @click="form.season = toggle(form.season, s)"
          >
            {{ s }}
          </button>
        </div>
      </div>
      <div>
        <span>场景</span>
        <div class="choices">
          <button
            v-for="s in [...suggestions, '其他']"
            :key="s"
            type="button"
            :aria-pressed="chosen(s)"
            :disabled="editor.saving"
            @click="chooseScene(s)"
          >
            {{ s }}
          </button>
        </div>
        <div v-if="custom" class="scene-input" data-enter-submit="ignore">
          <input
            v-model="draft"
            aria-label="自定义场景"
            maxlength="50"
            placeholder="输入场景"
            :disabled="editor.saving"
            @keydown.enter.stop="!$event.isComposing && commitScene()"
          />
          <button
            type="button"
            aria-label="添加场景"
            :disabled="editor.saving || !draft.trim()"
            @click="commitScene"
          >
            <PlusOutlined />
          </button>
        </div>
        <div v-if="extras.length > 0" class="recent">
          <button
            v-for="s in extras"
            :key="s"
            type="button"
            :title="s"
            :aria-pressed="chosen(s)"
            :disabled="editor.saving"
            @click="chooseScene(s)"
          >
            {{ s }}
          </button>
        </div>
      </div>
      <button
        class="more"
        type="button"
        :aria-expanded="showRemark"
        :disabled="editor.saving"
        @click="showRemark = !showRemark"
      >
        {{ showRemark ? '收起备注' : '添加备注' }}
      </button>
      <textarea
        v-if="showRemark"
        v-model="form.remark"
        maxlength="500"
        rows="2"
        aria-label="备注"
        placeholder="备注"
      ></textarea>
      <div v-if="error" role="alert" class="text-destructive">{{ error }}</div>
    </div>
  </AppModal>
</template>

<style scoped>
.details {
  display: grid;
  gap: 15px;
  min-width: 0;
}
.preview {
  width: min(148px, 20vh);
  margin: auto;
}
input,
textarea {
  display: block;
  width: 100%;
  margin-top: 6px;
  padding: 9px 12px;
  border-radius: 10px;
  border: 1px solid hsl(var(--border));
  background: transparent;
  outline-color: currentColor;
}
.choices,
.recent {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  margin-top: 7px;
}
.choices button,
.recent button {
  background: hsl(var(--foreground) / 6%);
  padding: 9px 6px;
  border-radius: 10px;
  flex: 1;
  white-space: nowrap;
}
.scene-input {
  display: flex;
  gap: 6px;
  align-items: baseline;
}
.scene-input input {
  min-width: 0;
}
.scene-input button {
  flex: 0 0 44px;
  height: 44px;
}
.scene-input button:disabled {
  opacity: 0.4;
}
.choices button[aria-pressed='true'],
.recent button[aria-pressed='true'] {
  background: hsl(var(--foreground));
  color: hsl(var(--background));
}
.recent button {
  flex: 0 1 auto;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
}
.more {
  justify-self: start;
  color: hsl(var(--muted-foreground));
  font-size: 13px;
}
</style>
