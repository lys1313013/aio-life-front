<script setup lang="ts">
import type { TimeSlot, TimeSlotCategory } from '../types';

import { computed } from 'vue';

import { createIconifyIcon } from '@vben/icons';

import { Empty, theme } from 'ant-design-vue';
import dayjs from 'dayjs';

import { categoryMatches, categoryPath } from '../category-tree';
import { groupSlotsByDate } from '../tracker-summary';
import { calendarDay } from '../useTrackerCalendar';
import { formatDuration, formatSlotTime, getSlotDuration } from '../utils';

const props = defineProps<{
  categories: TimeSlotCategory[];
  currentTime: number;
  grouped: boolean;
  selected: string[];
  timeSlots: TimeSlot[];
}>();
defineEmits<{ edit: [slot: TimeSlot] }>();
const { token } = theme.useToken();
const groups = computed(() => {
  const ordered = props.timeSlots
    .filter((slot) =>
      categoryMatches(slot.categoryId, props.selected, props.categories),
    )
    .sort(
      (a, b) => a.date.localeCompare(b.date) || a.startMinute - b.startMinute,
    );
  return Array.from(groupSlotsByDate(ordered), ([date, slots]) => ({
    date,
    weekday: `周${calendarDay(dayjs(date)).weekday}`,
    slots,
  }));
});
const appearances = computed(
  () =>
    new Map(
      props.categories.map((category) => [
        category.id,
        {
          label: categoryPath(category.id, props.categories),
          color: category.color,
          icon: category.icon ? createIconifyIcon(category.icon) : null,
        },
      ]),
    ),
);
function isFuture(slot: TimeSlot) {
  const today = dayjs().format('YYYY-MM-DD');
  return (
    slot.date > today ||
    (slot.date === today && slot.startMinute > props.currentTime)
  );
}
</script>
<template>
  <div class="card-view-container">
    <div v-if="groups.length === 0" class="card-empty-state">
      <Empty :image="Empty.PRESENTED_IMAGE_SIMPLE" description="暂无时间记录" />
    </div>
    <div v-else :class="{ 'card-day-groups': grouped }">
      <div
        v-for="group in groups"
        :key="group.date"
        :class="{ 'card-day-group': grouped }"
      >
        <div v-if="grouped" class="card-day-group-header">
          <span class="card-day-weekday">{{ group.weekday }}</span>
          <span class="card-day-date">{{ group.date }}</span>
        </div>
        <div class="card-grid">
          <button
            v-for="slot in group.slots"
            :key="slot.id"
            type="button"
            class="time-card"
            :class="{
              'is-future': isFuture(slot),
              'is-highlighted': selected.length > 0,
            }"
            :style="{
              borderLeftColor:
                appearances.get(slot.categoryId)?.color || token.colorFill,
            }"
            @click="$emit('edit', slot)"
          >
            <span class="time-card-header">
              <component
                v-if="appearances.get(slot.categoryId)?.icon"
                :is="appearances.get(slot.categoryId)?.icon"
                class="time-card-icon"
              />
              <span class="time-card-category">{{
                appearances.get(slot.categoryId)?.label || '未知'
              }}</span>
            </span>
            <span class="time-card-time">{{ formatSlotTime(slot) }}</span>
            <span class="time-card-footer">
              <span class="time-card-duration">{{
                formatDuration(getSlotDuration(slot))
              }}</span>
              <span
                v-if="slot.title"
                class="time-card-title"
                :title="slot.title"
                >{{ slot.title }}</span
              >
            </span>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
<style scoped>
/* ===== 时间卡片视图 ===== */
.card-view-container {
  padding: 12px;
  background: v-bind('token.colorBgContainer');
  border: 1px solid v-bind('token.colorBorder');
  border-radius: 6px;
}

.card-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 12px;
}

.card-day-groups {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.card-day-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.card-day-group-header {
  display: flex;
  gap: 8px;
  align-items: baseline;
  padding: 4px 4px 6px;
  border-bottom: 1px dashed v-bind('token.colorSplit');
}

.card-day-weekday {
  font-size: 14px;
  font-weight: 600;
  color: v-bind('token.colorText');
}

.card-day-date {
  font-size: 12px;
  color: v-bind('token.colorTextSecondary');
  font-variant-numeric: tabular-nums;
}

.time-card {
  text-align: left;
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  width: 100%;
  height: 120px;
  padding: 12px 14px 10px 16px;
  overflow: hidden;
  cursor: pointer;
  background: v-bind('token.colorBgContainer');
  border: 1px solid v-bind('token.colorBorderSecondary');
  border-left: 4px solid v-bind('token.colorFill');
  border-radius: 8px;
  box-shadow: inset 0 0 20px rgb(0 0 0 / 2%);
  transition: all 0.25s ease;
}

.time-card:focus-visible {
  outline: 2px solid v-bind('token.colorPrimary');
  outline-offset: 2px;
}

.time-card:hover {
  border-color: transparent;
  box-shadow: 0 6px 18px rgb(0 0 0 / 10%);
  transform: translateY(-2px);
}

.time-card.is-future {
  background-image: radial-gradient(rgb(0 0 0 / 3%) 1.5px, transparent 1.5px);
  background-size: 6px 6px;
}

.time-card.is-highlighted {
  border-color: v-bind('token.colorPrimary');
  box-shadow:
    0 0 0 1px v-bind('token.colorPrimary'),
    0 6px 18px v-bind('token.colorPrimary');
}

.time-card-header {
  display: flex;
  gap: 6px;
  align-items: center;
  min-width: 0;
}

.time-card-icon {
  flex-shrink: 0;
  width: 14px;
  height: 14px;
  color: v-bind('token.colorTextSecondary');
}

.time-card-category {
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 13px;
  font-weight: 500;
  color: v-bind('token.colorText');
  white-space: nowrap;
}

.time-card-time {
  font-size: 18px;
  font-weight: 600;
  line-height: 1.2;
  color: v-bind('token.colorText');
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.2px;
}

.time-card-footer {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
  min-width: 0;
}

.time-card-duration {
  flex-shrink: 0;
  font-size: 12px;
  color: v-bind('token.colorTextSecondary');
  font-variant-numeric: tabular-nums;
}

.time-card-title {
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 12px;
  color: v-bind('token.colorTextTertiary');
  white-space: nowrap;
}

.card-empty-state {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 240px;
}

@media (max-width: 1024px) {
  .card-view-container {
    padding: 8px;
  }

  .card-grid {
    grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
    gap: 8px;
  }

  .time-card {
    height: 96px;
    padding: 10px 12px 8px 14px;
  }

  .time-card-time {
    font-size: 15px;
  }

  .time-card-category {
    font-size: 12px;
  }

  .card-day-weekday {
    font-size: 13px;
  }

  .card-day-date {
    font-size: 11px;
  }
}
</style>
