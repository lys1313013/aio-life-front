<script setup lang="ts">
import type { Editor } from './engine/editor';

import type { WardrobeOutfitVO } from '#/api/payload';

import { ref } from 'vue';

import { AppModal } from '#/components/app-modal';
import RatingHeart from '#/components/RatingHeart.vue';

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
const { form, custom, chooseScene } = useDetails(props.editor);
const more = ref(!!form.remark || !!form.rating);
const neutral = {
  type: 'default' as const,
  style: {
    background: 'hsl(var(--foreground))',
    color: 'hsl(var(--background))',
    borderColor: 'transparent',
    boxShadow: 'none',
  },
};
async function save() {
  error.value = '';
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
        >名称<input
          v-model="form.name"
          maxlength="100"
          placeholder="未命名搭配"
      /></label>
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
            :aria-pressed="s === '其他' ? custom : !custom && form.scene === s"
            @click="chooseScene(s)"
          >
            {{ s }}
          </button>
        </div>
        <template v-if="custom">
          <input
            v-model="form.scene"
            aria-label="自定义场景"
            maxlength="50"
            placeholder="输入场景"
          />
          <div v-if="editor.recent.length > 0" class="recent">
            <button
              v-for="s in editor.recent"
              :key="s"
              type="button"
              @click="form.scene = s"
            >
              {{ s }}
            </button>
          </div>
        </template>
      </div>
      <button
        class="more"
        type="button"
        :aria-expanded="more"
        @click="more = !more"
      >
        {{ more ? '收起' : '喜爱度与备注' }}
      </button>
      <template v-if="more">
        <div class="flex items-center gap-2">
          喜爱度
          <button
            v-for="n in 5"
            :key="n"
            type="button"
            :aria-label="`${n} 颗心`"
            :aria-pressed="form.rating === n"
            @click="form.rating = form.rating === n ? 0 : n"
          >
            <RatingHeart class="size-5" :filled="form.rating >= n" />
          </button>
        </div>
        <textarea
          v-model="form.remark"
          maxlength="500"
          rows="2"
          aria-label="备注"
          placeholder="备注"
        ></textarea>
      </template>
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
.choices button[aria-pressed='true'] {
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
