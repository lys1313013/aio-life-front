<script setup lang="ts">
import type { CategoryVO, WardrobeSort } from '#/api/wardrobe';

import { ref } from 'vue';

import { SearchOutlined } from '@ant-design/icons-vue';
import { Input, Select, Tag } from 'ant-design-vue';

import { itemRating } from '#/constants/item-rating';

import CategorySelect from './CategorySelect.vue';

const props = defineProps<{
  categories: CategoryVO[];
  keyword?: string;
  selectedCategoryId?: string;
  selectedSeason?: string;
  sort?: WardrobeSort;
}>();

const emit = defineEmits<{
  'update:keyword': [value?: string];
  'update:selectedCategoryId': [value?: string];
  'update:selectedSeason': [value?: string];
  'update:sort': [value?: WardrobeSort];
}>();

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
        placeholder="默认排序"
        allow-clear
        :value="sort"
        :options="sortOptions"
        @update:value="handleSort"
      />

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
  </div>
</template>

<style scoped>
.filter-bar {
  margin-bottom: 16px;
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
