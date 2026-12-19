<script lang="ts" setup>
import { computed, onMounted, ref, toRaw, watch } from 'vue';

import { message } from 'ant-design-vue';

import { useAppForm } from '#/adapter/form';
import { getByDictType } from '#/api/core/common';
import {
  createEventRecord,
  deleteEventRecord,
  updateEventRecord,
  uploadEventRecordAttachment,
} from '#/api/core/event-record';
import { AppModalDelete, AppModalFooter } from '#/components/app-modal';
import ImageUpload from '#/components/ImageUpload.vue';

defineOptions({
  name: 'EventRecordForm',
});

const props = defineProps<{
  values?: any;
}>();

const emit = defineEmits(['tableReload', 'close', 'busyChange']);
const saving = ref(false);
const deleting = ref(false);
const dictLoading = ref(false);
const busy = computed(() => saving.value || deleting.value);

watch(busy, (value) => emit('busyChange', value), { flush: 'sync' });

const tableReload = () => {
  emit('tableReload');
};

const handleClose = () => {
  emit('close');
};

const dictOptions = ref<Array<{ label: string; value: string }>>([]);

async function loadDictOptions() {
  dictLoading.value = true;
  try {
    const res = await getByDictType('event_type');
    dictOptions.value = res.dictDetailList;
  } catch (error) {
    console.error('加载字典选项失败:', error);
  } finally {
    dictLoading.value = false;
  }
}

const [Form, formApi] = useAppForm({
  layout: 'vertical',
  columns: 2,
  schema: [
    {
      component: 'Input',
      fieldName: 'title',
      formItemClass: 'app-form-full',
      label: '名称',
      rules: 'required',
    },
    {
      component: 'Select',
      componentProps: () => ({
        placeholder: '请选择',
        options: dictOptions.value,
        loading: dictLoading.value,
        showSearch: true,
        optionFilterProp: 'label',
        style: { width: '100%' },
      }),
      fieldName: 'eventType',
      label: '类型',
    },
    {
      component: 'Input',
      componentProps: { placeholder: '演出者、主讲人或嘉宾' },
      fieldName: 'participants',
      label: '参与人',
    },
    {
      component: 'DatePicker',
      componentProps: {
        placeholder: '选择日期',
        format: 'YYYY-MM-DD',
        valueFormat: 'YYYY-MM-DD',
        style: { width: '100%' },
      },
      fieldName: 'eventDate',
      label: '日期',
    },
    {
      component: 'Input',
      componentProps: {
        placeholder: '0.00',
        prefix: '¥',
        inputmode: 'decimal',
      },
      fieldName: 'ticketPrice',
      label: '票价或报名费',
    },
    {
      component: 'Input',
      componentProps: { placeholder: '所在城市' },
      fieldName: 'city',
      label: '城市',
    },
    {
      component: 'Input',
      componentProps: { placeholder: '场馆或详细地点' },
      fieldName: 'venue',
      label: '地点',
      rules: 'required',
    },
  ],
  showDefaultActions: false,
  handleSubmit: () => handleSubmit(),
});

const fileId = ref<null | string>(null);

const syncFileId = (values: any) => {
  const files = values?.files || [];
  fileId.value = files.length > 0 ? String(files[0].id) : null;
};

watch(
  () => props.values,
  (newValues) => {
    if (newValues) {
      formApi.setValues(newValues);
    }
    syncFileId(newValues);
  },
  { immediate: true },
);

onMounted(async () => {
  await loadDictOptions();
  if (props.values) {
    formApi.setValues(props.values);
    syncFileId(props.values);
  }
});

const handleSubmit = async () => {
  if (busy.value) return;
  saving.value = true;
  try {
    const { valid } = await formApi.validate();
    if (!valid) return;
    const formData = await formApi.getValues();
    const payload = {
      ...toRaw(formData),
      fileIds: fileId.value ? [fileId.value] : [],
    };
    if (props.values?.id) {
      const original = props.values;
      const changes: Record<string, any> = {};
      for (const key of ['title', 'venue', 'eventDate', 'eventType', 'city', 'ticketPrice']) {
        if (formData[key] === undefined) continue;
        if (formData[key] == null || formData[key] === '') {
          message.warning('请填写名称、类型、日期、城市、地点和票价');
          return;
        }
        if (String(formData[key]) !== String(original[key])) {
          changes[key] = formData[key];
        }
      }
      if (
        formData.participants !== undefined &&
        (formData.participants || null) !== (original.participants || null)
      ) {
        changes.participants = formData.participants || null;
      }
      const oldFiles = (original.files ?? []).map((file: { id: string }) => file.id);
      if ((oldFiles[0] ?? null) !== fileId.value) {
        changes.fileIds = [...payload.fileIds, ...oldFiles.slice(1)];
      }
      await updateEventRecord({ ...changes, id: original.id });
    } else {
      await createEventRecord(payload);
    }
    tableReload();
    saving.value = false;
    handleClose();
  } catch (error) {
    console.error('保存失败:', error);
  } finally {
    saving.value = false;
  }
};

const handleCancel = () => {
  formApi.resetForm();
  handleClose();
};

const handleDelete = async () => {
  if (!props.values?.id || busy.value) return;
  deleting.value = true;
  try {
    await deleteEventRecord(props.values.id);
    message.success('删除成功');
    deleting.value = false;
    tableReload();
    handleClose();
  } catch (error) {
    console.error('删除失败:', error);
  } finally {
    deleting.value = false;
  }
};
</script>
<template>
  <div class="event-record-editor">
    <div :aria-busy="busy">
      <Form />
      <div class="event-record-cover">
        <div class="event-record-cover-label">封面图片</div>
        <ImageUpload
          v-model:file-id="fileId"
          :upload-fn="uploadEventRecordAttachment"
          hint=""
        />
      </div>
    </div>
    <AppModalFooter
      :busy="deleting"
      :confirm-loading="saving"
      @cancel="handleCancel"
      @confirm="handleSubmit"
    >
      <template #leading>
        <AppModalDelete
          v-if="props.values?.id"
          :loading="deleting"
          :disabled="saving"
          title="确定删除这条活动记录吗？"
          :action="handleDelete"
        />
      </template>
    </AppModalFooter>
  </div>
</template>

<style scoped>
.event-record-cover {
  display: flex;
  align-items: center;
  gap: 20px;
  margin-top: 22px;
}

.event-record-cover-label {
  color: hsl(var(--muted-foreground));
  font-size: 12px;
  font-weight: 500;
}

.event-record-cover :deep(.ant-upload-list) {
  line-height: 0;
}

.event-record-cover :deep(.ant-upload-select),
.event-record-cover :deep(.ant-upload-list-item-container) {
  width: 96px !important;
  height: 144px !important;
  margin: 0 !important;
  border-radius: 10px !important;
}

.event-record-cover :deep(.ant-upload-list-item) {
  padding: 4px;
  border-radius: 10px;
}

.event-record-cover :deep(.ant-upload-list-item-thumbnail img) {
  object-fit: cover;
  border-radius: 6px;
}
</style>
