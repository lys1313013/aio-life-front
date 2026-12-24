<script setup lang="ts">
import type { GoalEntity } from '#/api/core/goal';

import { computed, onBeforeUnmount, ref, watch } from 'vue';

import { LeftOutlined, RightOutlined } from '@ant-design/icons-vue';
import { Button, DatePicker, InputNumber } from 'ant-design-vue';
import dayjs from 'dayjs';

import { getGoalPeriod, recordGoalDay } from '#/api/core/goal';
import { cycleSummary } from '#/api/core/goal-progress';

const props = defineProps<{
  disabled?: boolean;
  end?: string;
  id: string;
  start?: string;
}>();
const emit = defineEmits<{
  busy: [value: boolean];
  saved: [row: GoalEntity];
}>();
const today = dayjs().format('YYYY-MM-DD');
const date = ref(
  props.end && props.end < today
    ? props.end
    : props.start && props.start > today
      ? props.start
      : today,
);
const latest = props.end && props.end < today ? props.end : today;
const open = ref(false);
const detail = ref<GoalEntity>();
const value = ref<number>();
const selected = computed(() =>
  detail.value?.periodDays?.find((d) => d.date === date.value),
);
const loading = ref(false);
const saving = ref(false);
const error = ref('');
const saveError = ref('');
const days = computed(() => [...(detail.value?.periodDays ?? [])].reverse());
function step(delta: number) {
  const edge = delta < 0 ? detail.value?.periodStart : detail.value?.periodEnd;
  if (edge) date.value = dayjs(edge).add(delta, 'day').format('YYYY-MM-DD');
}
let version = 0;
onBeforeUnmount(() => version++);
async function load() {
  const tag = ++version;
  loading.value = true;
  error.value = '';
  saveError.value = '';
  detail.value = undefined;
  try {
    const row = await getGoalPeriod(props.id, date.value);
    if (tag !== version) return;
    detail.value = row;
    value.value = Number(selected.value?.values?.[0] ?? 0);
  } catch (error_) {
    if (tag === version)
      error.value = error_ instanceof Error ? error_.message : '加载失败';
  } finally {
    if (tag === version) loading.value = false;
  }
}
watch(open, (visible) => {
  if (visible) void load();
  else {
    version++;
    loading.value = false;
  }
});
watch(date, () => {
  saveError.value = '';
  if (selected.value) value.value = Number(selected.value.values?.[0] ?? 0);
  else if (open.value) void load();
});
async function save() {
  if (
    props.disabled ||
    value.value == null ||
    saving.value ||
    loading.value ||
    !selected.value ||
    detail.value?.progressMode !== 'manual'
  )
    return;
  saveError.value = '';
  saving.value = true;
  emit('busy', true);
  const tag = version;
  try {
    const row = await recordGoalDay(props.id, {
      date: date.value,
      value: value.value,
    });
    if (tag !== version) return;
    emit('saved', row);
    await load();
  } catch (error_) {
    if (tag === version)
      saveError.value =
        error_ instanceof Error ? error_.message : '记录失败，请重试';
  } finally {
    saving.value = false;
    emit('busy', false);
  }
}
</script>
<template>
  <div class="mb-4">
    <Button type="link" :disabled="saving" @click="open = !open">
      {{ open ? '收起记录' : '查看周期与记录' }}
    </Button>
    <div v-if="open" class="rounded-lg bg-muted p-3">
      <div class="flex items-center gap-2">
        <Button
          type="text"
          aria-label="上一期"
          :disabled="
            saving ||
            loading ||
            !detail?.periodStart ||
            (!!start && detail.periodStart <= start)
          "
          @click="step(-1)"
        >
          <LeftOutlined />
        </Button>
        <DatePicker
          class="min-w-0 flex-1"
          aria-label="查看日期"
          value-format="YYYY-MM-DD"
          v-model:value="date"
          :allow-clear="false"
          :disabled="saving"
        />
        <Button
          type="text"
          aria-label="下一期"
          :disabled="
            saving ||
            loading ||
            !detail?.periodEnd ||
            detail.periodEnd >= latest
          "
          @click="step(1)"
        >
          <RightOutlined />
        </Button>
      </div>
      <span v-if="loading" class="ml-2">加载中…</span>
      <p v-if="error" role="alert">
        {{ error }} <Button type="link" @click="load">重试</Button>
      </p>
      <template v-if="detail && !loading">
        <p class="my-3">
          {{ detail.periodStart }} ~ {{ detail.periodEnd }} ·
          {{ cycleSummary(detail) }}
        </p>
        <p
          v-if="
            !selected && detail.eligibleDays && detail.cycleState !== 'future'
          "
          class="mb-2 text-muted-foreground"
        >
          {{ date > today ? '该日尚未开始' : '所选日期无需执行' }}
        </p>
        <div
          v-if="
            detail.progressMode === 'view' &&
            (selected || detail.cycleRule?.mode === 'total')
          "
          class="mb-3"
        >
          <div
            v-for="(name, index) in detail.conditionNames"
            :key="index"
            class="flex flex-wrap justify-between gap-x-2 text-sm"
          >
            <span>{{ name }}</span>
            <span class="text-right tabular-nums">
              <span
                v-if="selected && detail.cycleRule?.mode === 'total'"
                class="mr-2 text-muted-foreground"
                >当日 {{ selected.values?.[index]
                }}{{ detail.conditionUnits?.[index] }}</span
              >
              {{
                detail.cycleRule?.mode === 'total'
                  ? detail.periodValues?.[index]
                  : (selected?.values?.[index] ?? '—')
              }}
              / {{ detail.cycleRule?.conditions[index]?.value
              }}{{ detail.conditionUnits?.[index] }}
            </span>
          </div>
        </div>
        <div
          v-if="detail.progressMode === 'manual' && selected"
          class="mb-3 flex gap-3"
        >
          <InputNumber
            v-model:value="value"
            class="flex-1"
            aria-label="当日完成量"
            addon-before="当日完成量"
            :min="0"
            :disabled="saving"
            :precision="2"
          />
          <Button
            :loading="saving"
            :disabled="value == null || disabled"
            @click="save"
          >
            记录
          </Button>
        </div>
        <p v-if="saveError" role="alert" class="text-destructive">
          {{ saveError }}
        </p>
        <div class="max-h-48 overflow-auto">
          <button
            v-for="day in days"
            :key="day.date!"
            type="button"
            class="flex min-h-11 w-full items-center gap-3 rounded-md px-2 text-sm hover:bg-card"
            :class="{ 'bg-card': day.date === date }"
            :aria-pressed="day.date === date"
            :disabled="saving"
            @click="date = day.date!"
          >
            <span class="shrink-0">{{ day.date }}</span>
            <span class="flex-1 break-all text-right tabular-nums">{{
              day.values?.join(' · ')
            }}</span>
            <span
              v-if="detail.cycleRule?.mode !== 'total'"
              class="shrink-0"
              :class="{ 'text-success': day.achieved }"
              >{{
                day.achieved ? '达标' : day.date === today ? '进行中' : '未达标'
              }}</span
            >
          </button>
        </div>
      </template>
    </div>
  </div>
</template>
