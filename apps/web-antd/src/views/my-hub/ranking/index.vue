<script setup lang="ts">
import type { Top250ItemVO } from '#/api/payload';
import type { RankingMedia } from '#/api/rankings';

import { computed, nextTick, ref, watch } from 'vue';

import { IconifyIcon } from '@vben/icons';

import { Button, Empty, Progress, Spin, Switch } from 'ant-design-vue';

import { fetchTop250, top250Names } from '#/api/rankings';
import { AppModal } from '#/components/app-modal';

import RankingCover from './ranking-cover.vue';

const props = defineProps<{
  listId: string;
  media: RankingMedia;
  workId: string;
}>();
const emit = defineEmits<{ back: [] }>();

const rowHeight = 88;
const rankRanges = [1, 51, 101, 151, 201];
const feed = ref<HTMLElement>();
const works = ref<Top250ItemVO[]>([]);
const loading = ref(false);
const failed = ref(false);
const onlyUnfinished = ref(false);
const showCompleted = ref(false);
const activeRange = ref(1);
const detail = ref<Top250ItemVO>();
let previousScrollTop = 0;

const verb = computed(() => (props.media === 'book' ? '读过' : '看过'));
const title = computed(() =>
  top250Names[props.media].replace('Top250', ' Top 250'),
);
const completed = computed(() => works.value.filter((work) => work.completed));
const visibleWorks = computed(() => {
  if (showCompleted.value) return completed.value;
  return onlyUnfinished.value
    ? works.value.filter((work) => !work.completed)
    : works.value;
});
const sourceIndex = computed(() =>
  visibleWorks.value.findIndex((work) => work.workId === props.workId),
);
const ranges = computed(() =>
  rankRanges.map((start) => ({
    start,
    row: visibleWorks.value.findIndex(
      ({ rank }) => rank != null && rank >= start && rank < start + 50,
    ),
  })),
);
const rowsInLastRange = computed(() => {
  const lastStart = ranges.value.findLast(({ row }) => row > 0)?.row;
  return lastStart === undefined ? 0 : visibleWorks.value.length - lastStart;
});
const percent = computed(() =>
  works.value.length === 0
    ? 0
    : (completed.value.length / works.value.length) * 100,
);
const sourceUrl = computed(() => {
  const id = detail.value?.subjectId;
  return id
    ? `https://${props.media}.douban.com/subject/${encodeURIComponent(id)}/`
    : '';
});

function updateActiveRange() {
  const top = feed.value?.scrollTop ?? 0;
  const rank = visibleWorks.value[Math.floor(top / rowHeight)]?.rank ?? 1;
  activeRange.value = Math.floor((rank - 1) / 50) * 50 + 1;
}

function jump(row: number) {
  if (row < 0 || !feed.value) return;
  feed.value.scrollTop = row * rowHeight;
  updateActiveRange();
}

function locate() {
  const row = sourceIndex.value;
  if (row < 0) return;
  const start = ranges.value.findLast(
    (range) => range.row >= 0 && range.row <= row,
  );
  jump(Math.max(start?.row ?? 0, row - 2));
}

