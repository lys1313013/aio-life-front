<script setup lang="ts">
import type { VisualQuery, VisualView } from './visual-query';

import { DatePicker, Input, Select } from 'ant-design-vue';

defineProps<{ view: VisualView }>();
const form = defineModel<VisualQuery>({ required: true });

const directions = [
  { label: '降序', value: 'Desc' },
  { label: '升序', value: 'Asc' },
];
</script>

<template>
  <div class="view-form">
    <div class="view-field view-columns">
      <label for="view-columns">显示列</label>
      <Select
        id="view-columns"
        v-model:value="form.columns"
        aria-label="显示列"
        mode="multiple"
        :options="view.columns"
        :virtual="false"
        option-filter-prop="label"
        placeholder="选择要显示的列"
        show-search
        allow-clear
      />
    </div>
    <div class="view-field">
      <span>{{ view.period === 'month' ? '月份范围' : '日期范围' }}</span>
      <div class="view-pair">
        <DatePicker
          id="view-range-start"
          v-model:value="form.start"
          :aria-label="view.period === 'month' ? '开始月份' : '开始日期'"
          :format="view.period === 'month' ? 'YYYY-MM' : 'YYYY-MM-DD'"
          :picker="view.period === 'month' ? 'month' : 'date'"
          value-format="YYYY-MM-DD"
          placeholder="开始"
        />
        <span aria-hidden="true">至</span>
        <DatePicker
          id="view-range-end"
          v-model:value="form.end"
          :aria-label="view.period === 'month' ? '结束月份' : '结束日期'"
          :format="view.period === 'month' ? 'YYYY-MM' : 'YYYY-MM-DD'"
          :picker="view.period === 'month' ? 'month' : 'date'"
          value-format="YYYY-MM-DD"
          placeholder="结束"
        />
      </div>
    </div>
    <label v-if="view.relationLabel" class="view-field">
      <span>{{ view.relationLabel }}</span>
      <Input
        v-model:value="form.relationName"
        :aria-label="view.relationLabel"
        allow-clear
        :maxlength="1000"
        placeholder="输入完整名称，可留空"
      />
    </label>
    <div v-if="view.hasMetric" class="view-field">
      <span>{{ view.metricLabel }}</span>
      <div class="view-pair">
        <Input
          v-model:value="form.minimum"
          :aria-label="`${view.metricLabel}下限`"
          :inputmode="view.period === 'month' ? 'decimal' : 'numeric'"
          placeholder="不限"
        />
        <span aria-hidden="true">至</span>
        <Input
          v-model:value="form.maximum"
          :aria-label="`${view.metricLabel}上限`"
          :inputmode="view.period === 'month' ? 'decimal' : 'numeric'"
          placeholder="不限"
        />
      </div>
    </div>
    <div class="view-field">
      <label for="view-sort-field">排序</label>
      <div class="view-sort">
        <Select
          id="view-sort-field"
          v-model:value="form.sort"
          aria-label="排序字段"
          :options="view.sortOptions"
          :virtual="false"
          show-search
          option-filter-prop="label"
        />
        <Select
          id="view-sort-direction"
          v-model:value="form.direction"
          aria-label="排序方向"
          :options="directions"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
.view-form {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 236px), 1fr));
  gap: 14px 20px;
  padding: 16px;
}

.view-columns {
  grid-column: 1 / -1;
}

.view-field {
  display: grid;
  min-width: 0;
  gap: 6px;
  align-content: start;
}

.view-pair,
.view-sort {
  display: grid;
  align-items: center;
  gap: 6px;
}

.view-pair {
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
}

.view-sort {
  grid-template-columns: minmax(0, 1fr) 80px;
}
</style>
