<script lang="ts" setup>
import type { ApiRequests } from '#/api/payload';

import { onMounted, ref, watch } from 'vue';

import dayjs from 'dayjs';

import { useAppForm, z } from '#/adapter/form';
import { add, update } from '#/api/core/exerciseRecord';
import { getByDictType } from '#/api/core/userDictType';
import { AppModalFooter } from '#/components/app-modal';

const props = defineProps<{
  values: any;
}>();

const emit = defineEmits(['table-reload', 'close']);

const exerciseTypeOptions = ref<Array<{ label: string; value: string }>>([]);

// 加载运动类型数据
const loadExerciseTypes = async () => {
  try {
    const res = await getByDictType('exercise_type');
    exerciseTypeOptions.value = res.dictDetailList.map((item: any) => ({
      label: item.dictLabel || item.label,
      value: String(item.id),
    }));
  } catch (error) {
    console.error('加载运动类型失败:', error);
  }
};

// 监听 values 变化
onMounted(() => {
  loadExerciseTypes();
});

const [Form, formApi] = useAppForm({
  schema: [
    {
      component: 'Input',
      fieldName: 'id',
      label: '主键',
      disabled: true,
      dependencies: {
        triggerFields: ['id'],
        show: false,
      },
    },
    {
      component: 'Select',
      componentProps: {
        placeholder: '请选择',
        options: exerciseTypeOptions,
        showSearch: true, // 支持输入查询
        optionFilterProp: 'label', // 按标签过滤
        style: { width: '100%' },
        fieldNames: { label: 'label', value: 'value' },
      },
      fieldName: 'exerciseTypeId',
      label: '类型',
      rules: 'selectRequired',
    },
    {
      component: 'DatePicker',
      componentProps: {
        placeholder: '请选择日期',
        format: 'YYYY-MM-DD',
        valueFormat: 'YYYY-MM-DD',
        style: { width: '100%' },
      },
      fieldName: 'exerciseDate',
      label: '日期',
      rules: 'required',
      defaultValue: dayjs().format('YYYY-MM-DD'),
    },
    {
      component: 'InputNumber',
      componentProps: {
        placeholder: '请输入',
        min: 0,
        precision: 0,
        style: { width: '100%' },
      },
      fieldName: 'exerciseCount',
      label: '运动数量',
      rules: z.number().int('请输入整数').min(0, '数量不能为负数').nullish(),
    },
    {
      component: 'Input',
      componentProps: {
        placeholder: '请输入',
        rows: 4,
        maxLength: 200,
        showCount: true,
      },
      fieldName: 'description',
      label: '备注',
    },
  ],
  showDefaultActions: false,
});

// 监听 props.values 变化，实时更新表单数据
watch(
  () => props.values,
  (newValues) => {
    if (newValues) {
      const values = { ...newValues };
      // 如果没有日期，默认为当天
      if (!values.exerciseDate) {
        values.exerciseDate = dayjs().format('YYYY-MM-DD');
      }
      formApi.setValues(values);
    }
  },
  { deep: true, immediate: true },
);

// 提交表单
const saving = ref(false);
const handleSubmit = async () => {
  if (saving.value) return;
  saving.value = true;
  try {
    const { valid } = await formApi.validate();
    if (!valid) return;
    const formData =
      await formApi.getValues<ApiRequests['ExerciseRecordCreateReq']>();
    let res;
    if (props.values && props.values.id) {
      const previous = props.values;
      const patch: ApiRequests['ExerciseRecordUpdateReq'] = {};
      if (formData.exerciseTypeId !== previous.exerciseTypeId) {
        patch.exerciseTypeId = formData.exerciseTypeId;
      }
      if (formData.exerciseDate !== previous.exerciseDate) {
        patch.exerciseDate = formData.exerciseDate;
      }
      if ((formData.exerciseCount ?? 0) !== previous.exerciseCount) {
        patch.exerciseCount = formData.exerciseCount ?? 0;
      }
      if ((formData.description || null) !== (previous.description || null)) {
        patch.description = formData.description || null;
      }
      res = await update({ ...patch, id: previous.id });
    } else {
      // 新增模式
      res = await add(formData);
    }
    if (res) {
      emit('table-reload');
      emit('close');
    }
  } catch (error) {
    console.error('提交表单失败:', error);
  } finally {
    saving.value = false;
  }
};
</script>

<template>
  <div>
    <Form />

    <AppModalFooter
      :confirm-loading="saving"
      @cancel="$emit('close')"
      @confirm="handleSubmit"
    />
  </div>
</template>
