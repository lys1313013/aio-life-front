<script setup lang="ts">
import type { StateChange } from './board';

import type { Task, TaskProject } from '#/api/core/todo';

import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';

import {
  ArrowLeft,
  ChevronDown,
  ChevronRight,
  Plus,
  RotateCw,
  Search,
  Settings,
} from '@vben/icons';

import {
  DeleteOutlined,
  EditOutlined,
  SlidersOutlined,
} from '@ant-design/icons-vue';
import {
  Button,
  Checkbox,
  Input,
  message,
  Popconfirm,
  Popover,
} from 'ant-design-vue';
import dayjs from 'dayjs';

import {
  changeTaskState,
  deleteTaskProject,
  getTaskList,
  getTaskProjects,
  taskPages,
} from '#/api/core/todo';
import { AppModal } from '#/components/app-modal';
import CardBlock from '#/components/CardBlock.vue';
import { useActiveRequest } from '#/composables/useActiveRequest';
import { cardBlocks } from '#/utils/card-blocks';

import { glyph, image } from './artwork';
import {
  boardTasks,
  percent,
  previewState,
  projectSummaries,
  stages,
} from './board';
import ProjectEditor from './ProjectEditor.vue';
import TaskEditModal from './task-edit-modal.vue';
import TaskCard from './TaskCard.vue';

const tasks = ref<Task[]>([]);
const projects = ref<TaskProject[]>([]);
const partial = ref(false);
const projectMap = computed(() =>
  partial.value
    ? new Map(projects.value.map((p) => [p.id, p]))
    : projectSummaries(projects.value, tasks.value),
);
const scope = ref('all');
const current = computed(() => projectMap.value.get(scope.value));
const independent = computed(() => tasks.value.filter((t) => !t.projectId));
const rows = computed(() =>
  scope.value === 'all'
    ? tasks.value
    : scope.value === 'solo'
      ? independent.value
      : tasks.value.filter((t) => t.projectId === scope.value),
);
const grid = ref<HTMLElement>();
const today = ref(dayjs().format('YYYY-MM-DD'));
const clock = setInterval(() => {
  today.value = dayjs().format('YYYY-MM-DD');
}, 60_000);
onUnmounted(() => clearInterval(clock));

const busy = ref(new Set<string>());
const deleting = ref(new Set<string>());
const retry = ref(false);
const updatedDuringLoad = new Set<string>();
const resumeAfterWrite = ref(false);
function pageRequests() {
  const list = taskPages(getTaskList);
  const catalog = taskPages(getTaskProjects);
  return async (current: () => boolean): Promise<[Task[], TaskProject[]]> => {
    const [first, groups] = await Promise.all([list.first(), catalog(current)]);
    if (!first.hasMore || !current()) return [first.items, groups];
    // 首次打开时即使还有后页也可以操作第一批。刷新保留已显示的完整看板。
    if (!loaded.value) {
      tasks.value = first.items;
      projects.value = groups;
      partial.value = true;
    }
    return [await list(current), groups];
  };
}
let pages = pageRequests();
function fetchBoard(): Promise<[Task[], TaskProject[]]> {
  const version = request.version();
  return pages(() => request.current(version));
}
const request = useActiveRequest({
  initialLoading: true,
  enabled: () => busy.value.size === 0 && deleting.value.size === 0,
  fetch: fetchBoard,
  apply([list, catalog]) {
    // 翻页不会改变任务排序。状态或步骤写入优先于首批已读的旧值。
    const local = new Map(
      tasks.value
        .filter((task) => updatedDuringLoad.has(task.id))
        .map((task) => [task.id, task]),
    );
    tasks.value =
      local.size > 0 ? list.map((row) => local.get(row.id) ?? row) : list;
    updatedDuringLoad.clear();
    partial.value = false;
    projects.value = catalog;
    retry.value = false;
    if (scope.value !== 'all' && scope.value !== 'solo' && !current.value)
      go('all');
  },
  onError: () => {
    retry.value = true;
  },
  onSettled: () => {
    if (!retry.value) pages = pageRequests();
  },
});
const { loading } = request;
const loaded = computed(() => request.loaded.value || partial.value);
function refresh() {
  void request.load();
}
function invalidate() {
  request.invalidate();
  pages = pageRequests();
  updatedDuringLoad.clear();
  // 首批展示期间增删记录会移动后页边界，写入落定后再补齐。
  if (partial.value) resumeAfterWrite.value = true;
}
watch(
  () =>
    resumeAfterWrite.value &&
    busy.value.size === 0 &&
    deleting.value.size === 0,
  (ready) => {
    if (!ready) return;
    resumeAfterWrite.value = false;
    refresh();
  },
);
onMounted(refresh);

