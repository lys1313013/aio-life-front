<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue';

import {
  DeleteOutlined,
  LoadingOutlined,
  PlusOutlined,
} from '@ant-design/icons-vue';
import { useEventListener, useObjectUrl } from '@vueuse/core';
import { Button, Image } from 'ant-design-vue';

import ImageUpload from '#/components/ImageUpload.vue';
import { useAuthImageUrl } from '#/composables/useAuthImageUrl';
import { clearImageCache } from '#/utils/file';

import { useDraftPhoto } from './draft-photo';
import PhotoCrop from './PhotoCrop.vue';

const props = defineProps<{ disabled: boolean; fileId?: null | string }>();
const emit = defineEmits<{ 'update:fileId': [value: null | string] }>();
const { clear, commit, draft, stage, upload } = useDraftPhoto((id) =>
  emit('update:fileId', id),
);
const crop = shallowRef<File | string>();
const blocked = computed(
  () => preview.value || !!crop.value || (!!draft.value && !draft.value.id),
);
const local = useObjectUrl(() => draft.value?.file);
const attempt = ref(0);
const { blobUrl, loading, error } = useAuthImageUrl(() => {
  // 即使附件 ID 未变，手动重试也要重新拉取鉴权预览。
  void attempt.value;
  return draft.value ? undefined : props.fileId;
});
const source = computed(() => (draft.value ? local.value : blobUrl.value));
const failed = ref(false);
const preview = ref(false);
function showPreview(visible: boolean) {
  preview.value = visible;
}
watch(source, () => {
  failed.value = false;
});

function retryPreview() {
  if (props.fileId && !draft.value) clearImageCache(props.fileId);
  failed.value = false;
  attempt.value++;
}
function remove() {
  clear();
  emit('update:fileId', null);
}
function pick(file: File) {
  if (!props.disabled && !crop.value) crop.value = file;
}
function confirm(file: File) {
  crop.value = undefined;
  stage(file);
}
useEventListener(window, 'pagehide', (event) => {
  if (!event.persisted) clear(true);
});
onBeforeUnmount(() => clear());
// 预览动画开始时焦点可能还停留在表单，Escape 只关闭最上层。
function closeOverlay() {
  if (preview.value) preview.value = false;
  else if (crop.value) crop.value = undefined;
  else return false;
  return true;
}
defineExpose({ blocked, closeOverlay, commit });
</script>

<template>
  <div class="flex flex-wrap items-center gap-2">
    <div v-if="draft || fileId" class="photo-thumb bg-muted">
      <Button
        v-if="error || failed"
        type="link"
        size="small"
        @click="retryPreview"
      >
        重试预览
      </Button>
      <LoadingOutlined
        v-else-if="loading || !source"
        spin
        aria-label="正在加载衣物照片"
      />
      <button
        v-else
        type="button"
        class="h-full w-full"
        aria-label="预览衣物照片"
        @click="showPreview(true)"
      >
        <Image
          :key="attempt"
          :src="source"
          :preview="{ visible: preview, onVisibleChange: showPreview }"
          alt="衣物照片"
          width="100%"
          height="100%"
          @error="failed = true"
        />
      </button>
      <div v-if="draft && !draft.id" class="photo-progress">
        <LoadingOutlined
          v-if="draft.uploading"
          spin
          role="status"
          aria-label="正在上传衣物照片"
        />
        <Button
          v-else
          size="small"
          aria-label="重试上传衣物照片"
          :disabled="disabled"
          @click="upload"
        >
          重试上传
        </Button>
      </div>
    </div>
    <div class="flex flex-col items-start">
      <ImageUpload :disabled="disabled || !!crop || preview" :pick-file="pick">
        <span class="sr-only">{{
          draft || fileId ? '更换照片' : '上传衣物照片'
        }}</span>
        <span
          v-if="draft || fileId"
          class="inline-block px-4 py-1 text-primary"
          aria-hidden="true"
        >
          更换
        </span>
        <span
          v-else
          class="photo-thumb flex-col border border-dashed border-border hover:border-primary"
          aria-hidden="true"
        >
          <PlusOutlined />
          <span class="text-xs">添加照片</span>
          <span class="text-xs text-muted-foreground">支持粘贴</span>
        </span>
      </ImageUpload>
      <template v-if="draft || fileId">
        <Button
          type="link"
          aria-label="裁剪衣物照片"
          :disabled="disabled || !source || failed"
          @click="crop = source"
        >
          裁剪
        </Button>
        <Button
          type="text"
          danger
          aria-label="移除衣物照片"
          :disabled="disabled"
          @click="remove"
        >
          <template #icon><DeleteOutlined /></template>
        </Button>
      </template>
    </div>
  </div>
  <PhotoCrop
    v-if="crop"
    :source="crop"
    @close="crop = undefined"
    @confirm="confirm"
  />
</template>

<style scoped>
.photo-thumb {
  position: relative;
  display: flex;
  width: 84px;
  height: 112px;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  padding: 0;
  border-radius: 10px;
}

.photo-thumb :deep(img) {
  object-fit: contain;
}

.photo-progress {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  background: hsl(var(--card) / 75%);
}
</style>
