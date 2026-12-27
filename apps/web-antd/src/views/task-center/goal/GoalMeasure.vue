<script setup lang="ts">
import type { View } from '#/api/core/statistics';
import type { StatisticMeasureReq } from '#/api/payload';

import { computed } from 'vue';

import { FormItem, Select } from 'ant-design-vue';

import {
  aggregates,
  initMeasure,
  needsExerciseItem,
  options,
} from '#/views/data-query/views/fields';
import StatisticFilters from '#/views/data-query/views/StatisticFilters.vue';

const props = defineProps<{
  catalog: View[];
  index: number;
  pending?: boolean;
}>();
const measure = defineModel<StatisticMeasureReq>({ required: true });
const views = computed(() => props.catalog);
const viewMap = computed(() => new Map(views.value.map((v) => [v.code, v])));
const drafts = new Map<string, StatisticMeasureReq>();
function selectView(current: StatisticMeasureReq, code: string) {
  if (current.view === code) return;
  drafts.set(current.view, current);
  measure.value =
    drafts.get(code) ??
    initMeasure(code, viewMap.value.get(code)?.fields ?? []);
}
function available(m: StatisticMeasureReq) {
  return viewMap.value.get(m.view)?.fields ?? [];
}
function metric(m: StatisticMeasureReq) {
  return available(m).find((f) => f.code === m.field);
}
function selectField(m: StatisticMeasureReq, field: string) {
  if (m.field === field) return;
  m.field = field;
  m.function = metric(m)?.functions[0] ?? '';
}
</script>
<template>
  <FormItem label="数据源" class="mb-2">
    <Select
      :aria-label="`数据源 ${index}`"
      :loading="pending"
      :value="measure.view || undefined"
      show-search
      option-filter-prop="label"
      placeholder="选择已发布的视图"
      :options="options(views)"
      @change="selectView(measure, String($event))"
    />
    <span
      v-if="measure.view && !pending && !viewMap.has(measure.view)"
      class="text-destructive"
      >数据源不可用，请重新选择</span
    >
  </FormItem>
  <template v-if="viewMap.has(measure.view)">
    <div class="grid grid-cols-2 gap-2">
      <FormItem label="统计字段" class="mb-2">
        <Select
          :aria-label="`统计字段 ${index}`"
          :value="measure.field"
          :options="
            options(available(measure).filter((f) => f.functions.length))
          "
          @change="selectField(measure, String($event))"
        />
      </FormItem>
      <FormItem label="统计方式" class="mb-2">
        <Select
          :aria-label="`统计方式 ${index}`"
          v-model:value="measure.function"
          :options="aggregates(metric(measure)?.functions ?? [])"
        />
      </FormItem>
    </div>
    <StatisticFilters
      v-model="measure.filters"
      :view="measure.view"
      :fields="available(measure)"
      :single-exercise="needsExerciseItem(measure.field, measure.function)"
    />
  </template>
</template>
