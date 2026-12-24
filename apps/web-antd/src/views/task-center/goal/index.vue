<script setup lang="ts">
import type { GoalEntity, GoalQueryParams } from '#/api/core/goal';
import type { ProgressStatus } from '#/api/core/progress-status';

import { computed, onMounted, ref } from 'vue';

import { CalendarOutlined, SearchOutlined } from '@ant-design/icons-vue';
import {
  Button as AButton,
  Empty as AEmpty,
  Input as AInput,
  Progress as AProgress,
  Select as ASelect,
  SelectOption as ASelectOption,
  Tag as ATag,
  message,
} from 'ant-design-vue';
import dayjs from 'dayjs';

import { appDialog } from '#/adapter/modal-dialog';
import {
  deleteGoals,
  getGoalList,
  goalDisplayStatus,
  goalProgressPercent,
  setGoalPinned,
} from '#/api/core/goal';
import { cycleSummary } from '#/api/core/goal-progress';
import { PROGRESS_STATUS } from '#/api/core/progress-status';
import ContentLoading from '#/components/ContentLoading.vue';
import GlobalFloatBtn from '#/components/global-float-btn/index.vue';
import HomePinButton from '#/components/HomePinButton.vue';

import { cycleUnits } from './cycle';
import GoalEditor from './GoalEditor.vue';

const editorRef = ref<InstanceType<typeof GoalEditor>>();
const pendingPins = ref(new Map<string, 0 | 1>());

// Data
const goals = ref<GoalEntity[]>([]);
const isPinned = (item: GoalEntity) =>
  (pendingPins.value.get(item.id!) ?? item.isPinned) === 1;
const sortedGoals = computed(() =>
  goals.value.toSorted((a, b) => Number(isPinned(b)) - Number(isPinned(a))),
);
const loading = ref(false);
const hasLoaded = ref(false);
let generation = 0;

// Filters
const filters = ref<GoalQueryParams>({
  keyword: '',
  type: undefined,
  status: undefined,
});
let displayedFilters = { ...filters.value };
let queryChanges = new Map<string, GoalEntity | null>();

// Computed properties for UI mapping
const typeMap: Record<number, { color: string; label: string }> = {
  1: { label: '日', color: 'green' },
  2: { label: '周', color: 'cyan' },
  3: { label: '月', color: 'blue' },
  4: { label: '季度', color: 'orange' },
  5: { label: '半年', color: 'gold' },
  6: { label: '年度', color: 'red' },
  7: { label: '三年', color: 'purple' },
  8: { label: '五年', color: 'magenta' },
  9: { label: '十年', color: 'volcano' },
  10: { label: '终生', color: 'geekblue' },
};

const statusMap: Record<ProgressStatus, { color: string; label: string }> = {
  [PROGRESS_STATUS.NOT_STARTED]: { label: '待开始', color: 'default' },
  [PROGRESS_STATUS.IN_PROGRESS]: { label: '进行中', color: 'processing' },
  [PROGRESS_STATUS.COMPLETED]: { label: '已完成', color: 'success' },
  [PROGRESS_STATUS.ON_HOLD]: { label: '搁置', color: 'warning' },
};

// Load Data
const loadData = async () => {
  const current = ++generation;
  const requestedFilters = { ...filters.value };
  const changes = new Map<string, GoalEntity | null>();
  queryChanges = changes;
  try {
    loading.value = true;
    const res = await getGoalList(requestedFilters);
    if (current === generation) {
      for (const [id, record] of changes) {
        applyGoalChange(res, requestedFilters, id, record);
      }
      goals.value = res;
      displayedFilters = requestedFilters;
      hasLoaded.value = true;
    }
  } catch (error) {
    console.error('Failed to load goals:', error);
    // 全局拦截器已提示
  } finally {
    if (current === generation) loading.value = false;
  }
};

onMounted(() => {
  loadData();
});

// Actions
const handleSearch = () => {
  loadData();
};

const clearFilters = () => {
  filters.value = {
    keyword: '',
    type: undefined,
    status: undefined,
  };
  loadData();
};

