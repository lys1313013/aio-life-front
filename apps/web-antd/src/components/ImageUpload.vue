<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue';

import { LoadingOutlined, UploadOutlined } from '@ant-design/icons-vue';
import { message, Upload } from 'ant-design-vue';

import { fetchAuthImageUrl } from '#/utils/file';

interface UploadResult {
  id: string;
  [key: string]: any;
}

type UploadOptions =
  | { pickFile: (file: File) => void; uploadFn?: never }
  | { pickFile?: never; uploadFn: (file: File) => Promise<UploadResult> };

const props = withDefaults(
  defineProps<
    UploadOptions & {
      disabled?: boolean;
      fileId?: null | string;
      fileIds?: string[];
      hint?: string;
      maxCount?: number;
    }
  >(),
  {
    pickFile: undefined,
    uploadFn: undefined,
    maxCount: 1,
    hint: 'ctrl + v 上传图片',
    fileId: undefined,
    fileIds: undefined,
  },
);

const emit = defineEmits<{
  'update:fileId': [value: null | string];
  'update:fileIds': [value: string[]];
}>();

const fileList = ref<any[]>([]);
const uploading = ref(false);
const previewLoading = ref(false);
const isMulti = props.maxCount > 1;
let previewRequestId = 0;

const fileItem = (id: string) => {
  return {
    uid: id,
    name: `image-${id}`,
    status: 'done',
    response: { id },
  };
};

const syncExistingFiles = async (ids: string[]) => {
  const requestId = ++previewRequestId;
  // 上传状态表示附件已保存，预览失败不影响关联。先保留全部 ID，再逐张补图。
  fileList.value = ids.map((id) => fileItem(id));
  previewLoading.value = ids.length > 0;
  await Promise.all(
    ids.map(async (id) => {
      const url = await fetchAuthImageUrl(id).catch(() => '');
      if (requestId !== previewRequestId) return;
      const item = fileList.value.find((entry) => entry.uid === id);
      if (!item) return;
      if (url) item.url = url;
      else item.name = '预览失败（已保留）';
    }),
  );
  if (requestId === previewRequestId) previewLoading.value = false;
};

const syncSingle = async (id?: null | string) => {
  await syncExistingFiles(id ? [id] : []);
};

const syncMulti = async (ids?: string[]) => {
  await syncExistingFiles(ids ?? []);
};

watch(
  () => props.fileId,
  (id) => !isMulti && syncSingle(id),
  { immediate: true },
);
watch(
  () => props.fileIds,
  (ids) => isMulti && syncMulti(ids),
  { immediate: true },
);

const emitFromFileList = (list: any[]) => {
  if (isMulti) {
    const ids = list
      .filter((f) => f.status === 'done')
      .map((f) => f.response?.id)
      .filter(Boolean);
    emit('update:fileIds', ids);
  } else {
    const done = list.find((f) => f.status === 'done');
    emit('update:fileId', done?.response?.id ?? null);
  }
};

const handleChange = (info: { file: any; fileList: any[] }) => {
  fileList.value = info.fileList;
  if (info.file.status === 'done') {
    emitFromFileList(info.fileList);
  } else if (info.file.status === 'removed') {
    emitFromFileList(info.fileList);
  }
};

const customRequest = async (options: any) => {
  if (!props.uploadFn) return;
  const { file, onSuccess, onError, onProgress } = options;
  try {
    uploading.value = true;
    onProgress({ percent: 50 });
    const res = await props.uploadFn(file);
    onProgress({ percent: 100 });
    onSuccess(res);
  } catch (error) {
    onError(error);
  } finally {
    uploading.value = false;
  }
};

// 需先取景的表单自行接管文件，选择、拖放和粘贴共用同一入口。
function pick(file: File) {
  if (!props.disabled) props.pickFile?.(file);
  return Upload.LIST_IGNORE;
}

const rootRef = ref<HTMLElement>();

const handlePaste = async (e: ClipboardEvent) => {
  if (props.disabled || !rootRef.value || rootRef.value.offsetParent === null)
    return;

  const items = e.clipboardData?.items;
  if (!items) return;

  for (const item of items) {
    if (item.type.startsWith('image/')) {
      e.preventDefault();
      if (
        uploading.value ||
        (isMulti && fileList.value.length >= props.maxCount)
      )
        return;
      const file = item.getAsFile();
      if (!file) continue;
      if (props.pickFile) return props.pickFile(file);
      const requestId = previewRequestId;
      try {
        uploading.value = true;
        const res = await props.uploadFn(file);
        if (requestId !== previewRequestId) return;
        const newItem = fileItem(res.id);
        if (isMulti) {
          fileList.value = [...fileList.value, newItem];
          emitFromFileList(fileList.value);
        } else {
          fileList.value = [newItem];
          emit('update:fileId', res.id);
        }
        message.success('上传成功');
      } catch {
        // 全局拦截器已提示
      } finally {
        uploading.value = false;
      }
      return;
    }
  }
};

onMounted(() => document.addEventListener('paste', handlePaste));
onUnmounted(() => {
  previewRequestId++;
  document.removeEventListener('paste', handlePaste);
});
</script>

<template>
  <div ref="rootRef">
    <Upload
      v-if="pickFile"
      accept="image/*"
      :disabled="disabled"
      :before-upload="pick"
      :show-upload-list="false"
    >
      <slot></slot>
    </Upload>
    <Upload
      v-else
      v-model:file-list="fileList"
      list-type="picture-card"
      accept="image/*"
      :max-count="maxCount"
      :custom-request="customRequest"
      :disabled="disabled || uploading"
      @change="handleChange"
    >
      <div
        v-if="fileList.length < maxCount"
        class="flex h-full flex-col items-center"
      >
        <div class="flex flex-1 items-center justify-center">
          <LoadingOutlined
            v-if="uploading || previewLoading"
            spin
            class="text-lg"
          />
          <UploadOutlined v-else class="text-lg" />
        </div>
        <div
          v-if="fileList.length === 0 && hint && !previewLoading"
          class="pb-0.5 text-[10px] text-gray-400"
        >
          {{ hint }}
        </div>
      </div>
    </Upload>
  </div>
</template>

<style scoped>
:deep(.ant-upload-list-item-thumbnail img) {
  animation: image-preview-fade-in 0.2s ease-out;
}

@keyframes image-preview-fade-in {
  from {
    opacity: 0;
  }

  to {
    opacity: 1;
  }
}

@media (prefers-reduced-motion: reduce) {
  :deep(.ant-upload-list-item-thumbnail img) {
    animation: none;
  }
}
</style>
