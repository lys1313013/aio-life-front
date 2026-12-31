<script setup lang="ts">
import type { DeviceFilters, DeviceSort } from '#/api/core/device';

import { computed, onBeforeUnmount, ref } from 'vue';

import {
  FilterOutlined,
  ReloadOutlined,
  SearchOutlined,
} from '@ant-design/icons-vue';
import { Button, DatePicker, Input, Select } from 'ant-design-vue';

import { AppModal } from '#/components/app-modal';
import { itemRating } from '#/constants/item-rating';

const props = defineProps<{
  filters: DeviceFilters;
  sort?: DeviceSort;
  statusFilter: string;
}>();
const emit = defineEmits<{
  apply: [filters: DeviceFilters, sort?: DeviceSort, status?: string];
}>();

const sortOptions: { label: string; value: DeviceSort }[] = [
  { label: `${itemRating.label}从高到低`, value: 'RATING_DESC' },
  { label: `${itemRating.label}从低到高`, value: 'RATING_ASC' },
  { label: '价格从高到低', value: 'PRICE_DESC' },
  { label: '价格从低到高', value: 'PRICE_ASC' },
];

const keyword = ref(props.filters.keyword ?? '');
const open = ref(false);
const draft = ref<Omit<DeviceFilters, 'keyword'>>({});
const ranges = computed(() => {
  const { startDate, endDate, minPrice, maxPrice } = props.filters;
  return [
    (startDate || endDate) &&
      `购买日期 ${startDate || '不限'} 至 ${endDate || '不限'}`,
    (minPrice || maxPrice) &&
      `价格（元） ${minPrice || '不限'} 至 ${maxPrice || '不限'}`,
  ].filter(Boolean);
});
const error = computed(() => {
  const { startDate, endDate, minPrice, maxPrice } = draft.value;
  if (startDate && endDate && startDate > endDate)
    return '开始日期不能晚于结束日期';
  if (
    [minPrice, maxPrice].some(
      (value) => value && !/^\d{1,8}(?:\.\d{1,2})?$/.test(value),
    )
  ) {
    return '价格须为非负数，最多 8 位整数、2 位小数';
  }
  return minPrice && maxPrice && Number(minPrice) > Number(maxPrice)
    ? '最低价不能高于最高价'
    : '';
});

let timer: ReturnType<typeof setTimeout> | undefined;
onBeforeUnmount(() => clearTimeout(timer));

function apply(filters: DeviceFilters, sort?: DeviceSort) {
  clearTimeout(timer);
  const term = keyword.value.trim();
  emit(
    'apply',
    {
      keyword: term || undefined,
      startDate: filters.startDate || undefined,
      endDate: filters.endDate || undefined,
      minPrice: filters.minPrice || undefined,
      maxPrice: filters.maxPrice || undefined,
    },
    sort,
  );
}

function search() {
  apply(props.filters, props.sort);
}

function changeSort(value: unknown) {
  const option = sortOptions.find((item) => item.value === value);
  apply(props.filters, option?.value);
}

function updateKeyword(value: string) {
  keyword.value = value;
  clearTimeout(timer);
  if (value.trim()) timer = setTimeout(search, 250);
  else search();
}

function editRanges() {
  const { startDate, endDate, minPrice, maxPrice } = props.filters;
  draft.value = { startDate, endDate, minPrice, maxPrice };
  open.value = true;
}

function confirm() {
  if (error.value) return;
  apply(draft.value, props.sort);
  open.value = false;
}

function reset() {
  clearTimeout(timer);
  keyword.value = '';
  emit('apply', {}, undefined, '');
}
</script>

<template>
  <div
    class="mb-4 flex flex-wrap items-center gap-2"
    role="search"
    aria-label="设备筛选"
  >
    <Input
      class="min-w-0 flex-[1_1_210px] sm:max-w-sm"
      :value="keyword"
      allow-clear
      aria-label="搜索设备"
      placeholder="搜索名称、配置或备注"
      @update:value="updateKeyword"
      @press-enter="search"
    >
      <template #prefix>
        <SearchOutlined class="text-muted-foreground" />
      </template>
    </Input>
    <div class="flex flex-wrap items-center gap-2">
      <Select
        aria-label="设备排序"
        class="w-40"
        placeholder="列表顺序"
        allow-clear
        :options="sortOptions"
        :value="sort"
        @update:value="changeSort"
      />
      <slot name="order"></slot>
      <Button
        :type="ranges.length > 0 ? 'primary' : 'default'"
        aria-label="筛选设备"
        @click="editRanges"
      >
        <template #icon><FilterOutlined /></template>
        筛选
      </Button>
      <Button
        type="text"
        aria-label="清空设备筛选和临时排序"
        title="清空筛选和临时排序"
        :disabled="!keyword && !sort && !statusFilter && ranges.length === 0"
        @click="reset"
      >
        <template #icon><ReloadOutlined /></template>
      </Button>
    </div>
    <div v-if="ranges.length > 0" class="flex w-full flex-wrap gap-2 text-xs">
      <button
        v-for="range in ranges"
        :key="range"
        type="button"
        class="rounded-md bg-secondary px-2 py-1 text-secondary-foreground hover:text-primary"
        @click="editRanges"
      >
        {{ range }}
      </button>
    </div>
  </div>

  <AppModal
    v-model:open="open"
    title="筛选设备"
    :width="456"
    ok-text="确定"
    :ok-button-props="{ disabled: !!error }"
    @ok="confirm"
  >
    <div class="space-y-4">
      <div role="group" aria-label="购买日期">
        <div class="mb-2">购买日期</div>
        <div class="grid grid-cols-2 gap-2">
          <DatePicker
            v-model:value="draft.startDate"
            aria-label="购买开始日期"
            placeholder="开始日期"
            value-format="YYYY-MM-DD"
          />
          <DatePicker
            v-model:value="draft.endDate"
            aria-label="购买结束日期"
            placeholder="结束日期"
            value-format="YYYY-MM-DD"
          />
        </div>
      </div>
      <div role="group" aria-label="购买价格">
        <div class="mb-2">购买价格（元）</div>
        <div class="grid grid-cols-2 gap-2">
          <Input
            v-model:value="draft.minPrice"
            inputmode="decimal"
            aria-label="最低价"
            placeholder="最低价"
            allow-clear
          />
          <Input
            v-model:value="draft.maxPrice"
            inputmode="decimal"
            aria-label="最高价"
            placeholder="最高价"
            allow-clear
          />
        </div>
      </div>
      <div v-if="error" role="alert" class="text-sm text-destructive">
        {{ error }}
      </div>
    </div>
    <template #footer-leading>
      <Button type="text" @click="draft = {}">清空范围</Button>
    </template>
  </AppModal>
</template>
