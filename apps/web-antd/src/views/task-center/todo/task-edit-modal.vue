<script setup lang="ts">
import type { Task, TaskProject } from '#/api/core/todo';

import { computed, onMounted, ref, watch } from 'vue';

import { ArrowDown, ArrowUp, Plus, X } from '@vben/icons';

import { StarFilled, StarOutlined } from '@ant-design/icons-vue';
import { Button, Checkbox, Input, Select, Textarea } from 'ant-design-vue';

import {
  createTask,
  deleteTask,
  getTaskProjects,
  taskPages,
  updateTask,
} from '#/api/core/todo';
import { AppModal, AppModalDelete } from '#/components/app-modal';

import {
  priorities,
  stages,
  taskDraft,
  taskPayload,
  validateDraft,
} from './board';
import CoverPicker from './CoverPicker.vue';

const props = defineProps<{
  projectId?: string;
  projects?: TaskProject[];
  starred?: boolean;
  status?: number;
  task?: Task;
}>();
const emit = defineEmits<{
  close: [];
  deleted: [id: string];
  saved: [task: Task];
}>();
// 每次打开单独挂载，版本号始终对应打开时的快照。
const original = props.task;
const draft = ref(taskDraft(original, props.projectId, props.status));
if (!original && props.starred) draft.value.isStarred = 1;
const saving = ref(false);
const failed = ref(false);
const error = ref('');
const homeProjects = ref<TaskProject[]>([]);
const loading = ref(!props.projects);
const projectError = ref(false);
const fetchProjects = taskPages(getTaskProjects);

