<script setup lang="ts">
import type { WardrobeCategorySaveReq } from '#/api/payload';
import type { CategoryVO } from '#/api/wardrobe';

import type { CategoryDraft } from './category-edit';

import { computed, ref } from 'vue';

import { IconifyIcon } from '@vben/icons';

import { Form, FormItem, Input, InputNumber, Select } from 'ant-design-vue';

import { saveCategory, updateCategory } from '#/api/wardrobe';
import { AppModal } from '#/components/app-modal';

import { categoryChanges } from './category-edit';
import { categoryIcon, wardrobeIcons } from './category-icons';
import CategoryArt from './CategoryArt.vue';

const props = defineProps<{
  original?: CategoryVO;
  parentId: string;
  parents: CategoryVO[];
}>();
const emit = defineEmits<{
  close: [];
  saved: [changes: WardrobeCategorySaveReq];
}>();
const draft = ref<CategoryDraft>({
  icon: props.original?.icon ?? '',
  name: props.original?.name ?? '',
  parentId: props.parentId,
  sortOrder: props.original?.sortOrder ?? 0,
});
const saving = ref(false);
const error = ref('');
const parent = computed(() =>
  props.parents.find((row) => row.id === draft.value.parentId),
);
const parentOptions = computed(() => [
  { value: '', label: '无' },
  ...props.parents
    .filter((row) => row.id !== props.original?.id)
    .map((row) => ({ value: row.id, label: row.name })),
]);
const iconOptions = computed(() => {
  const options = [{ value: '', label: '无', keywords: '无' }, ...wardrobeIcons];
  const icon = props.original?.icon;
  if (icon && !options.some((item) => item.value === icon)) {
    options.push({ value: icon, label: icon, keywords: icon.toLowerCase() });
  }
  return options;
});

function setSortOrder(value: null | number | string) {
  draft.value.sortOrder = typeof value === 'number' ? value : null;
}

async function save() {
  if (saving.value || props.original?.preset) return;
  let changes: WardrobeCategorySaveReq;
  try {
    changes = categoryChanges(draft.value, props.original);
    if (draft.value.parentId && !parent.value) {
      throw new Error('请重新选择父分类');
    }
  } catch (reason) {
    error.value = reason instanceof Error ? reason.message : '请检查分类信息';
    return;
  }
  error.value = '';
  saving.value = true;
  try {
    if (props.original) await updateCategory(props.original.id, changes);
    else await saveCategory(changes);
    emit('saved', changes);
  } catch {
    // 请求客户端已提示，保留表单供重试。
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <AppModal
    v-if="original?.preset"
    open
    title="衣橱分类详情"
    :width="400"
    :footer="null"
    @cancel="emit('close')"
  >
    <div class="mb-5 flex items-center gap-3">
      <CategoryArt :row="original" class="size-12" />
      <strong class="break-all">{{ original.name }}</strong>
    </div>
    <dl class="grid grid-cols-[auto_1fr] items-center gap-4">
      <dt class="text-muted-foreground">父分类</dt>
      <dd class="flex items-center justify-end gap-2 break-all">
        <CategoryArt v-if="parent" :row="parent" class="size-6" />
        {{ parent?.name ?? '无' }}
      </dd>
      <dt class="text-muted-foreground">排序</dt>
      <dd class="text-right">{{ original.sortOrder }}</dd>
      <dt class="text-muted-foreground">来源</dt>
      <dd class="text-right">系统预设</dd>
    </dl>
  </AppModal>
  <AppModal
    v-else
    open
    :title="original ? '编辑' : '新增'"
    :width="460"
    :confirm-loading="saving"
    @cancel="emit('close')"
    @ok="save"
  >
    <Form layout="vertical" :model="draft" :disabled="saving">
      <FormItem label="名称" required name="name">
        <Input v-model:value="draft.name" :maxlength="50" />
      </FormItem>
      <FormItem label="图标" name="icon">
        <Select
          v-model:value="draft.icon"
          show-search
          :options="iconOptions"
          option-filter-prop="keywords"
        >
          <template #option="{ label, value }">
            <span class="flex items-center gap-2">
              <IconifyIcon v-if="value" :icon="categoryIcon(value)" class="size-5" />
              {{ label }}
            </span>
          </template>
        </Select>
      </FormItem>
      <div class="grid grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-3">
        <FormItem label="父分类" name="parentId" class="min-w-0">
          <Select
            v-model:value="draft.parentId"
            :disabled="saving || !!original?.children.length"
            show-search
            option-filter-prop="label"
            :options="parentOptions"
          />
        </FormItem>
        <FormItem label="排序" name="sortOrder" class="min-w-0">
          <InputNumber
            :value="draft.sortOrder ?? undefined"
            class="!w-full"
            :min="-2147483648"
            :max="2147483647"
            :precision="0"
            @update:value="setSortOrder"
          />
        </FormItem>
      </div>
      <p v-if="error" role="alert" class="text-destructive">{{ error }}</p>
    </Form>
  </AppModal>
</template>
