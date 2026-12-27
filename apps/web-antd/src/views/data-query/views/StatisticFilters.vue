<script setup lang="ts">
import type { Choice, StatisticField } from '#/api/core/statistics';
import type { StatisticFilterReq } from '#/api/payload';

import { computed, ref, watch } from 'vue';

import { IconifyIcon } from '@vben/icons';

import { Button, Input, Select } from 'ant-design-vue';

import { getViewOptions } from '#/api/core/statistics';
import ExerciseTypeField from '#/components/ExerciseTypeField.vue';

import { comparisons, options } from './fields';

const props = defineProps<{
  fields: StatisticField[];
  singleExercise?: boolean;
  view?: string;
}>();
const filters = defineModel<StatisticFilterReq[]>({ required: true });
const available = computed(() =>
  props.fields
    .filter((f) => f.filterable && (props.view || !f.dictionary))
    .sort((a, b) => Number(a.kind === 'number') - Number(b.kind === 'number')),
);
const byKey = computed(() => new Map(available.value.map((f) => [f.code, f])));
const choices = ref<Record<string, Choice[]>>({});
const exerciseOptions = computed(() =>
  Object.fromEntries(
    Object.entries(choices.value)
      .filter(([code]) => byKey.value.get(code)?.dictionary === 'exercise_type')
      .map(([code, rows]) => {
        const names = new Map(rows.map((row) => [row.code, row.name]));
        return [
          code,
          rows.map(({ code: id, name, parentId }) => {
            const prefix = parentId ? `${names.get(parentId)} / ` : '';
            return {
              id,
              parentId,
              dictLabel: name.startsWith(prefix)
                ? name.slice(prefix.length)
                : name,
            };
          }),
        ];
      }),
  ),
);
const exerciseSelected = computed(() =>
  filters.value.some(
    (filter) =>
      filter.field === 'exerciseType' &&
      filter.operator === 'eq' &&
      choices.value[filter.field]?.some(
        (item) => item.code === filter.value && item.parentId,
      ),
  ),
);
const pending = ref(new Set<string>());
const failed = ref(new Set<string>());
let generation = 0;

async function load(field: string) {
  if (
    !props.view ||
    !byKey.value.get(field)?.dictionary ||
    pending.value.has(field) ||
    choices.value[field]
  )
    return;
  const tag = generation;
  pending.value.add(field);
  failed.value.delete(field);
  try {
    const rows = await getViewOptions(props.view, field);
    if (tag === generation) choices.value[field] = rows;
  } catch {
    if (tag === generation) failed.value.add(field);
  } finally {
    if (tag === generation) pending.value.delete(field);
  }
}

watch(
  () => props.view,
  () => {
    generation++;
    choices.value = {};
    pending.value.clear();
    failed.value.clear();
  },
);
watch(
  () => [props.view, available.value, filters.value.map((f) => f.field)],
  () => {
    for (const f of filters.value) void load(f.field);
  },
  { immediate: true },
);
function change(index: number, field: string) {
  const next = [...filters.value];
  next[index] = {
    field,
    operator: 'eq',
    value: byKey.value.get(field)?.options[0]?.code ?? '',
  };
  filters.value = next;
}
function add() {
  const field =
    available.value.find(
      (f) => !filters.value.some((row) => row.field === f.code),
    ) ?? available.value[0];
  if (field) change(filters.value.length, field.code);
}
</script>

<template>
  <div
    v-if="available.length > 0 || filters.length > 0"
    class="flex flex-col gap-2"
  >
    <div
      v-for="(row, i) in filters"
      :key="i"
      class="flex flex-wrap items-center gap-2"
    >
      <Select
        class="min-w-28 flex-1"
        :aria-label="`筛选字段 ${i + 1}`"
        :options="options(available)"
        :value="row.field"
        @change="change(i, String($event))"
      />
      <Select
        class="w-24"
        aria-label="比较方式"
        v-model:value="row.operator"
        :options="comparisons(byKey.get(row.field)?.kind === 'number')"
      />
      <Button v-if="failed.has(row.field)" @click="load(row.field)">
        重试选项
      </Button>
      <ExerciseTypeField
        v-else-if="byKey.get(row.field)?.dictionary === 'exercise_type'"
        class="min-w-32 flex-1"
        :label="`筛选值 ${i + 1}`"
        :value="row.value"
        :allow-groups="!singleExercise || row.operator !== 'eq'"
        history
        :disabled="pending.has(row.field)"
        :types="exerciseOptions[row.field] ?? []"
        @update:value="row.value = $event ?? ''"
      />
      <Select
        v-else-if="
          byKey.get(row.field)?.dictionary ||
          byKey.get(row.field)?.kind === 'enum'
        "
        :value="row.value || undefined"
        :aria-label="`筛选值 ${i + 1}`"
        placeholder="请选择"
        show-search
        option-filter-prop="label"
        :loading="pending.has(row.field)"
        class="min-w-32 flex-1"
        :options="
          options(choices[row.field] ?? byKey.get(row.field)?.options ?? [])
        "
        @change="row.value = String($event)"
      />
      <Input
        v-else
        v-model:value="row.value"
        :aria-label="`筛选值 ${i + 1}`"
        class="min-w-28 flex-1"
        placeholder="筛选值"
        :maxlength="120"
      />
      <Button
        type="text"
        aria-label="移除筛选"
        @click="filters = filters.filter((_, n) => n !== i)"
      >
        <template #icon><IconifyIcon icon="lucide:x" /></template>
      </Button>
    </div>
    <span
      v-if="singleExercise && !exerciseSelected && !pending.has('exerciseType')"
      class="text-sm text-muted-foreground"
    >
      请添加运动类型筛选，选择等于某个具体项目
    </span>
    <Button
      v-if="available.length > 0 && filters.length < 12"
      class="self-start"
      type="link"
      @click="add"
    >
      {{ view ? '添加筛选' : '添加固定条件' }}
    </Button>
  </div>
</template>
