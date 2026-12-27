<script setup lang="ts">
import type { AdminView, Source, StatisticField } from '#/api/core/statistics';
import type { StatisticDefinitionReq, StatisticResultVO } from '#/api/payload';

import { computed, ref, watch } from 'vue';

import {
  Alert,
  Button,
  Checkbox,
  DatePicker,
  Form,
  FormItem,
  Input,
  Select,
  Tag,
} from 'ant-design-vue';
import dayjs from 'dayjs';

import { previewView, saveView } from '#/api/core/statistics';

import ExerciseTypeField from '#/components/ExerciseTypeField.vue';

import { aggregates, checkDraft, needsExerciseItem, options } from './fields';
import StatisticFilters from './StatisticFilters.vue';

const props = defineProps<{
  copy?: StatisticDefinitionReq;
  current?: AdminView;
  sources: Source[];
}>();
const emit = defineEmits<{
  cancel: [];
  dirty: [value: boolean];
  saved: [row: AdminView];
}>();
const seed = props.current?.definition ?? props.copy;
const draft = ref<StatisticDefinitionReq>(
  seed
    ? {
        ...seed,
        code: props.copy ? '' : seed.code,
        name: props.copy ? `${seed.name} 副本` : seed.name,
        fields: seed.fields.map((f) => ({ ...f, functions: [...f.functions] })),
        filters: seed.filters.map((f) => ({ ...f })),
        relations: [...seed.relations],
      }
    : {
        code: '',
        name: '',
        source: '',
        dateField: '',
        fields: [],
        relations: [],
        filters: [],
      },
);
const source = computed(() =>
  props.sources.find((s) => s.code === draft.value.source),
);
const available = computed(
  () =>
    source.value?.fields.filter(
      (f) => !f.relation || draft.value.relations.includes(f.relation),
    ) ?? [],
);
const selected = computed(
  () => new Map(draft.value.fields.map((f) => [f.code, f])),
);
const error = ref('');
const busy = ref(false);
const previewing = ref(false);
const result = ref<StatisticResultVO>();
const start = ref(dayjs().startOf('month').format('YYYY-MM-DD'));
const end = ref(dayjs().format('YYYY-MM-DD'));
const measure = ref('');
const fn = ref('');
const previewExercise = ref<string>();
const singleExercise = computed(() =>
  needsExerciseItem(measure.value, fn.value),
);
const measures = computed(() =>
  draft.value.fields.filter((f) => f.functions.length),
);
const selectedMeasure = computed(() =>
  measures.value.find((f) => f.code === measure.value),
);
const fixed = computed(() =>
  available.value.filter((f) => f.filterable && !f.dictionary),
);
const initial = JSON.stringify(draft.value);
let sequence = 0;
watch(draft, () => emit('dirty', JSON.stringify(draft.value) !== initial), {
  deep: true,
});
watch(
  [draft, start, end, measure, fn, previewExercise],
  () => {
    sequence++;
    result.value = undefined;
    error.value = '';
  },
  { deep: true },
);
watch(
  measures,
  () => {
    if (!selectedMeasure.value) measure.value = measures.value[0]?.code ?? '';
  },
  { deep: true, immediate: true },
);
watch(
  selectedMeasure,
  (field) => {
    if (!field?.functions.includes(fn.value))
      fn.value = field?.functions[0] ?? '';
  },
  { deep: true, immediate: true },
);

