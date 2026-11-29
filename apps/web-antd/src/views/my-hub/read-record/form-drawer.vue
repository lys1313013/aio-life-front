<script lang="ts" setup>
import type { ProgressStatus } from '#/api/core/progress-status';

import { ref, watch } from 'vue';

import { IconifyIcon } from '@vben/icons';

import { Button, Input, message, Tooltip, Upload } from 'ant-design-vue';

import { useAppForm } from '#/adapter/form';
import { PROGRESS_STATUS } from '#/api/core/progress-status';
import { ReadRecordApi } from '#/api/readRecord';
import { AppModalDelete, AppModalFooter } from '#/components/app-modal';
import { fetchAuthImageUrl } from '#/utils/file';

import { retryWorkCover } from '#/api/rankings';

const props = defineProps<{
  values?: any;
}>();

const emit = defineEmits<{
  close: [];
  'table-reload': [status?: ProgressStatus];
}>();

const typeOptions = [
  { label: '书籍', value: 1 },
  { label: '文章/网页', value: 2 },
];

const statusOptions = [
  { label: '想读', value: PROGRESS_STATUS.NOT_STARTED },
  { label: '在读', value: PROGRESS_STATUS.IN_PROGRESS },
  { label: '读完', value: PROGRESS_STATUS.COMPLETED },
  { label: '搁置', value: PROGRESS_STATUS.ON_HOLD },
];

const [Form, formApi] = useAppForm({
  commonConfig: {
    componentProps: {
      class: 'w-full',
    },
  },
  columns: 2,
  layout: 'vertical',
  schema: [
    {
      component: 'Select',
      fieldName: 'type',
      label: '阅读类型',
      componentProps: {
        options: typeOptions,
      },
      rules: 'required',
      defaultValue: 1,
    },
    {
      component: 'Select',
      fieldName: 'status',
      label: '阅读状态',
      componentProps: {
        options: statusOptions,
      },
      defaultValue: PROGRESS_STATUS.NOT_STARTED,
    },
    {
      component: 'Input',
      fieldName: 'url',
      label: '链接 (支持豆瓣一键解析)',
      formItemClass: 'app-form-full',
      dependencies: {
        show: () => false,
        triggerFields: ['url'],
      },
    },
    {
      component: 'Input',
      fieldName: 'title',
      label: '标题',
      rules: 'required',
    },
    {
      component: 'Input',
      fieldName: 'author',
      label: '作者',
      dependencies: {
        show: (values) => values.type === 1,
        triggerFields: ['type'],
      },
    },
    {
      component: 'InputNumber',
      fieldName: 'currentProgress',
      label: '当前页数/当前进度',
      componentProps: {
        min: 0,
      },
      defaultValue: 0,
    },
    {
      component: 'InputNumber',
      fieldName: 'totalProgress',
      label: '总页数/总进度(%)',
      componentProps: {
        min: 0,
      },
      defaultValue: 0,
    },
    {
      component: 'Input',
      fieldName: 'coverImgUrl',
      label: '封面图片链接',
      dependencies: {
        show: () => false,
        triggerFields: ['coverImgUrl'],
      },
    },
    {
      component: 'Input',
      fieldName: 'fileId',
      label: '封面图片文件ID',
      dependencies: {
        show: () => false,
        triggerFields: ['fileId'],
      },
    },
    {
      fieldName: 'finishDate',
      label: '读完日期',
      component: 'DatePicker',
      componentProps: {
        placeholder: '请选择读完日期',
        showTime: false,
        valueFormat: 'YYYY-MM-DD',
        style: { width: '100%' },
      },
      dependencies: {
        show: (values) => values.status === PROGRESS_STATUS.COMPLETED,
        triggerFields: ['status'],
      },
    },
    {
      component: 'Textarea',
      fieldName: 'remark',
      label: '书评',
      formItemClass: 'app-form-full',
      componentProps: {
        rows: 2,
      },
    },
  ],
  showDefaultActions: false,
});

