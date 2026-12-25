<script setup lang="ts">
import type { Component } from 'vue';

import type { ExerciseStatisticsPoint } from '#/api/core/exerciseRecord';

import { computed, ref, watch } from 'vue';

import {
  CloseOutlined,
  LeftOutlined,
  RightOutlined,
} from '@ant-design/icons-vue';
import { useNow, useSwipe } from '@vueuse/core';
import dayjs from 'dayjs';

import { AppModal } from '#/components/app-modal';

const props = defineProps<{
  end?: string;
  points: ExerciseStatisticsPoint[];
  ready: boolean;
  start?: string;
  types: ReadonlyMap<
    string,
    {
      color?: string;
      icon: Component | null;
      label: string;
    }
  >;
}>();

const now = useNow({ interval: 60_000 });
const today = computed(() => dayjs(now.value).format('YYYY-MM-DD'));
const last = computed(() =>
  props.end && props.end < today.value ? props.end : today.value,
);
const cursor = ref('');
const month = computed(() =>
  dayjs(cursor.value || last.value).startOf('month'),
);
const weekdays = [...'一二三四五六日'];
const selected = ref('');
const canPrevious = computed(
  () => month.value.format('YYYY-MM') > (props.start || '1000-01').slice(0, 7),
);
const canNext = computed(
  () => month.value.format('YYYY-MM') < last.value.slice(0, 7),
);

watch([() => props.start, () => props.end], () => {
  cursor.value = '';
});
watch([month, () => props.points], () => {
  selected.value = '';
});

function move(step: number) {
  if (step < 0 ? canPrevious.value : canNext.value) {
    cursor.value = month.value.add(step, 'month').format('YYYY-MM-DD');
  }
}

const surface = ref<HTMLElement>();
useSwipe(surface, {
  onSwipeEnd(_, direction) {
    if (direction === 'left') move(1);
    if (direction === 'right') move(-1);
  },
});

// 汇总接口每个日期、类型只有一项。与移动端一样按运动量、记录数和字符串 ID 排序。
const daily = computed(() => {
  const groups = new Map<string, ExerciseStatisticsPoint[]>();
  const prefix = month.value.format('YYYY-MM-');
  for (const point of props.points) {
    const date = point.exerciseDate;
    if (
      point.recordCount <= 0 ||
      !date.startsWith(prefix) ||
      date > last.value ||
      date < (props.start || '')
    )
      continue;
    const items = groups.get(date) ?? [];
    items.push(point);
    groups.set(date, items);
  }
  for (const items of groups.values()) {
    items.sort(
      (a, b) =>
        b.exerciseCount - a.exerciseCount ||
        b.recordCount - a.recordCount ||
        (a.exerciseTypeId < b.exerciseTypeId
          ? -1
          : a.exerciseTypeId > b.exerciseTypeId
            ? 1
            : 0),
    );
  }
  return groups;
});
const offset = computed(() => (month.value.day() + 6) % 7);
const days = computed(() =>
  Array.from({ length: month.value.daysInMonth() }, (_, i) => {
    const date = month.value.date(i + 1).format('YYYY-MM-DD');
    const points = daily.value.get(date) ?? [];
    const items = points.map((point) => {
      const type = props.types.get(point.exerciseTypeId);
      return { ...point, ...type, label: type?.label || '未知类型' };
    });
    const split = items.length === 4 ? 2 : 3;
    const rows =
      items.length > 3
        ? [items.slice(0, split), items.slice(split, 5)]
        : items.length > 0
          ? [items]
          : [];
    const unavailable =
      date > today.value
        ? '未来日期'
        : date < (props.start || '') || date > last.value
          ? '筛选范围外'
          : '';
    const count = points.reduce((sum, point) => sum + point.recordCount, 0);
    const summary =
      count > 0
        ? `${count} 条运动记录，${items.map((item) => item.label).join('、')}`
        : '无运动记录';
    return {
      date,
      number: i + 1,
      items,
      rows,
      extra: Math.max(0, items.length - 5),
      disabled: !props.ready || !!unavailable,
      label: `${date}，${unavailable || (props.ready ? summary : '暂无统计')}`,
      title: `${month.value.format('M月')}${i + 1}日 · 周${
        weekdays[(offset.value + i) % 7]
      }`,
    };
  }),
);
const detail = computed(() =>
  days.value.find((day) => day.date === selected.value),
);
</script>

