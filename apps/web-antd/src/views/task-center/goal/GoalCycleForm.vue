<script setup lang="ts">
import type { View } from '#/api/core/statistics';
import type { GoalCycleReq } from '#/api/payload';

import { computed } from 'vue';

import {
  Button,
  DatePicker,
  FormItem,
  InputNumber,
  Select,
  Tag,
} from 'ant-design-vue';

import { initMeasure } from '#/views/data-query/views/fields';

import { cycleScopes, cycleUnits, intervalLimit, measureUnit } from './cycle';
import GoalMeasure from './GoalMeasure.vue';

defineProps<{
  automatic: boolean;
  pending: boolean;
  type: number;
  views: View[];
}>();
const emit = defineEmits<{ mode: [value: string]; scope: [value: string] }>();
const rule = defineModel<GoalCycleReq>({ required: true });
const target = defineModel<number>('target');
const weekdays = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
const dateOptions = computed(() =>
  Array.from({ length: rule.value.scope === 'weekdays' ? 7 : 32 }, (_, i) => ({
    label:
      rule.value.scope === 'weekdays'
        ? weekdays[i]
        : i === 31
          ? '月末'
          : `${i + 1} 日`,
    value: i + 1,
  })),
);
const conditionKeys = new WeakMap<GoalCycleReq['conditions'][number], number>();
let nextKey = 0;
function keyFor(condition: GoalCycleReq['conditions'][number]) {
  if (!conditionKeys.has(condition)) conditionKeys.set(condition, ++nextKey);
  return conditionKeys.get(condition);
}
const matches = computed(() =>
  rule.value.conditions.map((_, i) => ({
    label:
      i === rule.value.conditions.length - 1
        ? '全部满足'
        : i === 0
          ? '任意满足一项'
          : `至少 ${i + 1} 项`,
    value: i + 1,
  })),
);
const modes = [
  { label: '本期统计值', value: 'total' },
  { label: '达标天数', value: 'days' },
  { label: '达标比例', value: 'rate' },
];

function add() {
  if (rule.value.required === rule.value.conditions.length)
    rule.value.required++;
  rule.value.conditions.push({ value: 1, measure: initMeasure('', []) });
}
function remove(index: number) {
  rule.value.conditions.splice(index, 1);
  rule.value.required = Math.min(
    rule.value.required,
    rule.value.conditions.length,
  );
}
function exclude(value: string) {
  if (value && !rule.value.excluded.includes(value))
    rule.value.excluded.push(value);
}
</script>
<template>
  <div class="grid grid-cols-2 gap-x-3">
    <FormItem label="重复间隔">
      <InputNumber
        v-model:value="rule.interval"
        class="w-full"
        aria-label="重复间隔"
        :min="1"
        :max="intervalLimit(type)"
        :precision="0"
        addon-before="每"
        :addon-after="cycleUnits[type - 1]"
      />
    </FormItem>
    <FormItem label="有效日期">
      <Select
        :value="rule.scope"
        aria-label="有效日期"
        :options="cycleScopes"
        @change="emit('scope', String($event))"
      />
    </FormItem>
    <FormItem
      v-if="['weekdays', 'monthdays'].includes(rule.scope)"
      class="col-span-full"
      label="执行日"
    >
      <Select
        v-model:value="rule.dates"
        aria-label="执行日"
        mode="multiple"
        :options="dateOptions"
        placeholder="可多选"
      />
    </FormItem>
    <FormItem
      label="达标要求"
      :class="{ 'col-span-full': rule.mode === 'total' }"
    >
      <Select
        aria-label="达标要求"
        :value="rule.mode"
        :options="modes"
        @change="emit('mode', String($event))"
      />
    </FormItem>
    <FormItem
      v-if="rule.mode !== 'total'"
      :label="rule.mode === 'rate' ? '本期达标比例' : '本期达标天数'"
    >
      <InputNumber
        v-model:value="target"
        aria-label="本期要求"
        :precision="rule.mode === 'days' ? 0 : 2"
        :min="rule.mode === 'days' ? 1 : 0.01"
        :max="rule.mode === 'rate' ? 100 : 3660"
        class="w-full"
        :addon-after="rule.mode === 'days' ? '天' : '%'"
      />
    </FormItem>
  </div>
  <div
    v-for="(item, i) in rule.conditions"
    :key="keyFor(item)"
    class="mb-3 rounded-lg bg-muted p-3"
  >
    <div
      v-if="rule.conditions.length > 1"
      class="mb-2 flex items-center justify-between"
    >
      <strong>条件 {{ i + 1 }}</strong
      ><Button type="link" danger @click="remove(i)">移除</Button>
    </div>
    <GoalMeasure
      v-if="item.measure"
      v-model="item.measure"
      :index="i + 1"
      :catalog="views"
      :pending="pending"
    />
    <FormItem
      :label="rule.mode === 'total' ? '本期至少' : '每天至少'"
      class="mb-0"
    >
      <InputNumber
        v-model:value="item.value"
        :aria-label="`单项要求 ${i + 1}`"
        :min="0.01"
        :precision="2"
        class="w-full"
        :addon-after="measureUnit(views, item.measure)"
      />
    </FormItem>
  </div>
  <div v-if="automatic" class="mb-4 flex gap-3">
    <Button v-if="rule.conditions.length < 10" @click="add">添加条件</Button>
    <Select
      v-if="rule.conditions.length > 1"
      v-model:value="rule.required"
      aria-label="组合方式"
      class="flex-1"
      :options="matches"
    />
  </div>
  <FormItem label="排除日期">
    <DatePicker
      :value="undefined"
      value-format="YYYY-MM-DD"
      aria-label="排除日期"
      placeholder="可选"
      @change="exclude(String($event ?? ''))"
    />
    <Tag
      v-for="date in rule.excluded"
      :key="date"
      closable
      @close="rule.excluded = rule.excluded.filter((d) => d !== date)"
    >
      {{ date }}
    </Tag>
  </FormItem>
</template>