function toggle(field: StatisticField, on: boolean) {
  if (!on) {
    draft.value.fields = draft.value.fields.filter(
      (f) => f.code !== field.code,
    );
    return;
  }
  draft.value.fields.push({
    code: field.code,
    name: field.name,
    unit: field.unit,
    filterable: field.filterable,
    functions: [...field.functions],
  });
}
function changeSource(code: string) {
  const s = props.sources.find((s) => s.code === code);
  if (!s || draft.value.source === code) return;
  Object.assign(draft.value, {
    source: code,
    dateField: s.dates[0]?.code,
    fields: [],
    relations: [],
    filters: [],
  });
  for (const field of s.fields.filter((f) => !f.relation)) toggle(field, true);
}
function relation(code: string, checked: boolean) {
  if (checked) {
    draft.value.relations.push(code);
    for (const f of source.value?.fields.filter(
      (field) => field.relation === code,
    ) ?? [])
      toggle(f, true);
  } else {
    draft.value.relations = draft.value.relations.filter((r) => r !== code);
    const keys = new Set(available.value.map((f) => f.code));
    draft.value.fields = draft.value.fields.filter((f) => keys.has(f.code));
    draft.value.filters = draft.value.filters.filter((f) => keys.has(f.field));
  }
}
function validate() {
  error.value = checkDraft(draft.value);
  if (
    !error.value &&
    draft.value.relations.some(
      (r) =>
        !available.value.some(
          (f) =>
            f.relation === r &&
            (selected.value.has(f.code) ||
              draft.value.filters.some((c) => c.field === f.code)),
        ),
    )
  )
    error.value = '请选择关联字段，或取消未使用的关联';
  return !error.value;
}
async function preview() {
  if (busy.value || previewing.value || !validate()) return;
  if (!start.value || !end.value || end.value < start.value) {
    error.value = '请检查预览日期';
    return;
  }
  if (singleExercise.value && !previewExercise.value) {
    error.value = '请选择预览运动项目';
    return;
  }
  const tag = ++sequence;
  previewing.value = true;
  result.value = undefined;
  try {
    const value = await previewView({
      definition: draft.value,
      query: {
        start: start.value,
        end: end.value,
        groupBy: 'day',
        measure: {
          view: draft.value.code,
          field: measure.value,
          function: fn.value,
          filters:
            singleExercise.value && previewExercise.value
              ? [
                  {
                    field: 'exerciseType',
                    operator: 'eq',
                    value: previewExercise.value,
                  },
                ]
              : [],
        },
      },
    });
    if (tag === sequence) result.value = value;
  } catch (error_) {
    if (tag === sequence)
      error.value =
        error_ instanceof Error ? error_.message : '预览失败，请重试';
  } finally {
    previewing.value = false;
  }
}
async function save() {
  if (busy.value || previewing.value || !validate()) return;
  busy.value = true;
  try {
    emit('saved', await saveView(draft.value, props.current));
  } catch (error_) {
    error.value = error_ instanceof Error ? error_.message : '保存失败，请重试';
  } finally {
    busy.value = false;
  }
}
</script>
<template>
  <Form
    :model="draft"
    layout="vertical"
    class="query-panel"
    :disabled="busy"
    @finish="save"
  >
    <div class="query-panel-title">
      <strong>{{ current ? '编辑草稿' : '新建统计视图' }}</strong>
      <Tag v-if="current?.published" color="green">已发布版本仍可用</Tag>
    </div>
    <div class="p-4">
      <div class="grid gap-x-4 sm:grid-cols-2">
        <FormItem label="名称" required>
          <Input
            v-model:value="draft.name"
            aria-label="名称"
            placeholder="如 工作日运动"
            :maxlength="50"
          />
        </FormItem>
        <FormItem label="标识符" required>
          <Input
            v-model:value="draft.code"
            aria-label="标识符"
            placeholder="如 daily_exercise"
            :disabled="!!current || busy"
            :maxlength="48"
          />
        </FormItem>
        <FormItem label="主表" required>
          <Select
            aria-label="主表"
            :value="draft.source || undefined"
            placeholder="选择业务表"
            :disabled="!!current?.published || busy"
            :options="
              sources.map((s) => ({
                label: `${s.name} · ${s.code}`,
                value: s.code,
              }))
            "
            @change="changeSource(String($event))"
          />
        </FormItem>
        <FormItem label="统计日期" required>
          <Select
            aria-label="统计日期"
            v-model:value="draft.dateField"
            :options="options(source?.dates ?? [])"
            :disabled="!source || !!current?.published || busy"
          />
        </FormItem>
      </div>
      <FormItem v-if="source?.relations.length" label="关联">
        <div class="flex flex-wrap gap-3">
          <Checkbox
            v-for="r in source.relations"
            :key="r.code"
            :checked="draft.relations.includes(r.code)"
            @change="relation(r.code, $event.target.checked)"
          >
            {{ r.name }}
          </Checkbox>
        </div>
      </FormItem>
      <template v-if="source">
        <div v-if="fixed.length > 0" class="mb-4">
          <div class="mb-2 flex flex-wrap items-center gap-2">
            <strong>固定条件</strong>
            <span class="text-xs text-muted-foreground"
              >每次统计都要满足，个人分类由用户选择</span
            >
          </div>
          <StatisticFilters v-model="draft.filters" :fields="fixed" />
        </div>
        <div class="mb-2 flex items-center justify-between">
          <strong>开放字段</strong>
          <span class="text-xs text-muted-foreground"
            >已选 {{ draft.fields.length }} 项</span
          >
        </div>
        <div
          v-for="field in available"
          :key="field.code"
          class="border-t border-border py-3"
        >
          <div class="flex flex-wrap items-center justify-between gap-2">
            <Checkbox
              :checked="selected.has(field.code)"
              @change="toggle(field, $event.target.checked)"
            >
              {{ field.name }}
              <span class="ml-2 text-xs text-muted-foreground">{{
                field.code
              }}</span>
            </Checkbox>
            <Checkbox
              v-if="selected.has(field.code) && field.filterable"
              v-model:checked="selected.get(field.code)!.filterable"
            >
              允许筛选
            </Checkbox>
          </div>
          <div
            v-if="selected.has(field.code)"
            class="mt-2 flex flex-wrap gap-2"
          >
            <Input
              v-model:value="selected.get(field.code)!.name"
              class="min-w-32 flex-1"
              :aria-label="`${field.name}显示名称`"
              :maxlength="40"
            />
            <Input
              v-model:value="selected.get(field.code)!.unit"
              class="w-20"
              :aria-label="`${field.name}单位`"
              placeholder="单位"
              :maxlength="12"
            />
            <Select
              mode="multiple"
              class="min-w-48 flex-[2]"
              :aria-label="`${field.name}统计方式`"
              placeholder="允许的统计方式"
              v-model:value="selected.get(field.code)!.functions"
              :options="aggregates(field.functions)"
            />
          </div>
        </div>
        <div class="mt-3 rounded-lg bg-muted p-4">
          <strong>用我的数据预览</strong>
          <div class="mt-3 grid gap-2 sm:grid-cols-2">
            <Select
              v-model:value="measure"
              aria-label="预览字段"
              :options="options(measures)"
            />
            <Select
              v-model:value="fn"
              aria-label="预览统计方式"
              :options="aggregates(selectedMeasure?.functions ?? [])"
            />
            <ExerciseTypeField
              v-if="singleExercise"
              v-model:value="previewExercise"
              label="预览运动项目"
              placeholder="选择预览运动项目"
              history
            />
            <DatePicker
              v-model:value="start"
              aria-label="起始日期"
              value-format="YYYY-MM-DD"
            />
            <DatePicker
              v-model:value="end"
              aria-label="截止日期"
              value-format="YYYY-MM-DD"
            />
          </div>
          <div class="mt-3 flex flex-wrap items-center gap-3">
            <Button :loading="previewing" @click="preview">预览</Button>
            <span v-if="result" role="status"
              >{{ selectedMeasure?.name }} {{ result.value }}
              {{ selectedMeasure?.unit }} ·
              {{ result.days?.length }} 天有记录</span
            >
          </div>
        </div>
      </template>
      <Alert
        v-if="error"
        type="error"
        :message="error"
        class="mt-3"
        show-icon
      />
    </div>
    <div
      class="sticky bottom-0 z-10 flex justify-end gap-2 border-t border-border bg-card p-3"
    >
      <Button @click="emit('cancel')">取消</Button>
      <Button
        type="primary"
        html-type="submit"
        :loading="busy"
        :disabled="previewing"
      >
        保存草稿
      </Button>
    </div>
  </Form>
</template>
