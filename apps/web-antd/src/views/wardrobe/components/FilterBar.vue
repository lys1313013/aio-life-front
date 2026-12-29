<script setup lang="ts">
import type { CategoryVO, WardrobeSort } from '#/api/wardrobe';

import { computed, ref, watch } from 'vue';

import { SearchOutlined } from '@ant-design/icons-vue';
import { Input, Select, Tag } from 'ant-design-vue';

import { itemRating } from '#/constants/item-rating';

import { categoryPaths, stockTabs } from '../outfits/engine/model';
import CategorySelect from './CategorySelect.vue';

const props = defineProps<{
  categories: CategoryVO[];
  keyword?: string;
  selectedCategoryId?: string;
  selectedSeason?: string;
  sort?: WardrobeSort;
  usedCategoryIds: string[];
}>();

const emit = defineEmits<{
  'update:keyword': [value?: string];
  'update:selectedCategoryId': [value?: string];
  'update:selectedSeason': [value?: string];
  'update:sort': [value?: WardrobeSort];
}>();

const strip = ref<HTMLElement>();
const paths = computed(() => categoryPaths(props.categories));
const tabs = computed(() =>
  stockTabs(paths.value, [
    ...props.usedCategoryIds,
    props.selectedCategoryId ?? '',
  ]),
);

watch(
  () => props.selectedCategoryId,
  () => {
    const bar = strip.value;
    const active = bar?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (bar && active) {
      bar.scrollLeft =
        active.offsetLeft - (bar.clientWidth - active.offsetWidth) / 2;
    }
  },
  { flush: 'post' },
);

const seasons = ['春', '夏', '秋', '冬'];

const sortOptions: { label: string; value: WardrobeSort }[] = [
  { label: `${itemRating.label}从高到低`, value: 'RATING_DESC' },
  { label: `${itemRating.label}从低到高`, value: 'RATING_ASC' },
  { label: '价格从高到低', value: 'PRICE_DESC' },
  { label: '价格从低到高', value: 'PRICE_ASC' },
];

const localKeyword = ref(props.keyword || '');

function handleSort(value: unknown) {
  const option = sortOptions.find((item) => item.value === value);
  emit('update:sort', option?.value);
}

const handleSearch = () => {
  emit('update:keyword', localKeyword.value || undefined);
};
</script>

<template>
  <div class="filter-bar">
    <div class="filter-tags">
      <CategorySelect
        :categories="categories"
        :value="selectedCategoryId"
        placeholder="全部分类"
        class="wardrobe-category-filter w-56 max-w-full"
        allow-clear
        @update:value="emit('update:selectedCategoryId', $event)"
      />

      <div class="season-tags">
        <Tag
          v-for="s in seasons"
          :key="s"
          :color="selectedSeason === s ? 'blue' : 'default'"
          class="season-tag"
          @click="
            emit('update:selectedSeason', selectedSeason === s ? undefined : s)
          "
        >
          {{ s }}
        </Tag>
      </div>

      <Select
        aria-label="衣物排序"
        class="wardrobe-sort w-40 max-w-full"
        placeholder="列表顺序"
        allow-clear
        :value="sort"
        :options="sortOptions"
        @update:value="handleSort"
      />
      <slot name="order"></slot>

      <Input
        v-model:value="localKeyword"
        placeholder="搜索名称/颜色/品牌"
        style="width: 200px"
        allow-clear
        @press-enter="handleSearch"
      >
        <template #suffix>
          <SearchOutlined class="search-icon" @click="handleSearch" />
        </template>
      </Input>
    </div>
    <div
      ref="strip"
      role="group"
      aria-label="衣物类型筛选"
      class="relative mt-2 flex gap-3 overflow-x-auto"
    >
      <button
        v-for="tab in tabs"
        :key="tab.id"
        type="button"
        class="category-tab min-h-11 shrink-0 whitespace-nowrap px-1 text-muted-foreground hover:text-primary"
        :aria-pressed="tab.id === (selectedCategoryId ?? '')"
        :title="paths.get(tab.id)?.path"
        @click="emit('update:selectedCategoryId', tab.id || undefined)"
      >
        {{ tab.label }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.filter-bar {
  margin-bottom: 16px;
}

.category-tab {
  border-bottom: 2px solid transparent;
}

.category-tab[aria-pressed='true'] {
  color: hsl(var(--primary));
  border-color: currentColor;
  font-weight: 600;
}

.filter-tags {
  display: flex;
  gap: 12px;
  align-items: center;
  flex-wrap: wrap;
}

.season-tags {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
}

.season-tag {
  cursor: pointer;
}

.search-icon {
  cursor: pointer;
  color: #999;
}

.search-icon:hover {
  color: #1890ff;
}
</style>