async function loadProjects() {
  if (props.projects) return;
  loading.value = true;
  projectError.value = false;
  try {
    homeProjects.value = await fetchProjects();
  } catch {
    projectError.value = true;
  } finally {
    loading.value = false;
  }
}
onMounted(loadProjects);
const projectOptions = computed(() => [
  { label: '独立任务', value: '' },
  ...(props.projects ?? homeProjects.value).map((p) => ({
    label: p.name,
    value: p.id,
  })),
]);
watch(
  () => draft.value.plannedDate,
  (day) => {
    if (!day) {
      draft.value.start = '';
      draft.value.end = '';
    }
  },
);
watch(
  () => draft.value.start,
  (time) => {
    if (!time) draft.value.end = '';
  },
);
let seq = 0;
function addStep() {
  draft.value.steps.push({
    id: undefined,
    key: `new${++seq}`,
    title: '',
    isCompleted: 0,
  });
}
function shift(i: number, offset: number) {
  const steps = draft.value.steps;
  const [step] = steps.splice(i, 1);
  if (step) steps.splice(i + offset, 0, step);
}
async function save() {
  if (saving.value || loading.value || projectError.value) return;
  error.value = validateDraft(draft.value);
  if (error.value) return;
  const data = taskPayload(draft.value);
  saving.value = true;
  try {
    const task = original
      ? await updateTask(original.id, { ...data, version: original.version })
      : await createTask(data);
    emit('saved', task);
  } catch {
    failed.value = true;
  } finally {
    saving.value = false;
  }
}
async function remove() {
  if (!original) return;
  try {
    await deleteTask(original.id, original.version);
    emit('deleted', original.id);
  } catch {
    failed.value = true;
  }
}
</script>
<template>
  <AppModal
    open
    :title="original ? '编辑任务' : '添加任务'"
    :width="530"
    :ok-text="original ? '保存修改' : '添加任务'"
    :confirm-loading="saving"
    :ok-button-props="{ disabled: loading || projectError }"
    @cancel="emit('close')"
    @ok="save"
  >
    <div class="grid min-w-0 grid-cols-2 gap-x-3 gap-y-4">
      <div class="col-span-2 flex items-end gap-2">
        <label class="flex-1">
          <span
            ><span class="mr-1 text-destructive" aria-hidden="true">*</span
            >任务名称</span
          >
          <Input
            v-model:value="draft.title"
            autofocus
            aria-label="任务名称"
            aria-required="true"
            placeholder="准备做什么？"
            :maxlength="100"
          />
        </label>
        <Button
          type="text"
          :aria-label="draft.isStarred === 1 ? '取消关注' : '关注'"
          @click="draft.isStarred = 1 - draft.isStarred"
        >
          <StarFilled
            v-if="draft.isStarred === 1"
            class="text-amber-500"
          /><StarOutlined v-else />
        </Button>
      </div>
      <label class="col-span-2"
        >所属项目
        <Button v-if="projectError" type="link" @click="loadProjects"
          >项目加载失败，重试</Button
        >
        <Select
          v-else
          v-model:value="draft.projectId"
          aria-label="所属项目"
          :loading="loading"
          class="w-full"
          :options="projectOptions"
          show-search
          option-filter-prop="label"
        />
      </label>
      <label
        >阶段<Select
          v-model:value="draft.status"
          aria-label="阶段"
          class="w-full"
          :options="stages.map((label, value) => ({ label, value }))"
      /></label>
      <label
        >优先级<Select
          v-model:value="draft.priority"
          aria-label="优先级"
          class="w-full"
          :options="priorities.map((label, value) => ({ label, value }))"
      /></label>
      <label
        >计划日期<input
          v-model="draft.plannedDate"
          type="date"
          aria-label="计划日期"
      /></label>
      <label
        >截止日期<input
          v-model="draft.dueDate"
          type="date"
          aria-label="截止日期"
      /></label>
      <label
        >开始时间<input
          v-model="draft.start"
          type="time"
          aria-label="开始时间"
          :disabled="!draft.plannedDate"
      /></label>
      <label
        >结束时间<input
          v-model="draft.end"
          type="time"
          aria-label="结束时间"
          :disabled="!draft.start"
      /></label>
      <small
        v-if="draft.dueDate && draft.plannedDate > draft.dueDate"
        class="col-span-2 text-warning"
        >计划日期晚于截止日期</small
      >
      <div class="col-span-2 space-y-2">
        <CoverPicker
          v-model="draft.coverKey"
          label="卡片封面"
          :disabled="saving"
        />
      </div>
      <Textarea
        v-model:value="draft.remark"
        aria-label="备注"
        placeholder="备注"
        :maxlength="1000"
        :rows="2"
        class="col-span-2"
      />
      <div class="col-span-2">
        <div class="flex items-center justify-between">
          任务步骤<Button type="text" aria-label="添加步骤" @click="addStep">
            <Plus :size="17" />
          </Button>
        </div>
        <div
          v-for="(s, i) in draft.steps"
          :key="s.key"
          class="mt-2 flex items-center gap-1"
          data-enter-submit="ignore"
        >
          <Checkbox
            :checked="s.isCompleted === 1"
            :aria-label="`完成步骤 ${i + 1}`"
            @change="s.isCompleted = 1 - s.isCompleted"
          />
          <Input
            v-model:value="s.title"
            :maxlength="100"
            :aria-label="`步骤名称 ${i + 1}`"
            placeholder="步骤名称"
          />
          <Button
            type="text"
            size="small"
            aria-label="上移步骤"
            :disabled="i === 0"
            @click="shift(i, -1)"
          >
            <ArrowUp :size="14" />
          </Button>
          <Button
            type="text"
            size="small"
            aria-label="下移步骤"
            :disabled="i === draft.steps.length - 1"
            @click="shift(i, 1)"
          >
            <ArrowDown :size="14" />
          </Button>
          <Button
            type="text"
            size="small"
            danger
            aria-label="移除步骤"
            @click="draft.steps.splice(i, 1)"
          >
            <X :size="15" />
          </Button>
        </div>
      </div>
      <div
        v-if="error || failed"
        role="alert"
        class="col-span-2 text-destructive"
      >
        {{
          error || '操作失败，草稿已保留。若版本冲突，请取消后刷新并重新编辑。'
        }}
      </div>
    </div>
    <template #footer-leading>
      <AppModalDelete
        v-if="original"
        title="确定删除任务及全部步骤？"
        :action="remove"
      />
    </template>
  </AppModal>
</template>
<style scoped>
label {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
}

input[type='date'],
input[type='time'] {
  width: 100%;
  min-width: 0;
  height: 32px;
  padding: 4px 8px;
  color: inherit;
  background: transparent;
  border: 1px solid hsl(var(--border));
  border-radius: var(--radius);
}

:global(.dark) input[type='date'],
:global(.dark) input[type='time'] {
  color-scheme: dark;
}

input:disabled {
  opacity: 0.5;
}
</style>
