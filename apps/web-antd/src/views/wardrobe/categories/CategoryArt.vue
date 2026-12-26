<script setup lang="ts">
import type { CategoryVO } from '#/api/wardrobe';

import { computed } from 'vue';

import { IconifyIcon } from '@vben/icons';

import { categoryIcon } from './category-icons';
import { garmentPreview } from './garment-art';

const props = defineProps<{
  row: Pick<CategoryVO, 'icon' | 'name' | 'parentId' | 'preset'>;
}>();
const preview = computed(() => {
  const { icon, name, parentId, preset } = props.row;
  return preset ? garmentPreview(name, icon, !parentId) : '';
});
</script>

<template>
  <img v-if="preview" :src="preview" alt="" class="shrink-0 object-contain" />
  <span
    v-else-if="row.icon || row.preset"
    class="grid shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"
    aria-hidden="true"
  >
    <IconifyIcon class="size-3/5" :icon="categoryIcon(row.icon)" />
  </span>
</template>