const previewImg = ref<string>('');
const retryCoverWorkId = ref<null | string>(null);
const retrying = ref(false);
async function retryCover() {
  const id = retryCoverWorkId.value;
  if (!id || retrying.value) return;
  retrying.value = true;
  try {
    const path = await retryWorkCover(id);
    const preview = await fetchAuthImageUrl(path);
    if (retryCoverWorkId.value === id) {
      previewImg.value = preview;
      retryCoverWorkId.value = null;
    }
  } finally {
    retrying.value = false;
  }
}
const doubanUrl = ref<string>('');

watch(
  () => props.values,
  (newVal) => {
    retryCoverWorkId.value = newVal?.retryCoverWorkId || null;
    if (newVal) {
      formApi.setValues(newVal);
      previewImg.value = '';
      const image = newVal.fileId || newVal.coverImgUrl;
      if (image) {
        fetchAuthImageUrl(image).then((url) => {
          if (props.values === newVal) previewImg.value = url;
        }).catch(() => {});
      }
      doubanUrl.value = newVal.url || '';
    } else {
      formApi.resetForm();
      previewImg.value = '';
      doubanUrl.value = '';
    }
  },
  { immediate: true },
);

const submitLoading = ref(false);
const parseLoading = ref(false);
const uploadLoading = ref(false);

const handleParseDouban = async () => {
  if (!doubanUrl.value) {
    message.warning('请先粘贴豆瓣链接');
    return;
  }
  try {
    parseLoading.value = true;
    const res = await ReadRecordApi.parseDouban(doubanUrl.value);
    if (res) {
      // 将获取到的信息回填到表单中
      const parsedValues: Record<string, any> = {};
      if (res.title) parsedValues.title = res.title;
      if (res.author) parsedValues.author = res.author;
      parsedValues.coverImgUrl = res.coverImgUrl || null;
      const selectedFile = (await formApi.getValues()).fileId || res.fileId || null;
      parsedValues.fileId = selectedFile;
      retryCoverWorkId.value = res.retryCoverWorkId;
      if (selectedFile) {
        previewImg.value = await fetchAuthImageUrl(selectedFile);
      } else if (res.coverImgUrl) {
        previewImg.value = await fetchAuthImageUrl(res.coverImgUrl).catch(() => '');
      } else {
        previewImg.value = '';
      }
      if (res.totalProgress) parsedValues.totalProgress = res.totalProgress;

      // 自动将链接填入表单的 url 字段
      parsedValues.url = doubanUrl.value;

      if (Object.keys(parsedValues).length > 0) {
        formApi.setValues(parsedValues);
      } else {
        message.warning('未能提取到有效信息');
      }
    }
  } catch (error) {
    console.error('解析豆瓣链接失败:', error);
    message.error('解析失败，请检查链接或稍后重试');
  } finally {
    parseLoading.value = false;
  }
};

const handleUploadCover = async ({ file, onSuccess, onError }: any) => {
  try {
    uploadLoading.value = true;
    const res = await ReadRecordApi.uploadCover(file as File);
    if (res) {
      formApi.setValues({ coverImgUrl: '', fileId: res.id });
      previewImg.value = await fetchAuthImageUrl(res.id);
      message.success('上传封面成功');
      onSuccess?.(res, file);
    }
  } catch (error) {
    message.error('上传封面失败');
    onError?.(error);
  } finally {
    uploadLoading.value = false;
  }
};

const handlePaste = async (e: ClipboardEvent) => {
  const items = e.clipboardData?.items;
  if (!items) return;

  for (const item of items) {
    if (item.type.includes('image')) {
      const file = item.getAsFile();
      if (file) {
        e.preventDefault();
        // Upload the pasted file
        await handleUploadCover({ file });
        break;
      }
    }
  }
};

const onSubmit = async () => {
  try {
    const { valid } = await formApi.validate();
    if (!valid) return;

    submitLoading.value = true;
    const values = await formApi.getValues();
    delete values.coverImgUrl;

    // 兜底逻辑：不管用户是否点击了解析，都以 UI 上的豆瓣链接为准
    values.url = doubanUrl.value;

    if (props.values?.id) {
      await ReadRecordApi.update({ ...values, id: props.values.id } as any);
    } else {
      await ReadRecordApi.save(values as any);
      message.success('添加成功');
    }
    emit('table-reload', values.status);
    emit('close');
  } catch (error) {
    console.error(error);
  } finally {
    submitLoading.value = false;
  }
};

