<script setup lang="ts">
import type {
  CategoryVO,
  WardrobeItemReq,
  WardrobeItemVO,
} from '#/api/wardrobe';

import { computed, ref, watch } from 'vue';

import {
  DatePicker,
  Form,
  FormItem,
  Input,
  InputNumber,
  Select,
  SelectOption,
  Space,
} from 'ant-design-vue';
import dayjs from 'dayjs';

import { uploadWardrobePhoto } from '#/api/wardrobe';
import { AppModal as Modal } from '#/components/app-modal';
import ImageUpload from '#/components/ImageUpload.vue';

const props = defineProps<{
  categories: CategoryVO[];
  item?: null | WardrobeItemVO;
  saving: boolean;
  visible: boolean;
}>();

const emit = defineEmits<{
  save: [data: WardrobeItemReq];
  'update:visible': [value: boolean];
}>();

const formRef = ref();
const validating = ref(false);

const formData = ref<WardrobeItemReq>({
  name: '',
  categoryId: undefined,
  color: '',
  brand: '',
  season: [],
  purchaseDate: undefined,
  purchasePrice: undefined,
  fileId: undefined,
  size: '',
  remark: '',
});

const flatCategories = computed(() => {
  const result: { id: string; name: string; parentId?: string }[] = [];
  const flatten = (cats: CategoryVO[], prefix = '') => {
    for (const cat of cats) {
      result.push({
        id: cat.id!,
        name: prefix + cat.name,
        parentId: cat.parentId,
      });
      if (cat.children?.length) {
        flatten(cat.children, `${prefix}  `);
      }
    }
  };
  flatten(props.categories);
  return result;
});

const isEdit = computed(() => !!props.item?.id);

const title = computed(() => (isEdit.value ? '编辑衣物' : '添加衣物'));

const purchaseDateModel = computed({
  get: () =>
    formData.value.purchaseDate
      ? dayjs(formData.value.purchaseDate)
      : undefined,
  set: (val) => {
    formData.value.purchaseDate = val ? val.format('YYYY-MM-DD') : undefined;
  },
});

const seasons = ['春', '夏', '秋', '冬'];

watch(
  () => props.visible,
  (val) => {
    if (val) {
      if (props.item) {
        formData.value = {
          id: props.item.id,
          name: props.item.name,
          categoryId: props.item.categoryId,
          color: props.item.color,
          brand: props.item.brand,
          season: [...(props.item.season || [])],
          purchaseDate: props.item.purchaseDate,
          purchasePrice: props.item.purchasePrice,
          fileId: props.item.fileId,
          size: props.item.size,
          remark: props.item.remark,
        };
      } else {
        formData.value = {
          name: '',
          categoryId: undefined,
          color: '',
          brand: '',
          season: [],
          purchaseDate: undefined,
          purchasePrice: undefined,
          fileId: undefined,
          size: '',
          remark: '',
        };
      }
    }
  },
);

const handleClose = () => {
  emit('update:visible', false);
};

const handleSubmit = async () => {
  if (props.saving || validating.value) return;
  validating.value = true;
  try {
    await formRef.value.validate();
    emit('save', { ...formData.value });
  } catch {
    // 表单已提示验证错误。
  } finally {
    validating.value = false;
  }
};
</script>

<template>
  <Modal
    :open="visible"
    :title="title"
    :width="560"
    :confirm-loading="saving"
    :busy="validating"
    :ok-text="isEdit ? '更新' : '添加'"
    @cancel="handleClose"
    @ok="handleSubmit"
  >
    <Form ref="formRef" :model="formData" layout="vertical">
      <FormItem
        label="名称"
        name="name"
        required
        :rules="[{ required: true, message: '请输入衣物名称' }]"
      >
        <Input v-model:value="formData.name" placeholder="请输入衣物名称" />
      </FormItem>

      <FormItem label="分类" name="categoryId">
        <Select v-model:value="formData.categoryId" placeholder="请选择分类">
          <SelectOption
            v-for="cat in flatCategories"
            :key="cat.id"
            :value="cat.id"
          >
            {{ cat.name }}
          </SelectOption>
        </Select>
      </FormItem>

      <Space>
        <FormItem label="颜色" name="color">
          <Input v-model:value="formData.color" placeholder="如: 黑色" />
        </FormItem>
        <FormItem label="品牌" name="brand">
          <Input v-model:value="formData.brand" placeholder="如: Nike" />
        </FormItem>
      </Space>

      <Space>
        <FormItem label="尺码" name="size">
          <Input v-model:value="formData.size" placeholder="如: M, 42" />
        </FormItem>
        <FormItem label="购入价" name="purchasePrice">
          <InputNumber
            v-model:value="formData.purchasePrice"
            :min="0"
            :precision="2"
            placeholder="0.00"
            style="width: 100%"
          />
        </FormItem>
      </Space>

      <FormItem label="适用季节" name="season">
        <Select
          v-model:value="formData.season"
          mode="multiple"
          placeholder="请选择季节"
        >
          <SelectOption v-for="s in seasons" :key="s" :value="s">
            {{ s }}
          </SelectOption>
        </Select>
      </FormItem>

      <FormItem label="购买日期" name="purchaseDate">
        <DatePicker
          v-model:value="purchaseDateModel"
          value-format="YYYY-MM-DD"
          style="width: 100%"
        />
      </FormItem>

      <FormItem label="照片" name="fileId">
        <ImageUpload
          v-model:file-id="formData.fileId"
          :upload-fn="uploadWardrobePhoto"
        />
      </FormItem>

      <FormItem label="备注" name="remark">
        <Input.TextArea
          v-model:value="formData.remark"
          :rows="3"
          placeholder="备注信息"
        />
      </FormItem>
    </Form>
  </Modal>
</template>