function initialView() {
  return {
    stars: false,
    hideDone: false,
    compact: false,
    sort: false,
    keyword: '',
    lane: 0,
    changed: new Set<string>(),
    search: false,
  };
}
const views = new Map<
  string,
  { filters: ReturnType<typeof initialView>; scroll: number }
>();
const view = ref(initialView());
const selected = computed(() => boardTasks(rows.value, view.value));
const filtered = computed(
  () => view.value.stars || view.value.hideDone || !!view.value.keyword.trim(),
);
const lanes = computed(() =>
  stages
    .map((name, status) => {
      const items = selected.value.filter((t) => t.status === status);
      return { name, status, items, blocks: cardBlocks(items) };
    })
    .filter((l) => !view.value.hideDone || l.status !== 2),
);
watch(
  () => view.value.hideDone,
  (hide) => {
    if (hide && view.value.lane === 2) view.value.lane = 0;
  },
);
const manager = ref(false);
function go(id: string) {
  manager.value = false;
  if (scope.value === id) return;
  views.set(scope.value, {
    filters: view.value,
    scroll: grid.value?.scrollTop ?? 0,
  });
  const previous = views.get(id);
  scope.value = id;
  view.value = previous?.filters ?? initialView();
  void nextTick(() => {
    if (grid.value) grid.value.scrollTop = previous?.scroll ?? 0;
  });
}
function toggleSteps(id: string) {
  if (!view.value.changed.delete(id)) view.value.changed.add(id);
}
function selectLane(lane: number) {
  view.value.lane = lane;
  if (grid.value) grid.value.scrollTop = 0;
}
const editor = ref<{ status: number; task?: Task }>();
function edit(task?: Task, status = 0) {
  if (task && busy.value.has(task.id)) return;
  editor.value = { task, status };
}
function replace(task: Task) {
  // 项目名称不属于任务版本，迟到的写入响应不能恢复旧名称。
  const project = task.projectId && projectMap.value.get(task.projectId);
  const item = project ? { ...task, projectName: project.name } : task;
  const i = tasks.value.findIndex((t) => t.id === task.id);
  if (i === -1) tasks.value.unshift(item);
  else tasks.value[i] = item;
}
function saved(task: Task) {
  invalidate();
  editor.value = undefined;
  replace(task);
  reveal(task);
}
const revealId = ref('');
function reveal(task: Task) {
  if (selected.value.some((t) => t.id === task.id)) {
    view.value.lane = task.status;
    revealId.value = task.id;
    void nextTick(() => {
      grid.value
        ?.querySelector(`[data-task="${task.id}"]`)
        ?.scrollIntoView({ block: 'nearest' });
      revealId.value = '';
    });
  } else {
    message.info(
      rows.value.some((t) => t.id === task.id)
        ? '当前筛选已隐藏这项任务'
        : '已移出当前分组',
    );
  }
}
function removed(id: string) {
  invalidate();
  editor.value = undefined;
  tasks.value = tasks.value.filter((t) => t.id !== id);
}
async function patch(task: Task, change: StateChange) {
  if (
    busy.value.has(task.id) ||
    (task.projectId && deleting.value.has(task.projectId))
  )
    return;
  const origin = view.value;
  busy.value.add(task.id);
  if (partial.value) updatedDuringLoad.add(task.id);
  else invalidate();
  replace(previewState(task, change));
  try {
    const result = await changeTaskState(task.id, {
      version: task.version,
      ...change,
    });
    replace(result);
    if (origin === view.value) {
      if (!selected.value.some((t) => t.id === result.id)) {
        message.info('当前筛选已隐藏这项任务');
      } else if (change.status != null && origin.lane === task.status) {
        view.value.lane = result.status;
      }
    }
  } catch {
    replace(task);
    retry.value = true;
  } finally {
    busy.value.delete(task.id);
  }
}
const over = ref<number>();
function drop(e: DragEvent, status: number) {
  over.value = undefined;
  const id = e.dataTransfer?.getData('application/x-task-id');
  const task = selected.value.find((t) => t.id === id);
  if (task && task.status !== status) void patch(task, { status });
}
const projectEditor = ref<{ project?: TaskProject }>();
function projectSaved(p: TaskProject) {
  invalidate();
  projectEditor.value = undefined;
  const i = projects.value.findIndex((item) => item.id === p.id);
  if (i === -1) {
    projects.value.unshift(p);
    go(p.id);
  } else {
    projects.value[i] = p;
    for (const task of tasks.value)
      if (task.projectId === p.id) task.projectName = p.name;
  }
}
function blocked(id: string) {
  return (
    deleting.value.has(id) ||
    tasks.value.some((t) => t.projectId === id && busy.value.has(t.id))
  );
}
async function removeProject(p: TaskProject) {
  if (blocked(p.id)) return;
  deleting.value.add(p.id);
  invalidate();
  try {
    await deleteTaskProject(p.id, p.version);
    if (scope.value === p.id) go('all');
    projects.value = projects.value.filter((item) => item.id !== p.id);
    tasks.value = tasks.value.map((t) =>
      t.projectId === p.id
        ? { ...t, projectId: null, projectName: null, version: t.version + 1 }
        : t,
    );
    views.delete(p.id);
  } catch {
    retry.value = true;
  } finally {
    deleting.value.delete(p.id);
  }
}
function toggleSearch() {
  view.value.search = !view.value.search;
  if (!view.value.search) view.value.keyword = '';
}
</script>
<template>
  <div class="board" @dragend="over = undefined">
    <div class="toolbar">
      <div class="min-w-0 flex-1">
        <div class="heading flex items-center gap-3">
          <button
            v-if="scope !== 'all'"
            class="inline-flex shrink-0 items-center gap-1 text-muted-foreground"
            aria-label="返回全部任务"
            @click="go('all')"
          >
            <ArrowLeft :size="18" /><span class="back-text">全部任务</span>
          </button>
          <button
            v-if="current"
            aria-label="切换项目"
            class="headline flex min-w-0 items-center gap-1"
            @click="manager = true"
          >
            <span class="truncate">{{ current.name }}</span
            ><ChevronDown :size="17" />
          </button>
          <h2 v-else class="headline">
            {{ scope === 'solo' ? '独立任务' : '全部任务' }}
          </h2>
          <button
            v-if="scope === 'all' && loaded"
            class="solo"
            aria-label="查看独立任务"
            @click="go('solo')"
          >
            独立任务 {{ partial ? '…' : independent.length
            }}<ChevronRight :size="13" />
          </button>
        </div>
        <div v-if="partial || !current || filtered" class="summary">
          <span v-if="partial" role="status">{{
            retry && !loading ? '部分任务未加载' : '正在加载其余任务'
          }}</span>
          <template v-else-if="loaded">
            {{
              filtered
                ? `筛选出 ${selected.length} 项，共 ${rows.length} 项`
                : `${rows.length} 项任务 · 已完成 ${
                    rows.filter((t) => t.status === 2).length
                  } 项`
            }}
          </template>
        </div>
      </div>
      <Button
        v-if="loaded"
        type="text"
        shape="circle"
        :aria-label="retry ? '重新加载任务' : '刷新任务'"
        :class="{ 'text-destructive': retry }"
        @click="refresh"
      >
        <RotateCw :size="16" :class="{ 'animate-spin': loading }" />
      </Button>
      <Button
        type="text"
        shape="circle"
        aria-label="搜索任务"
        :class="{ 'text-primary': view.search }"
        @click="toggleSearch"
      >
        <Search :size="18" />
      </Button>
      <Popover trigger="click" placement="bottomRight">
        <template #content>
          <div class="grid gap-3 p-1">
            <Checkbox v-model:checked="view.stars">只看关注</Checkbox>
            <Checkbox v-model:checked="view.hideDone">隐藏已完成</Checkbox>
            <Checkbox v-model:checked="view.sort">按计划日期排序</Checkbox>
            <Checkbox v-model:checked="view.compact">隐藏卡片封面</Checkbox>
          </div>
        </template>
        <Button
          type="text"
          shape="circle"
          aria-label="筛选与排序"
          :class="{
            'text-primary':
              view.stars || view.hideDone || view.sort || view.compact,
          }"
        >
          <SlidersOutlined />
        </Button>
      </Popover>
      <Button
        type="primary"
        aria-label="添加任务"
        :disabled="!loaded"
        @click="edit()"
      >
        <Plus :size="18" /><span class="add-text">添加任务</span>
      </Button>
    </div>
    <Input
      v-if="view.search"
      v-model:value="view.keyword"
      autofocus
      allow-clear
      class="mb-3"
      placeholder="搜索任务、步骤或项目"
      aria-label="搜索"
    />
    <div
      v-if="retry && !loaded"
      class="flex items-center justify-center"
      role="alert"
    >
      <Button type="link" :loading="loading" @click="refresh">
        重新加载任务
      </Button>
    </div>
    <template v-if="!loaded">
      <div v-if="!retry" aria-label="正在加载任务" class="flex gap-2">
        <div
          v-for="n in 3"
          :key="n"
          class="h-9 w-24 animate-pulse rounded-lg bg-card"
        ></div>
      </div>
    </template>
    <div
      v-else-if="current"
      class="banner"
      :style="{ '--project': current.color }"
    >
      <img
        v-if="image(current.coverKey)"
        :src="image(current.coverKey)"
        class="banner-art"
        alt=""
      />
      <component
        :size="96"
        :is="glyph(current.icon)"
        v-else
        class="absolute right-[25%] rotate-12 text-8xl opacity-30"
        :style="{ color: current.color }"
      />
      <div class="relative z-10 grid w-44 max-w-[55%] gap-1">
        <span class="text-xs text-muted-foreground">项目进度</span>
        <strong class="text-3xl"
          >{{ percent(current.completedCount, current.totalCount) }}%</strong
        >
        <div class="track">
          <div
            :style="{
              width: `${percent(current.completedCount, current.totalCount)}%`,
            }"
          ></div>
        </div>
        <span class="text-xs"
          >{{ current.completedCount }} /
          {{ current.totalCount }} 项已完成</span
        >
      </div>
      <div class="absolute right-3 top-3 z-10 flex rounded-full bg-card/95 p-1">
        <Button
          type="text"
          shape="circle"
          aria-label="编辑项目"
          :disabled="blocked(current.id)"
          @click="projectEditor = { project: current }"
        >
          <EditOutlined />
        </Button>
        <Popconfirm
          :title="`删除「${current.name}」？全部任务将保留为独立任务。`"
          ok-text="删除"
          @confirm="removeProject(current)"
        >
          <Button
            type="text"
            shape="circle"
            danger
            aria-label="删除项目"
            :loading="deleting.has(current.id)"
            :disabled="blocked(current.id)"
          >
            <DeleteOutlined />
          </Button>
        </Popconfirm>
      </div>
    </div>
    <div v-else-if="scope === 'all'" class="projects">
      <span class="project-count">我的项目 {{ projects.length }}</span>
      <div class="flex min-w-0 flex-1 gap-2 overflow-auto py-1">
        <button
          v-for="p in projects"
          :key="p.id"
          class="chip"
          :title="p.name"
          @click="go(p.id)"
        >
          <component
            :size="13"
            :is="glyph(p.icon)"
            :style="{ color: p.color }"
          /><span class="truncate">{{ p.name }}</span
          ><ChevronRight :size="13" class="text-muted-foreground" />
        </button>
        <small
          v-if="projects.length === 0"
          class="self-center text-muted-foreground"
          >可先记录独立任务</small
        >
      </div>
      <Button aria-label="新建项目" @click="projectEditor = {}">
        <Plus :size="15" /><span class="action-text">新建项目</span>
      </Button>
      <Button type="text" aria-label="管理项目" @click="manager = true">
        <Settings :size="16" /><span class="action-text">管理项目</span>
      </Button>
    </div>
    <div v-if="loaded" class="lane-tabs">
      <button
        v-for="lane in lanes"
        :key="lane.status"
        :aria-pressed="view.lane === lane.status"
        @click="selectLane(lane.status)"
      >
        {{ lane.name }} {{ partial ? '…' : lane.items.length }}
      </button>
    </div>
    <div ref="grid" class="lanes" :class="{ two: view.hideDone }">
      <div
        v-for="lane in lanes"
        :key="lane.status"
        :data-lane="lane.status"
        class="lane"
        :class="{
          inactive: lane.status !== view.lane,
          over: lane.status === over,
        }"
        @dragover.prevent="over = lane.status"
        @drop.prevent="drop($event, lane.status)"
      >
        <div class="lane-head">
          <span class="dot"></span>{{ lane.name
          }}<span
            class="rounded-md bg-muted px-2 text-xs text-muted-foreground"
            >{{ partial ? '…' : lane.items.length }}</span
          >
          <Button
            type="text"
            shape="circle"
            class="ml-auto"
            :aria-label="`添加到${lane.name}`"
            :disabled="!loaded"
            @click="edit(undefined, lane.status)"
          >
            <Plus :size="17" />
          </Button>
        </div>
        <template v-if="!loaded || (partial && lane.items.length === 0)">
          <div
            v-if="!retry"
            class="animate-pulse space-y-4 rounded-xl bg-card p-4"
          >
            <div class="h-20 rounded-lg bg-muted"></div>
            <div class="h-4 w-3/4 rounded bg-muted"></div>
            <div class="h-3 w-1/3 rounded bg-muted"></div>
          </div>
        </template>
        <button
          v-else-if="lane.items.length === 0"
          class="empty"
          @click="edit(undefined, lane.status)"
        >
          <Plus :size="15" />添加任务
        </button>
        <CardBlock
          v-for="block in lane.blocks"
          :key="block.key"
          :initial="block.start === 0"
          :reveal="!!revealId && block.rows.some((row) => row.id === revealId)"
          :estimate="block.rows.length * 124"
        >
          <TaskCard
            v-for="task in block.rows"
            :key="task.id"
            :data-task="task.id"
            :task="task"
            :today="today"
            :project="
              task.projectId ? projectMap.get(task.projectId) : undefined
            "
            :compact="view.compact"
            :detail="!!current"
            :busy="
              busy.has(task.id) ||
              !!(task.projectId && deleting.has(task.projectId))
            "
            :expanded="!!current !== view.changed.has(task.id)"
            @edit="edit(task)"
            @assign="edit(task)"
            @expand="toggleSteps(task.id)"
            @project="
              go($event);
              view.changed.delete(task.id);
              reveal(task);
            "
            @patch="patch(task, $event)"
          />
        </CardBlock>
      </div>
    </div>

    <AppModal
      v-model:open="manager"
      title="管理项目"
      :width="510"
      :footer="null"
    >
      <div class="mb-4 flex items-center justify-between">
        <strong>我的项目 {{ projects.length }}</strong
        ><Button type="primary" @click="projectEditor = {}">
          <Plus :size="16" />新建项目
        </Button>
      </div>
      <div
        v-for="p in projectMap.values()"
        :key="p.id"
        class="flex items-center gap-2 py-2"
      >
        <button
          class="flex min-w-0 flex-1 items-center gap-3 text-left"
          @click="go(p.id)"
        >
          <img
            v-if="image(p.coverKey)"
            :src="image(p.coverKey)"
            class="h-12 w-16 rounded-lg object-cover"
            alt=""
          />
          <component
            :size="24"
            :is="glyph(p.icon)"
            v-else
            class="w-16 text-2xl"
            :style="{ color: p.color }"
          />
          <span class="flex min-w-0 flex-col gap-1"
            ><span class="truncate">{{ p.name }}</span
            ><small class="text-muted-foreground"
              >{{ p.completedCount }} / {{ p.totalCount }} 项已完成</small
            ></span
          >
        </button>
        <Button
          type="text"
          aria-label="编辑项目"
          :disabled="blocked(p.id)"
          @click="projectEditor = { project: p }"
        >
          <EditOutlined />
        </Button>
        <Popconfirm
          :title="`删除「${p.name}」？全部任务将保留为独立任务。`"
          ok-text="删除"
          @confirm="removeProject(p)"
        >
          <Button
            type="text"
            aria-label="删除项目"
            danger
            :loading="deleting.has(p.id)"
            :disabled="blocked(p.id)"
          >
            <DeleteOutlined />
          </Button>
        </Popconfirm>
      </div>
    </AppModal>
    <ProjectEditor
      v-if="projectEditor"
      :project="projectEditor.project"
      @saved="projectSaved"
      @close="projectEditor = undefined"
    />
    <TaskEditModal
      v-if="editor"
      :task="editor.task"
      :status="editor.status"
      :starred="view.stars"
      :project-id="current?.id"
      :projects="projects"
      @saved="saved"
      @deleted="removed"
      @close="editor = undefined"
    />
  </div>