const handleDelete = async () => {
  if (!props.values?.id) return;
  try {
    await ReadRecordApi.remove(props.values.id);
    message.success('删除成功');
    emit('table-reload', props.values.status);
    emit('close');
  } catch (error) {
    console.error(error);
  }
};
</script>

<template>
  <div @paste="handlePaste">
    <div
      class="mb-5 rounded-xl border border-gray-200/80 bg-gray-50/70 p-3.5 dark:border-gray-700 dark:bg-gray-800/40"
    >
      <div class="flex flex-col gap-4 sm:flex-row">
        <div class="flex shrink-0 justify-center sm:block">
          <Upload
            accept="image/*"
            :show-upload-list="false"
            :custom-request="handleUploadCover"
          >
            <div
              class="group relative flex h-28 w-20 cursor-pointer items-center justify-center overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-900"
            >
              <img
                v-if="previewImg"
                :src="previewImg"
                alt="阅读封面"
                class="h-full w-full object-cover"
                referrerpolicy="no-referrer"
              />
              <div v-else class="flex flex-col items-center text-gray-400">
                <IconifyIcon icon="lucide:image-plus" class="mb-1.5 text-2xl" />
                <span class="text-[11px]">上传封面</span>
                <div class="mt-1.5 flex flex-col items-center gap-1">
                  <kbd
                    class="rounded border border-gray-200 bg-gray-50 px-1 py-0.5 font-sans text-[8px] leading-none text-gray-500 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-400"
                  >
                    Ctrl + V
                  </kbd>
                  <span class="text-[9px] leading-none">粘贴封面</span>
                </div>
              </div>
              <div
                v-if="previewImg"
                class="absolute inset-x-0 bottom-0 bg-black/55 py-1 text-center text-[11px] text-white transition-opacity"
                :class="[
                  uploadLoading
                    ? 'opacity-100'
                    : 'opacity-0 group-hover:opacity-100',
                ]"
              >
                {{ uploadLoading ? '上传中' : '更换' }}
              </div>
            </div>
          </Upload>
          <Button v-if="retryCoverWorkId && !previewImg" type="link" size="small" :loading="retrying" @click="retryCover">重试封面</Button>
        </div>

        <div class="min-w-0 flex-1 self-center">
          <div class="mb-2 flex items-center gap-2">
            <span class="text-sm font-medium text-gray-700 dark:text-gray-200">
              豆瓣链接
            </span>
            <Tooltip
              title="支持豆瓣网页条目链接和 App 分享链接，解析后可自动填写名称、作者和封面"
            >
              <IconifyIcon
                icon="lucide:circle-help"
                class="cursor-help text-sm text-gray-400"
              />
            </Tooltip>
          </div>

          <div class="flex items-center gap-2">
            <div class="min-w-0 flex-1">
              <Input
                v-model:value="doubanUrl"
                placeholder="粘贴豆瓣链接"
                allow-clear
                size="small"
              />
            </div>
            <Button
              type="link"
              size="small"
              :loading="parseLoading"
              @click="handleParseDouban"
            >
              解析
            </Button>
          </div>
        </div>
      </div>
    </div>

    <div v-if="values?.publication || values?.rating || values?.markedDate" class="mb-3 space-y-1 text-sm text-muted-foreground">
      <p v-if="values.publication">出版信息 · {{ values.publication }}</p>
      <p v-if="values.rating">个人评分 · {{ values.rating }}/5</p>
      <p v-if="values.markedDate">豆瓣标记日期 · {{ values.markedDate }}</p>
    </div>
    <Form />

    <AppModalFooter
      :confirm-loading="submitLoading"
      :busy="uploadLoading || parseLoading"
      @cancel="$emit('close')"
      @confirm="onSubmit"
    >
      <template #leading>
        <AppModalDelete
          v-if="props.values?.id"
          :disabled="submitLoading || uploadLoading"
          :action="handleDelete"
        />
      </template>
    </AppModalFooter>
  </div>
</template>