<template>
  <section
    class="exercise-calendar bg-card text-card-foreground"
    aria-label="运动日历"
  >
    <h3>运动日历</h3>
    <div class="calendar-tools">
      <button
        type="button"
        aria-label="运动日历上个月"
        :disabled="!canPrevious"
        @click="move(-1)"
      >
        <LeftOutlined />
      </button>
      <div aria-live="polite">
        <div class="calendar-month">{{ month.format('YYYY年M月') }}</div>
        <div class="text-muted-foreground">
          {{ ready ? `运动 ${daily.size} 天` : '—' }}
        </div>
      </div>
      <button
        type="button"
        aria-label="运动日历下个月"
        :disabled="!canNext"
        @click="move(1)"
      >
        <RightOutlined />
      </button>
    </div>
    <div class="calendar-week text-muted-foreground" aria-hidden="true">
      <span v-for="name in weekdays" :key="name">{{ name }}</span>
    </div>
    <div ref="surface" class="calendar-dates">
      <button
        v-for="day in days"
        :key="day.date"
        type="button"
        :style="day.number === 1 ? { gridColumnStart: offset + 1 } : undefined"
        :aria-label="day.label"
        :aria-current="day.date === today ? 'date' : undefined"
        :aria-expanded="selected === day.date"
        aria-haspopup="dialog"
        :disabled="day.disabled"
        @click="selected = day.date"
      >
        <span
          class="date-cell"
          :class="{
            stacked: day.rows.length > 1,
            compact: day.items.length >= 3,
          }"
        >
          <span>{{ day.number }}</span>
          <span
            v-for="(row, index) in day.rows"
            :key="index"
            class="icon-row"
            aria-hidden="true"
          >
            <template v-for="item in row" :key="item.exerciseTypeId">
              <component
                :is="item.icon"
                v-if="item.icon"
                class="sport-icon"
                :style="{ color: item.color }"
              />
              <span v-else class="text-muted-foreground">{{
                item.label.slice(0, 1)
              }}</span>
            </template>
            <span
              v-if="index === 1 && day.extra > 0"
              class="text-muted-foreground"
              >+{{ day.extra }}</span
            >
          </span>
        </span>
      </button>
    </div>
    <AppModal
      v-if="detail"
      :open="true"
      :title="detail.title"
      :width="336"
      :footer="false"
      @cancel="selected = ''"
    >
      <div class="mb-2 flex items-center justify-between">
        <div>
          <h3 class="text-base font-medium">{{ detail.title }}</h3>
          <p
            v-if="detail.items.length > 0"
            class="text-xs text-muted-foreground"
          >
            {{ detail.items.length }} 种运动
          </p>
        </div>
        <button
          type="button"
          class="size-11 text-muted-foreground"
          aria-label="关闭运动明细"
          @click="selected = ''"
        >
          <CloseOutlined />
        </button>
      </div>
      <div
        v-for="item in detail.items"
        :key="item.exerciseTypeId"
        class="flex min-h-11 items-center gap-2"
      >
        <component
          :is="item.icon"
          v-if="item.icon"
          class="size-4 shrink-0"
          aria-hidden="true"
          :style="{ color: item.color }"
        />
        <span class="break-all">{{ item.label }}</span>
        <span class="ml-auto shrink-0">{{ item.exerciseCount }}</span>
      </div>
      <p
        v-if="detail.items.length === 0"
        class="py-3 text-center text-muted-foreground"
      >
        当天没有运动记录
      </p>
    </AppModal>
  </section>
</template>

<style scoped>
.exercise-calendar {
  padding: 12px;
  font-size: 12px;
  line-height: 18px;
  text-align: center;
  border-radius: 14px;
}

@media (min-width: 1201px) {
  .exercise-calendar {
    margin-block: 12px;
  }
}

@media (max-width: 335px) {
  .exercise-calendar {
    margin-inline: -8px;
  }
}

.exercise-calendar h3 {
  margin: 0;
  font-size: 15px;
  font-weight: 500;
  line-height: 24px;
  text-align: left;
}

.calendar-tools {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 8px 0;
}

.calendar-month {
  font-size: 16px;
  font-weight: 500;
  line-height: 24px;
}

.exercise-calendar button {
  display: grid;
  min-height: 44px;
  padding: 0;
  cursor: pointer;
  background: transparent;
  border: 0;
  place-items: center;
}

.calendar-tools button {
  width: 44px;
  font-size: 16px;
}

.calendar-tools button:disabled {
  cursor: default;
  opacity: 0.45;
}

/* 在窄屏借用卡片内边距，保证七列各有 44px 的点击区。 */
.calendar-week,
.calendar-dates {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  margin-inline: min(0px, (100% - 308px) / 2);
}

.calendar-dates {
  grid-auto-rows: 1fr;
  height: 288px;
  touch-action: pan-y pinch-zoom;
}

.calendar-dates button:disabled {
  color: hsl(var(--muted-foreground));
  cursor: default;
}

.date-cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 40px;
  height: 44px;
  padding-top: 3px;
  font-weight: 500;
  line-height: 18px;
  border: 1px solid transparent;
  border-radius: 9px;
}

[aria-current='date'] .date-cell,
[aria-expanded='true'] .date-cell {
  border-color: hsl(var(--primary));
}

.stacked {
  width: 44px;
  height: 48px;
  padding-top: 4px;
  line-height: 16px;
}

.icon-row {
  display: flex;
  gap: 2px;
  align-items: center;
  justify-content: center;
  font-size: 10px;
  line-height: 12px;
  color: hsl(var(--primary));
}

.sport-icon {
  width: 16px;
  height: 16px;
}

.compact .icon-row {
  gap: 0;
  height: 13px;
}

.compact .sport-icon {
  width: 13px;
  height: 13px;
}
</style>
