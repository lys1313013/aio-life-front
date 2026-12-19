<script setup lang="ts">
import type { StateChange } from './board';

import type { Task, TaskProject } from '#/api/core/todo';

import { computed, ref } from 'vue';

import { Check, ChevronRight, Plus } from '@vben/icons';

import {
  CalendarOutlined,
  ClockCircleOutlined,
  FlagFilled,
  StarFilled,
  StarOutlined,
  UnorderedListOutlined,
} from '@ant-design/icons-vue';
import { Popover } from 'ant-design-vue';
import dayjs from 'dayjs';

import { glyph, image } from './artwork';
import { percent, priorities, stages } from './board';

const props = defineProps<{
  busy: boolean;
  compact: boolean;
  detail: boolean;
  expanded: boolean;
  project?: TaskProject;
  task: Task;
  today: string;
}>();
const emit = defineEmits<{
  assign: [];
  edit: [];
  expand: [];
  patch: [change: StateChange];
  project: [id: string];
}>();
const done = computed(() => props.task.status === 2);
const count = computed(
  () => props.task.steps.filter((s) => s.isCompleted === 1).length,
);
const selecting = ref(false);
const label = computed(() => {
  const date = props.task.plannedDate;
  if (!date) return '未排期';
  return date === props.today
    ? '今天'
    : dayjs(date).format(
        date.slice(0, 4) === props.today.slice(0, 4)
          ? 'M月D日'
          : 'YYYY年M月D日',
      );
});
const overdue = computed(
  () => !done.value && !!props.task.dueDate && props.task.dueDate < props.today,
);
</script>
<template>
  <article
    class="task-card"
    :class="{ detail, done }"
    :draggable="!busy"
    :style="{ '--project': project?.color ?? 'hsl(var(--primary))' }"
    @dragstart="$event.dataTransfer?.setData('application/x-task-id', task.id)"
  >
    <button
      v-if="!detail && !compact && image(task.coverKey)"
      class="art"
      :aria-label="project ? `进入${project.name}` : `编辑${task.title}`"
      @click="project ? emit('project', project.id) : emit('edit')"
    >
      <img class="size-full object-cover" :src="image(task.coverKey)" alt="" />
    </button>
    <div class="inside">
      <div
        class="flex min-w-0 items-center gap-2"
        :class="{ 'with-project': !detail && project }"
      >
        <button
          v-if="!detail && project"
          class="tag"
          :title="project.name"
          @click="emit('project', project.id)"
        >
          <component :size="12" :is="glyph(project.icon)" /><span
            class="truncate"
            >{{ project.name }}</span
          ><ChevronRight :size="12" />
        </button>
        <button
          class="mark"
          :aria-label="done ? '重新打开' : '完成任务'"
          :disabled="busy"
          @click="emit('patch', { status: done ? 0 : 2 })"
        >
          <Check v-if="done" :size="14" />
        </button>
        <button class="name" :disabled="busy" @click="emit('edit')">
          {{ task.title }}
        </button>
        <FlagFilled
          v-if="task.priority > 0"
          :title="`${priorities[task.priority]}优先级`"
          :class="task.priority === 2 ? 'text-destructive' : 'text-amber-500'"
        />
        <button
          class="star"
          :disabled="busy"
          :aria-label="task.isStarred === 1 ? '取消关注' : '关注'"
          @click="emit('patch', { isStarred: 1 - task.isStarred })"
        >
          <StarFilled
            v-if="task.isStarred === 1"
            class="text-amber-500"
          /><StarOutlined v-else />
        </button>
      </div>
      <div
        v-if="task.startTime || task.dueDate"
        class="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground"
      >
        <button v-if="task.startTime" @click="emit('edit')">
          {{ task.startTime.slice(11, 16)
          }}{{ task.endTime ? ` – ${task.endTime.slice(11, 16)}` : '' }}
        </button>
        <button
          v-if="task.dueDate"
          class="inline-flex items-center gap-1"
          :class="{ 'text-destructive': overdue }"
          @click="emit('edit')"
        >
          <ClockCircleOutlined />{{ overdue ? '已逾期' : '截止' }}
          {{ task.dueDate }}
        </button>
      </div>
      <template v-if="task.steps.length > 0">
        <div class="track">
          <div
            :style="{ width: `${percent(count, task.steps.length)}%` }"
          ></div>
        </div>
        <div v-if="expanded" class="space-y-1">
          <button
            v-for="s in task.steps"
            :key="s.id"
            class="step"
            :class="{ 'line-through': s.isCompleted === 1 }"
            :aria-pressed="s.isCompleted === 1"
            :disabled="busy"
            @click="
              emit('patch', { stepId: s.id, isCompleted: 1 - s.isCompleted })
            "
          >
            <span class="tick"
              ><Check v-if="s.isCompleted === 1" :size="12" /></span
            >{{ s.title }}
          </button>
        </div>
      </template>
      <div class="foot">
        <button aria-label="更改排期" @click="emit('edit')">
          <CalendarOutlined />{{ label }}
        </button>
        <button
          v-if="task.steps.length > 0"
          :aria-expanded="expanded"
          aria-label="查看步骤"
          @click="emit('expand')"
        >
          <UnorderedListOutlined />{{ count }}/{{ task.steps.length }}
        </button>
        <div class="grow"></div>
        <button
          v-if="!task.projectId"
          aria-label="加入项目"
          @click="emit('assign')"
        >
          <Plus :size="13" />项目
        </button>
        <Popover
          v-model:open="selecting"
          trigger="click"
          placement="bottomRight"
        >
          <template #content>
            <div class="flex flex-col">
              <button
                v-for="(name, i) in stages"
                :key="name"
                class="rounded-md px-4 py-2 hover:bg-muted"
                :disabled="busy || i === task.status"
                :class="{ 'text-primary': i === task.status }"
                @click="
                  selecting = false;
                  emit('patch', { status: i });
                "
              >
                {{ name }}
              </button>
            </div>
          </template>
          <button :disabled="busy" aria-label="切换阶段">
            <ChevronRight :size="16" />
          </button>
        </Popover>
      </div>
    </div>
  </article>
