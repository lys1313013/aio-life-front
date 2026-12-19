<script setup lang="ts">
import type { CategoryVO } from '#/api/wardrobe';

import { computed } from 'vue';

import { TreeSelect } from 'ant-design-vue';

const props = defineProps<{
  categories: CategoryVO[];
  placeholder: string;
}>();
const value = defineModel<string>('value');

// 父级本身可选。搜索和选中后都显示完整路径，区分不同组里的同名子类。
const options = computed(() =>
  props.categories.map((parent) => ({
    title: parent.name,
    value: parent.id,
    children: parent.children?.map((child) => ({
      title: `${parent.name} / ${child.name}`,
      value: child.id,
    })),
  })),
);
</script>

<template>
  <TreeSelect
    v-model:value="value"
    :aria-label="placeholder"
    :placeholder="placeholder"
    :tree-data="options"
    show-search
    tree-node-filter-prop="title"
  />
</template>
