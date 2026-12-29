<script setup lang="ts">
import type { WardrobeItemSaveReq } from '#/api/payload';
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
} from 'ant-design-vue';

import { AppModal as Modal } from '#/components/app-modal';
import ItemPreferences from '#/components/ItemPreferences.vue';
import { itemRating } from '#/constants/item-rating';

import CategorySelect from './CategorySelect.vue';
import { trackItemChanges } from './item-edit';
import { wardrobeStatuses } from './item-status';
import ItemPhoto from './ItemPhoto.vue';

const props = defineProps<{
  categories: CategoryVO[];
  item?: null | WardrobeItemVO;
  save: (data: WardrobeItemSaveReq, id?: string) => Promise<boolean>;
  saving: boolean;
  visible: boolean;
}>();

const emit = defineEmits<{
  'update:visible': [value: boolean];
}>();

const photo = ref<InstanceType<typeof ItemPhoto>>();
const formRef = ref();
const validating = ref(false);
let changes: ReturnType<typeof trackItemChanges> | undefined;

const formData = ref<WardrobeItemReq>({
  name: '',
  rating: itemRating.unrated,
  isPinned: 0,
  status: '1',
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

const isEdit = computed(() => !!props.item?.id);

const title = computed(() => (isEdit.value ? '编辑' : '新增'));

const seasons = ['春', '夏', '秋', '冬'];

watch(
  [() => props.visible, () => props.item?.id],
  ([val]) => {
    changes = undefined;
    if (val) {
      if (props.item) {
        formData.value = {
          id: props.item.id,
          name: props.item.name,
          rating: props.item.rating,
          isPinned: props.item.isPinned,
          status: props.item.status,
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
        changes = trackItemChanges(formData.value);
      } else {
        formData.value = {
          name: '',
          rating: itemRating.unrated,
          isPinned: 0,
          status: '1',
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
  { immediate: true },
);

const handleClose = () => {
  if (photo.value?.closeOverlay()) return;
  emit('update:visible', false);
};

const handleSubmit = async () => {
  if (props.saving || validating.value || photo.value?.blocked) return;
  const draft = formData.value;
  validating.value = true;
  try {
    await formRef.value.validate();
    const editor = photo.value;
    if (!props.visible || draft !== formData.value || !editor || editor.blocked)
      return;
    if (draft.id) {
      if (!changes) return;
      const patch = changes(draft);
      if (Object.keys(patch).length === 0) return handleClose();
      await editor.commit(() => props.save(patch, draft.id));
    } else {
      await editor.commit(() => props.save({ ...draft }));
    }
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
    :ok-button-props="{ disabled: photo?.blocked }"
    :ok-text="isEdit ? '更新' : '新增'"
    @cancel="handleClose"
    @ok="handleSubmit"
  >
    <Form
      ref="formRef"
      :model="formData"
      layout="vertical"
      class="wardrobe-form"
    >
      <div class="grid grid-cols-2 gap-3">
        <FormItem
          label="名称"
          name="name"
          required
          :rules="[{ required: true, message: '请输入衣物名称' }]"
        >
          <Input v-model:value="formData.name" />
        </FormItem>
        <FormItem label="分类" name="categoryId">
          <CategorySelect
            v-model:value="formData.categoryId"
            allow-clear
            :categories="categories"
            placeholder="请选择分类"
          />
        </FormItem>
      </div>

      <ItemPreferences
        v-model:is-pinned="formData.isPinned"
        v-model:rating="formData.rating"
      />

      <div class="grid grid-cols-3 gap-3">
        <FormItem label="状态" name="status">
          <Select v-model:value="formData.status" :options="wardrobeStatuses" />
        </FormItem>
        <FormItem label="颜色" name="color">
          <Input v-model:value="formData.color" placeholder="如: 黑色" />
        </FormItem>
        <FormItem label="品牌" name="brand">
          <Input v-model:value="formData.brand" placeholder="如: Nike" />
        </FormItem>
      </div>

      <div class="grid grid-cols-2 gap-3">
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
      </div>

      <div class="grid grid-cols-2 gap-3">
        <FormItem label="季节" name="season">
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
            v-model:value="formData.purchaseDate"
            value-format="YYYY-MM-DD"
            style="width: 100%"
          />
        </FormItem>
      </div>

      <div class="grid gap-3 min-[460px]:grid-cols-2">
        <FormItem label="照片" name="fileId">
          <ItemPhoto
            v-if="visible"
            :key="item?.id"
            ref="photo"
            v-model:file-id="formData.fileId"
            :disabled="saving || validating"
          />
        </FormItem>
        <FormItem label="备注" name="remark">
          <Input.TextArea v-model:value="formData.remark" :rows="3" />
        </FormItem>
      </div>
    </Form>
  </Modal>
</template>
<style scoped>
.wardrobe-form :deep(.ant-form-item) {
  margin-bottom: 10px;
}
</style>