</template>
<style scoped>
.board {
  display: flex;
  flex-direction: column;
  min-width: 0;
  height: var(--vben-content-height, calc(100dvh - 90px));
  min-height: 410px;
  padding: 16px clamp(12px, 2vw, 30px) 0;
  color: hsl(var(--foreground));
  background: hsl(var(--background-deep));
  container-type: inline-size;
}

.toolbar,
.projects,
.solo,
.chip,
.lane-head,
.empty,
.board :deep(.ant-btn) {
  display: flex;
  gap: 7px;
  align-items: center;
  justify-content: center;
}

.toolbar {
  margin-bottom: 14px;
}

.headline {
  font-size: 22px;
  font-weight: 650;
}

.summary {
  min-height: 18px;
  margin-top: 3px;
  font-size: 12px;
  color: hsl(var(--muted-foreground));
}

.solo {
  gap: 2px;
  padding: 5px 8px;
  font-size: 12px;
  color: hsl(var(--primary));
  background: color-mix(in srgb, hsl(var(--primary)) 9%, hsl(var(--card)));
  border-radius: 9px;
}

.projects {
  margin-bottom: 10px;
}

.project-count {
  margin-right: 7px;
  font-size: 13px;
  font-weight: 500;
  color: hsl(var(--muted-foreground));
}

