<script setup lang="ts">
import type { CategoryVO } from '#/api/wardrobe';

import { computed, ref } from 'vue';

import { CloseCircleFilled, DownOutlined } from '@ant-design/icons-vue';

import { categoryPaths } from '../outfits/engine/model';
import CategoryPicker from './CategoryPicker.vue';

const props = defineProps<{
  allowClear?: boolean;
  categories: CategoryVO[];
  placeholder: string;
}>();
const value = defineModel<string>('value');
const open = ref(false);
const paths = computed(() => categoryPaths(props.categories));
const selected = computed(() => paths.value.get(value.value ?? '')?.path);

function choose(id: string) {
  value.value = id === value.value ? undefined : id;
  open.value = false;
}
</script>

<template>
  <div
    class="category-field flex min-w-0 items-center rounded-md border border-border bg-card"
  >
    <button
      type="button"
      :aria-label="placeholder"
      :aria-expanded="open"
      aria-haspopup="dialog"
      class="flex min-w-0 flex-1 items-center gap-2 px-3 text-left"
      @click="open = true"
    >
      <span
        :title="selected"
        class="flex-1 truncate"
        :class="{ 'text-muted-foreground': !selected }"
      >
        {{ selected || placeholder }}
      </span>
      <DownOutlined
        v-if="!allowClear || !value"
        class="text-xs text-muted-foreground"
      />
    </button>
    <button
      v-if="allowClear && value"
      type="button"
      aria-label="清除分类"
      class="w-8 shrink-0 text-muted-foreground hover:text-foreground"
      @click="value = undefined"
    >
      <CloseCircleFilled />
    </button>
    <CategoryPicker
      v-if="open"
      :categories="categories"
      :selected-id="value"
      :selection="selected"
      @choose="choose"
      @close="open = false"
    />
  </div>
</template>

<style scoped>
.category-field {
  height: 32px;
}

.category-field > button {
  height: 100%;
}

.category-field:hover,
.category-field:focus-within {
  border-color: hsl(var(--primary));
}

:global(.wardrobe-form .category-field) {
  height: 40px;
  border-radius: 10px;
  background: hsl(var(--background) / 50%);
}
</style>