async function load() {
  if (loading.value) return;
  failed.value = false;
  loading.value = true;
  try {
    works.value = await fetchTop250(props.media, props.listId);
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
  await nextTick();
  locate();
}

async function openCompleted() {
  previousScrollTop = feed.value?.scrollTop ?? 0;
  showCompleted.value = true;
  await nextTick();
  jump(0);
}

async function back() {
  if (!showCompleted.value) {
    emit('back');
    return;
  }
  showCompleted.value = false;
  await nextTick();
  if (feed.value) feed.value.scrollTop = previousScrollTop;
  updateActiveRange();
}

async function changeFilter(checked: boolean) {
  const row = Math.floor((feed.value?.scrollTop ?? 0) / rowHeight);
  const rank = visibleWorks.value[row]?.rank ?? 1;
  onlyUnfinished.value = checked;
  await nextTick();
  const nextRow = visibleWorks.value.findIndex(
    (work) => (work.rank ?? 0) >= rank,
  );
  jump(nextRow === -1 ? Math.max(0, visibleWorks.value.length - 1) : nextRow);
}

watch(
  () => props.workId,
  () => {
    if (showCompleted.value) return;
    locate();
  },
  { flush: 'post' },
);

void load();
</script>

<template>
  <section
    class="mx-auto flex h-full min-h-0 max-w-4xl flex-col gap-3 p-4 md:p-6"
  >
    <header class="flex flex-wrap items-center gap-x-3 gap-y-2">
      <Button type="text" aria-label="返回" @click="back">
        <template #icon>
          <IconifyIcon icon="lucide:arrow-left" />
        </template>
      </Button>
      <h1 class="mr-auto text-lg font-semibold md:text-xl">
        {{
          showCompleted
            ? `${verb}的${media === 'book' ? '书籍' : '电影'}`
            : title
        }}
      </h1>
      <template v-if="!showCompleted">
        <Button
          type="text"
          aria-label="定位到来源作品"
          :disabled="sourceIndex < 0"
          @click="locate"
        >
          <template #icon>
            <IconifyIcon icon="lucide:crosshair" />
          </template>
        </Button>
        <label class="flex items-center gap-2 whitespace-nowrap text-sm">
          <Switch
            size="small"
            :checked="onlyUnfinished"
            :aria-label="`仅显示未${verb}`"
            @update:checked="changeFilter($event === true)"
          />
          未{{ verb }}
        </label>
      </template>
    </header>

    <div
      v-if="loading"
      role="status"
      aria-label="加载榜单"
      class="grid flex-1 place-items-center"
    >
      <Spin />
    </div>
    <Empty v-else-if="failed" class="py-10" description="榜单加载失败">
      <Button @click="load">重试</Button>
    </Empty>
    <template v-else>
      <button
        v-if="!showCompleted"
        type="button"
        class="flex shrink-0 items-center gap-3 rounded-md border border-border px-3 py-2 text-left hover:bg-accent"
        @click="openCompleted"
      >
        <span class="flex-1 text-sm">
          {{ verb }} {{ completed.length }}/{{ works.length
          }}{{ media === 'book' ? ' 本' : ' 部' }}
          <Progress :percent="percent" :show-info="false" size="small" />
        </span>
        <IconifyIcon icon="lucide:chevron-right" aria-hidden="true" />
      </button>
      <div class="flex min-h-0 flex-1 flex-col gap-2 sm:flex-row">
        <nav
          aria-label="名次区间"
          class="grid shrink-0 grid-cols-5 gap-1 sm:flex sm:flex-col"
        >
          <button
            v-for="{ start, row } in ranges"
            :key="start"
            type="button"
            :disabled="row < 0"
            :aria-current="
              activeRange === start && row >= 0 ? 'true' : undefined
            "
            class="h-8 min-w-0 whitespace-nowrap rounded-md px-0.5 text-xs tabular-nums focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-60 sm:px-3 sm:text-sm"
            :class="
              activeRange === start && row >= 0
                ? 'bg-primary text-primary-foreground'
                : 'enabled:hover:bg-accent'
            "
            @click="jump(row)"
          >
            {{ start }}–{{ start + 49 }}
          </button>
        </nav>
        <div
          ref="feed"
          class="min-h-0 flex-1 overflow-auto rounded-md border border-border"
          @scroll="updateActiveRange"
        >
          <Empty
            v-if="visibleWorks.length === 0"
            class="py-10"
            description="暂无符合条件的作品"
          />
          <button
            v-for="work in visibleWorks"
            :key="work.workId ?? work.rank ?? work.title ?? ''"
            type="button"
            :aria-current="work.workId === workId ? 'true' : undefined"
            class="flex w-full items-center gap-3 border-b border-border px-3 py-2 text-left hover:bg-accent focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
            :class="{ 'bg-primary/10': work.workId === workId }"
            :style="{ height: `${rowHeight}px` }"
            @click="detail = work"
          >
            <span class="relative h-full w-12 shrink-0">
              <RankingCover :media="media" :path="work.coverPath" />
              <span
                class="absolute left-0 top-0 rounded-br rounded-tl bg-amber-200 px-1 text-xs font-semibold tabular-nums text-amber-950 dark:bg-amber-900 dark:text-amber-100"
              >
                {{ work.rank }}
              </span>
            </span>
            <span class="min-w-0 flex-1">
              <span class="line-clamp-2 font-medium">{{ work.title }}</span>
              <span
                v-if="work.completed"
                class="mt-1 block text-xs text-muted-foreground"
              >
                {{ verb }}
                <time v-if="work.finishDate" :datetime="work.finishDate">{{
                  work.finishDate
                }}</time>
              </span>
            </span>
          </button>
          <div
            v-if="rowsInLastRange > 0"
            :style="{
              height: `max(0px, calc(100% - ${rowsInLastRange * rowHeight}px))`,
            }"
            aria-hidden="true"
          ></div>
        </div>
      </div>
    </template>

    <AppModal
      :open="!!detail"
      :title="detail?.title"
      :footer="null"
      :submit-on-enter="false"
      centered
      @cancel="detail = undefined"
    >
      <div v-if="detail" class="flex items-center gap-4">
        <div class="h-28 w-[76px] shrink-0">
          <RankingCover :media="media" :path="detail.coverPath" />
        </div>
        <div class="flex flex-col gap-2">
          <p class="text-muted-foreground">
            豆瓣 Top 250 · 第 {{ detail.rank }} 名
          </p>
          <p v-if="detail.completed">
            {{ verb }}
            <time v-if="detail.finishDate" :datetime="detail.finishDate">{{
              detail.finishDate
            }}</time>
          </p>
          <a
            v-if="sourceUrl"
            :href="sourceUrl"
            target="_blank"
            rel="noopener noreferrer"
            class="text-primary hover:underline"
            >在豆瓣查看</a
          >
        </div>
      </div>
    </AppModal>
  </section>
</template>