</template>
<style scoped>
.task-card {
  margin-bottom: 14px;
  overflow: hidden;
  cursor: grab;
  background: hsl(var(--card));
  border-radius: calc(var(--radius) + 6px);
  box-shadow: 0 1px 4px rgb(15 23 42/5%);
}

.task-card:hover {
  box-shadow: 0 3px 13px rgb(15 23 42/10%);
}

.art {
  display: block;
  width: 100%;
  height: clamp(96px, 11cqw, 158px);
}

.inside {
  display: flex;
  flex-direction: column;
  gap: 13px;
  padding: clamp(13px, 1.5cqw, 20px);
}

.detail .inside {
  gap: 11px;
  padding: 15px;
}

.with-project {
  display: grid;
  grid-template-columns: auto 1fr auto auto;
}

.with-project .tag {
  grid-column: 1/4;
  justify-self: start;
}

.with-project .star {
  grid-column: 4;
  grid-row: 1;
}

.with-project .name {
  grid-column: 2/4;
}

.tag {
  display: inline-flex;
  gap: 5px;
  align-items: center;
  max-width: 100%;
  padding: 4px 8px;
  font-size: 12px;
  color: color-mix(in srgb, var(--project) 70%, hsl(var(--foreground)));
  background: color-mix(in srgb, var(--project) 12%, transparent);
  border-radius: 7px;
}

.mark,
.tick {
  display: inline-grid;
  flex: none;
  place-items: center;
  width: 18px;
  height: 18px;
  border: 1.5px solid hsl(var(--muted-foreground) / 55%);
  border-radius: 50%;
}

.tick {
  width: 15px;
  height: 15px;
  border-radius: 4px;
}

.done .mark,
.step[aria-pressed='true'] .tick {
  color: hsl(var(--primary-foreground));
  background: hsl(var(--primary));
  border-color: hsl(var(--primary));
}

.name {
  flex: 1;
  min-width: 0;
  font-size: 15px;
  font-weight: 600;
  text-align: left;
  overflow-wrap: anywhere;
}

.done .name {
  text-decoration: line-through;
  color: hsl(var(--muted-foreground));
}

.star {
  margin-left: auto;
  padding: 3px;
  color: hsl(var(--muted-foreground));
  font-size: 16px;
}

.track {
  height: 4px;
  overflow: hidden;
  background: hsl(var(--muted));
  border-radius: 4px;
}

.track div {
  height: 100%;
  background: var(--project);
}

.step,
.foot,
.foot button {
  display: flex;
  gap: 7px;
  align-items: center;
  min-height: 24px;
  color: hsl(var(--muted-foreground));
}

.step {
  width: 100%;
  font-size: 13px;
  overflow-wrap: anywhere;
  text-align: left;
}

.foot {
  flex-wrap: wrap;
  gap: 4px 10px;
  font-size: 12px;
}

.foot button {
  gap: 4px;
}

button:hover {
  color: hsl(var(--primary));
}
</style>