const handleAdd = () => editorRef.value?.open();
const handleEdit = (item: GoalEntity) => {
  if (!item.id || !pendingPins.value.has(item.id)) editorRef.value?.open(item);
};
function applyGoalChange(
  rows: GoalEntity[],
  filters: GoalQueryParams,
  id: string,
  record: GoalEntity | null,
) {
  const index = rows.findIndex((item) => item.id === id);
  const { keyword, status, type } = filters;
  const matches =
    record &&
    (!status || goalDisplayStatus(record) === status) &&
    (!type || record.type === type) &&
    (!keyword ||
      [record.title, record.description, record.tags?.join(' ')].some((value) =>
        value?.toLocaleLowerCase().includes(keyword.toLocaleLowerCase()),
      ));
  if (!matches) {
    if (index !== -1) rows.splice(index, 1);
    return;
  }
  if (index === -1) {
    rows.unshift(record);
  } else {
    rows.splice(index, 1, record);
  }
}
const handleSaved = (record: GoalEntity) => {
  if (!record.id) return;
  if (loading.value) queryChanges.set(record.id, record);
  applyGoalChange(goals.value, displayedFilters, record.id, record);
};
const handleDeleted = (id: string) => {
  if (loading.value) queryChanges.set(id, null);
  applyGoalChange(goals.value, displayedFilters, id, null);
};
const handleDelete = (id: string) => {
  appDialog.confirm({
    title: '确定要删除这个目标吗？',
    okText: '删除',
    cancelText: '取消',
    okType: 'danger',
    onOk: async () => {
      await deleteGoals([id]);
      handleDeleted(id);
      message.success('删除成功');
    },
  });
};
const handlePin = async (item: GoalEntity) => {
  const id = item.id;
  if (!id || pendingPins.value.has(id)) return;
  const pinned = item.isPinned === 1 ? 0 : 1;
  pendingPins.value.set(id, pinned);
  try {
    handleSaved(await setGoalPinned(id, pinned));
  } catch {
    // 请求客户端统一提示错误，保留原固定状态。
  } finally {
    pendingPins.value.delete(id);
  }
};

const calculateProgress = goalProgressPercent;
function goalDates(item: GoalEntity) {
  const start = item.periodStart || item.startDate?.slice(0, 10);
  const end = item.periodEnd || item.endDate?.slice(0, 10);
  if (!start && !end) return '无期限';
  if (start && start === end) return start;
  const sameYear = start && end && start.slice(0, 4) === end.slice(0, 4);
  const short =
    sameYear && item.type < 6 && start.startsWith(dayjs().format('YYYY'));
  return `${short ? start.slice(5) : start || '不限'} ~ ${
    sameYear ? end.slice(5) : end || '不限'
  }`;
}
function goalPeriod(item: GoalEntity) {
  if (!item.cycleRule) return typeMap[item.type]?.label;
  const interval = item.cycleRule.interval;
  return `每${interval > 1 ? interval : ''}${cycleUnits[item.type - 1]}`;
}
function goalStatus(item: GoalEntity) {
  if (item.progressError && item.currentValue == null) return '统计失败';
  const status = goalDisplayStatus(item);
  if (item.cycleRule && item.status !== 'completed') {
    if (item.cycleState === 'ended') return '已结束';
    if (item.cycleState === 'skipped') return '跳过';
    if (item.cycleState === 'paused') return '已暂停';
    if (status === 'completed') return '本期达标';
  }
  return statusMap[status]?.label;
}
function showProgress(item: GoalEntity) {
  return (
    item.currentValue != null ||
    (!item.cycleRule && !item.viewMeasure && item.progressMode !== 'graphql')
  );
}
function goalValue(item: GoalEntity) {
  if (item.cycleRule) return item.progressError ? '' : cycleSummary(item);
  if (item.currentValue == null || !item.targetValue) return '';
  return (
    String(item.currentValue) +
    (item.targetOperator === 'gt' ? ' · 目标 ＞ ' : ' / ') +
    item.targetValue
  );
}
function todayProgress(item: GoalEntity) {
  const values = item.todayValues;
  const rule = item.cycleRule;
  if (!rule || rule.mode === 'total' || !values?.length || item.progressError)
    return '';
  if (values.length === 1)
    return `今日 ${values[0]} / ${
      rule.conditions[0]?.value
    }${item.conditionUnits?.[0] ?? ''}`;
  const met = values.filter(
    (v, i) => Number(v) >= Number(rule.conditions[i]?.value),
  ).length;
  return `今日已达 ${met} 项，需 ${rule.required} 项`;
}

