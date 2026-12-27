<script setup lang="ts">
import type { ExerciseType } from '#/api/core/exerciseRecord';

import { computed, ref, watchPostEffect } from 'vue';

import { CloseOutlined } from '@ant-design/icons-vue';
import { Button, Input, Spin } from 'ant-design-vue';

import { AppModal } from '#/components/app-modal';
import { getCategoryIcon } from '#/utils/dict-icon';
import {
  exerciseDirectory,
  exerciseShortcuts,
  matchesExercise,
} from '#/utils/exercise-types';

const props = defineProps<{
  allowGroups?: boolean;
  failed?: boolean;
  history?: boolean;
  loading?: boolean;
  selectedId?: string;
  types: ExerciseType[];
}>();
const emit = defineEmits<{ close: []; retry: []; select: [id: string] }>();
const search = ref('');
const groupId = ref('');
const groups = computed(() => exerciseDirectory(props.types, props.history));
const active = computed(() => {
  const selected = props.types.find((type) => type.id === props.selectedId);
  const id = groupId.value || selected?.parentId || selected?.id;
  return (
    groups.value.find((group) => group.parent.id === id) ?? groups.value[0]
  );
});
const query = computed(() => search.value.trim());
const tabs = ref<HTMLElement>();
watchPostEffect(() => {
  if (active.value && !query.value) {
    tabs.value
      ?.querySelector('[aria-pressed="true"]')
      ?.scrollIntoView({ block: 'nearest' });
  }
});
const shortcuts = computed(() =>
  exerciseShortcuts(groups.value.flatMap(({ items }) => items)),
);
const sections = computed(() => {
  if (!query.value) return active.value ? [active.value] : [];
  return groups.value
    .map(({ parent, items }) => ({
      parent,
      items: items.filter((item) =>
        matchesExercise(item, parent.dictLabel, query.value),
      ),
    }))
    .filter(({ items }) => items.length);
});
</script>

<template>
  <AppModal
    open
    aria-label="选择运动"
    :width="600"
    :footer="false"
    :submit-on-enter="false"
    @cancel="emit('close')"
  >
    <div class="exercise-picker" data-enter-submit="ignore">
      <div class="flex items-center gap-2">
        <Input
          v-model:value="search"
          aria-label="搜索运动"
          allow-clear
          placeholder="搜索运动、分组或别名"
        />
        <button
          class="shrink-0"
          type="button"
          aria-label="关闭运动选择"
          @click="emit('close')"
        >
          <CloseOutlined />
        </button>
      </div>
      <div v-if="failed" class="picker-state" role="alert">
        运动类型加载失败
        <Button type="link" @click="emit('retry')">重试</Button>
      </div>
      <div v-else-if="loading && types.length === 0" class="picker-state">
        <Spin />
      </div>
      <template v-else>
        <div v-if="!query && shortcuts.length > 0" class="shortcuts">
          <div
            v-for="row in shortcuts"
            :key="row.label"
            class="shortcut-row"
            role="group"
            :aria-label="row.label"
          >
            <span class="text-muted-foreground">{{ row.label }}</span>
            <button
              v-for="type in row.items"
              :key="type.id"
              type="button"
              :aria-label="`${row.label} · ${type.dictLabel}`"
              :aria-pressed="type.id === selectedId"
              @click="emit('select', type.id)"
            >
              {{ type.dictLabel }}
            </button>
          </div>
        </div>
        <div v-if="sections.length === 0" class="picker-state" role="status">
          {{ query ? '没有匹配的运动' : '暂无可选运动' }}
        </div>
        <div v-else class="picker-columns" :class="{ searching: query }">
          <div
            v-if="!query"
            ref="tabs"
            class="group-tabs"
            role="group"
            aria-label="运动分组"
          >
            <button
              v-for="{ parent } in groups"
              :key="parent.id"
              type="button"
              :aria-pressed="active?.parent.id === parent.id"
              @click="groupId = parent.id"
            >
              {{ parent.dictLabel }}
            </button>
          </div>
          <div :key="query || active?.parent.id" class="picker-items">
            <section
              v-for="{ parent, items } in sections"
              :key="parent.id"
              :aria-label="parent.dictLabel"
            >
              <div v-if="query || allowGroups" class="group-heading">
                <span v-if="query">{{ parent.dictLabel }}</span>
                <button
                  v-if="allowGroups"
                  type="button"
                  :aria-pressed="selectedId === parent.id"
                  @click="emit('select', parent.id)"
                >
                  全部{{ parent.dictLabel }}
                </button>
              </div>
              <div class="item-grid">
                <button
                  v-for="item in items"
                  :key="item.id"
                  type="button"
                  :aria-label="`${parent.dictLabel} / ${item.dictLabel}`"
                  :aria-pressed="selectedId === item.id"
                  @click="emit('select', item.id)"
                >
                  <component
                    v-if="item.icon"
                    :is="getCategoryIcon(item.icon)"
                    class="size-5 shrink-0"
                    :style="{ color: item.color }"
                  />
                  <span>{{ item.dictLabel }}</span>
                </button>
              </div>
            </section>
          </div>
        </div>
      </template>
    </div>
  </AppModal>
</template>

<style scoped>
.exercise-picker {
  display: flex;
  flex-direction: column;
  gap: 12px;
  color: hsl(var(--foreground));
}

.exercise-picker button {
  min-width: 0;
  min-height: 36px;
  padding: 6px 10px;
  color: inherit;
  overflow-wrap: anywhere;
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 8px;
}

.exercise-picker button:hover {
  background: hsl(var(--muted));
}

.exercise-picker button[aria-pressed='true'] {
  font-weight: 600;
  color: hsl(var(--primary));
  background: hsl(var(--primary) / 10%);
}

.exercise-picker button:focus-visible {
  outline: 2px solid hsl(var(--primary));
  outline-offset: -2px;
}

.picker-state {
  display: flex;
  min-height: 180px;
  align-items: center;
  justify-content: center;
}

.shortcut-row,
.group-heading {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  align-items: center;
}

.shortcut-row > span {
  margin-right: 4px;
  font-size: 12px;
}

.shortcut-row button {
  font-size: 13px;
}

.picker-columns {
  display: grid;
  grid-template-columns: minmax(100px, 26%) minmax(0, 1fr);
  height: min(46dvh, 380px);
  gap: 12px;
}

.picker-columns.searching {
  grid-template-columns: minmax(0, 1fr);
}

.group-tabs,
.picker-items {
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
}

.group-tabs {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 4px;
  background: hsl(var(--muted) / 55%);
  border-radius: 10px;
}

.group-tabs button {
  flex-shrink: 0;
  text-align: left;
}

.group-heading {
  justify-content: space-between;
  padding: 4px;
  font-size: 13px;
  color: hsl(var(--muted-foreground));
}

.group-heading button {
  color: hsl(var(--primary));
}

.item-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
}

.item-grid button {
  display: flex;
  min-height: 56px;
  flex-direction: column;
  gap: 6px;
  align-items: center;
  justify-content: center;
  font-size: 13px;
}

@media (max-width: 520px) {
  .picker-columns {
    grid-template-columns: minmax(88px, 31%) minmax(0, 1fr);
    gap: 6px;
  }

  .exercise-picker button {
    min-height: 44px;
    padding: 6px;
  }

  .item-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .searching .item-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .shortcut-row {
    flex-wrap: nowrap;
    overflow-x: auto;
  }

  .shortcut-row button {
    flex: none;
    white-space: nowrap;
  }
}
</style>