.chip {
  flex: none;
  max-width: 175px;
  padding: 7px 10px;
  font-size: 13px;
  background: hsl(var(--card));
  border-radius: 10px;
}

.chip:hover {
  color: hsl(var(--primary));
}

.banner {
  position: relative;
  display: flex;
  align-items: center;
  min-height: 144px;
  padding: 18px 5%;
  margin-bottom: 8px;
  overflow: hidden;
  background: color-mix(in srgb, var(--project) 10%, hsl(var(--card)));
  border-radius: 16px;
}

.banner-art {
  position: absolute;
  right: 0;
  width: 62%;
  height: 100%;
  object-fit: cover;
  object-position: center 48%;
  mask-image: linear-gradient(to right, transparent, black 35%);
}

.track {
  height: 5px;
  overflow: hidden;
  background: hsl(var(--foreground) / 10%);
  border-radius: 6px;
}

.track div {
  height: 100%;
  background: var(--project);
}

.lanes {
  display: grid;
  flex: 1;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: clamp(10px, 1.8cqw, 24px);
  min-height: 0;
  padding: 0 6px 8px;
  margin-inline: -6px;
  overflow: auto;
}

.lanes.two {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.lane {
  min-width: 0;
}

.lane-head {
  position: sticky;
  top: 0;
  z-index: 1;
  justify-content: flex-start;
  height: 46px;
  font-weight: 600;
  background: hsl(var(--background-deep));
}

.dot {
  width: 9px;
  height: 9px;
  background: hsl(var(--muted-foreground));
  border-radius: 50%;
}

[data-lane='1'] .dot {
  background: hsl(var(--primary));
}

[data-lane='2'] .dot {
  background: hsl(var(--success));
}

.empty {
  width: 100%;
  min-height: 74px;
  color: hsl(var(--muted-foreground));
  border: 1px dashed hsl(var(--muted-foreground) / 45%);
  border-radius: 14px;
}

.empty:hover,
.over {
  background: hsl(var(--primary) / 7%);
}

.lane-tabs {
  display: none;
}

@container (max-width:790px) {
  .action-text,
  .project-count,
  .add-text,
  .back-text,
  .inactive,
  .lane-head {
    display: none;
  }

  .lane-tabs {
    display: flex;
    gap: 5px;
    margin-bottom: 10px;
  }

  .lane-tabs button {
    flex: 1;
    padding: 8px 2px;
    font-size: 13px;
    color: hsl(var(--muted-foreground));
    border-radius: 9px;
  }

  .lane-tabs button[aria-pressed='true'] {
    color: hsl(var(--primary));
    background: hsl(var(--card));
  }

  .lanes,
  .lanes.two {
    grid-template-columns: 1fr;
  }

  .toolbar,
  .projects {
    gap: 3px;
  }

  .headline {
    font-size: 19px;
  }

  .heading {
    gap: 5px;
  }

  .solo {
    padding: 5px;
  }

  .projects :deep(.ant-btn),
  .toolbar :deep(.ant-btn) {
    padding-inline: 8px;
  }
}

@container (max-width:330px) {
  .heading {
    flex-wrap: wrap;
  }
}
</style>