const getStatusBadgeColor = (status: ProgressStatus) => {
  switch (status) {
    case PROGRESS_STATUS.COMPLETED: {
      return 'bg-green-500';
    }
    case PROGRESS_STATUS.IN_PROGRESS: {
      return 'bg-blue-500';
    }
    case PROGRESS_STATUS.NOT_STARTED: {
      return 'bg-gray-400';
    }
    case PROGRESS_STATUS.ON_HOLD: {
      return 'bg-orange-500';
    }
    default: {
      return 'bg-gray-400';
    }
  }
};
</script>

<template>
  <div class="min-h-full bg-background/50 p-4">
    <!-- Filters -->
    <div class="mb-6 flex flex-wrap items-center gap-3">
      <AInput
        v-model:value="filters.keyword"
        placeholder="搜索标题、描述、标签..."
        class="min-w-48 flex-1 sm:max-w-96"
        allow-clear
        @press-enter="handleSearch"
      >
        <template #prefix><SearchOutlined class="text-gray-400" /></template>
      </AInput>

      <ASelect
        v-model:value="filters.type"
        placeholder="类型"
        class="w-28"
        allow-clear
        @change="handleSearch"
      >
        <ASelectOption :value="1">日</ASelectOption>
        <ASelectOption :value="2">周</ASelectOption>
        <ASelectOption :value="3">月</ASelectOption>
        <ASelectOption :value="4">季度</ASelectOption>
        <ASelectOption :value="5">半年</ASelectOption>
        <ASelectOption :value="6">年度</ASelectOption>
        <ASelectOption :value="7">三年</ASelectOption>
        <ASelectOption :value="8">五年</ASelectOption>
        <ASelectOption :value="9">十年</ASelectOption>
        <ASelectOption :value="10">终生</ASelectOption>
      </ASelect>

      <ASelect
        v-model:value="filters.status"
        placeholder="状态"
        class="w-28"
        allow-clear
        @change="handleSearch"
      >
        <ASelectOption :value="PROGRESS_STATUS.NOT_STARTED">
          待开始
        </ASelectOption>
        <ASelectOption :value="PROGRESS_STATUS.IN_PROGRESS">
          进行中
        </ASelectOption>
        <ASelectOption :value="PROGRESS_STATUS.COMPLETED">
          已完成
        </ASelectOption>
        <ASelectOption :value="PROGRESS_STATUS.ON_HOLD">搁置</ASelectOption>
      </ASelect>

      <div class="flex items-center gap-2">
        <AButton type="primary" :loading="loading" @click="handleSearch">
          搜索
        </AButton>
        <AButton type="text" @click="clearFilters">重置</AButton>
      </div>
    </div>

    <!-- Card Grid -->
    <ContentLoading
      v-if="loading && !hasLoaded"
      min-height="calc(100vh - 200px)"
    />
    <template v-else>
      <div v-if="goals.length === 0" class="py-20 text-center text-gray-400">
        <AEmpty description="暂无目标记录" />
      </div>

      <div
        v-else
        class="grid grid-cols-2 gap-4 min-[480px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
      >
        <div
          v-for="item in sortedGoals"
          :key="item.id"
          class="apple-card home-pin-surface group relative flex cursor-pointer flex-col justify-between rounded-2xl border border-border bg-card p-4 sm:p-6"
          @click="handleEdit(item)"
          @contextmenu.prevent="handleDelete(item.id!)"
        >
          <!-- Card Header -->
          <div>
            <div class="mb-2 flex flex-wrap items-center justify-between">
              <ATag
                :color="typeMap[item.type]?.color || 'default'"
                class="m-0 border-0 font-medium"
              >
                {{ goalPeriod(item) }}
              </ATag>
              <div class="flex items-center gap-1.5">
                <HomePinButton
                  class="!h-11 !w-11"
                  :pinned="isPinned(item)"
                  :disabled="pendingPins.has(item.id!)"
                  reveal-on-hover
                  @toggle="handlePin(item)"
                />
                <div
                  class="h-2 w-2 rounded-full"
                  :class="getStatusBadgeColor(goalDisplayStatus(item))"
                ></div>
                <span class="whitespace-nowrap text-xs text-muted-foreground">{{
                  goalStatus(item)
                }}</span>
              </div>
            </div>
            <h3
              class="mb-2 line-clamp-2 text-lg font-bold text-card-foreground"
              :title="item.title"
            >
              {{ item.title }}
            </h3>

            <!-- Tags -->
            <div class="mb-3 flex flex-wrap gap-1.5" v-if="item.tags?.length">
              <span
                v-for="tag in item.tags"
                :key="tag"
                class="rounded bg-secondary px-2 py-0.5 text-xs text-secondary-foreground"
              >
                {{ tag }}
              </span>
            </div>

            <p
              class="mb-4 line-clamp-3 text-sm text-muted-foreground"
              v-if="item.description"
            >
              {{ item.description }}
            </p>
          </div>

          <!-- Card Footer -->
          <div class="mt-3">
            <p
              v-if="item.progressError"
              role="alert"
              class="mb-2 break-all text-xs text-destructive"
            >
              {{ item.progressError }}
            </p>
            <p
              v-if="goalValue(item)"
              class="mb-1 break-all text-base font-medium tabular-nums"
            >
              {{ goalValue(item) }}
            </p>
            <p
              v-if="todayProgress(item)"
              class="mb-1 text-sm text-muted-foreground"
            >
              {{ todayProgress(item) }}
            </p>
            <div
              class="mb-2 flex items-center justify-between text-xs text-muted-foreground"
            >
              <div class="flex items-center gap-1">
                <CalendarOutlined />
                <span>{{ goalDates(item) }}</span>
              </div>
              <span
                class="font-medium"
                :class="{
                  'text-success':
                    goalDisplayStatus(item) === PROGRESS_STATUS.COMPLETED,
                }"
              >
                {{ !showProgress(item) ? '—' : `${calculateProgress(item)}%` }}
              </span>
            </div>
            <AProgress
              v-if="showProgress(item)"
              :percent="calculateProgress(item)"
              :show-info="false"
              size="small"
              :status="
                goalDisplayStatus(item) === PROGRESS_STATUS.COMPLETED
                  ? 'success'
                  : item.status === PROGRESS_STATUS.ON_HOLD
                    ? 'normal'
                    : 'active'
              "
            />
          </div>
        </div>
      </div>
    </template>

    <GoalEditor ref="editorRef" @saved="handleSaved" @deleted="handleDeleted" />

    <GlobalFloatBtn @click="handleAdd" />
  </div>
</template>

<style scoped>
.apple-card {
  border: 1px solid transparent;
  box-shadow:
    0 1px 3px rgb(0 0 0 / 8%),
    0 2px 6px rgb(0 0 0 / 4%);
  transform: scale(1);
  transition:
    transform 0.35s cubic-bezier(0.25, 0.1, 0.25, 1),
    box-shadow 0.35s cubic-bezier(0.25, 0.1, 0.25, 1),
    border-color 0.35s cubic-bezier(0.25, 0.1, 0.25, 1);
  will-change: transform, box-shadow;
}

.apple-card:hover {
  border-color: rgb(0 0 0 / 6%);
  box-shadow:
    0 4px 12px rgb(0 0 0 / 10%),
    0 8px 24px rgb(0 0 0 / 6%),
    0 16px 48px rgb(0 0 0 / 4%);
  transform: scale(1.005);
}

.line-clamp-2 {
  display: -webkit-box;
  overflow: hidden;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.line-clamp-3 {
  display: -webkit-box;
  overflow: hidden;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
}
</style>
