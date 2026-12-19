<script lang="ts" setup>
import type { EchartsUIType } from '@vben/plugins/echarts';

import type {
  WereadStatsBucket,
  WereadStatsGranularity,
  WereadStatsSection,
} from '#/api/core/home-sections';

import {
  computed,
  onActivated,
  onBeforeUnmount,
  onDeactivated,
  onMounted,
  ref,
  watch,
} from 'vue';
import { useRouter } from 'vue-router';

import { EchartsUI, useEcharts } from '@vben/plugins/echarts';
import { useAccessStore, useUserStore } from '@vben/stores';

import { getWereadStats } from '#/api/core/home-sections';
import BusinessIcon from '#/components/BusinessIcon.vue';
import RefreshableCardHeader from '#/components/RefreshableCardHeader.vue';
import { useActiveRequest } from '#/composables/useActiveRequest';
import { useCardAccessFailure } from '#/composables/useCardAccessFailure';
import { useMenuVisualsStore } from '#/store/menu-visuals';
import { useSecondaryLockStore } from '#/store/secondary-lock';
import { findMenuChain } from '#/utils/menu-chain';

import CardRefreshIndicator from './CardRefreshIndicator.vue';

const props = defineProps<{
  initialData?: WereadStatsSection;
  preview?: 'month' | 'week';
}>();
const emit = defineEmits<{
  details: [data: WereadStatsSection];
  visibility: [visible: boolean];
}>();
const router = useRouter();
const access = useAccessStore();
const user = useUserStore();
const visuals = useMenuVisualsStore();
const locks = useSecondaryLockStore();

const STORAGE_PREFIX = 'home:weread-stats:granularity:';
const RETURN_STALE_MS = 5 * 60 * 1000;
const granularityOptions = [
  { label: '周', value: 'week' },
  { label: '月', value: 'month' },
  { label: '年', value: 'year' },
] as const;

const identity = computed(
  () => user.userInfo?.userId || user.userInfo?.id || '',
);
const granularity = ref<WereadStatsGranularity>(
  props.preview ?? props.initialData?.granularity ?? readGranularity(),
);
const data = ref<null | WereadStatsSection>(null);
const lastSuccess = ref(0);
let active = true;
let hasShownBars = false;
let resettingForIdentity = false;
let timer: ReturnType<typeof setInterval> | undefined;
let visibilityBound = false;

const chain = computed(() =>
  findMenuChain(
    access.accessMenus,
    [],
    [],
    visuals.cardMenu('section.weread-stats')?.menuId ?? undefined,
  ),
);
const path = computed(() => chain.value.at(-1)?.path);
const { deniedPath, forbidden, handleAccessFailure } = useCardAccessFailure(
  identity,
  path,
);
const available = computed(
  () => !!path.value && !access.loginExpired && !forbidden.value,
);
const locked = computed(
  () =>
    !locks.loaded ||
    !!deniedPath.value ||
    chain.value.some(
      (menu) =>
        (locks.isMenuLocked(String(menu.menuId)) &&
          !locks.isUnlocked(menu.path)) ||
        (locks.showModal && locks.pendingTargetPath === menu.path),
    ),
);

function storageKey() {
  return `${STORAGE_PREFIX}${identity.value}`;
}
function readGranularity(): WereadStatsGranularity {
  if (typeof window === 'undefined') return 'week';
  try {
    const value = window.localStorage.getItem(storageKey());
    return value === 'month' || value === 'year' ? value : 'week';
  } catch {
    return 'week';
  }
}
function persistGranularity(value: WereadStatsGranularity) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(storageKey(), value);
  } catch {
    /* 隐私模式或存储不可用时只保留本次会话。 */
  }
}

const request = useActiveRequest<WereadStatsSection>({
  enabled: canRefresh,
  fetch: () => getWereadStats(granularity.value),
  reloadOnActivate: () => false,
  apply: (result) => {
    data.value = result;
    lastSuccess.value = Date.now();
  },
  onError: handleAccessFailure,
  onSettled: scheduleRefresh,
});
const { loading, loaded, failed } = request;
defineExpose({ refresh: () => request.load() });

const visible = computed(
  () =>
    available.value &&
    (locked.value ||
      failed.value ||
      !loaded.value ||
      data.value?.connected !== false),
);
watch(visible, (value) => emit('visibility', value), { immediate: true });

// 切换与重试期间保留旧数据，汇总文案与图表沿用同一份数据粒度。
const displayGranularity = computed(
  () => data.value?.granularity ?? granularity.value,
);
const periodLabel = computed(
  () =>
    ({ month: '本月', week: '本周', year: '本年' })[displayGranularity.value] ??
    '本周',
);
const previousLabel = computed(
  () =>
    ({ month: '上月', week: '上周', year: '上年' })[displayGranularity.value] ??
    '上周',
);
const emptyText = computed(
  () =>
    ({
      month: '本月还没有阅读记录',
      week: '本周还没有阅读记录',
      year: '本年还没有阅读记录',
    })[displayGranularity.value] ?? '还没有阅读记录',
);
const totalParts = computed(() =>
  data.value ? durationParts(data.value.totalSeconds) : [],
);
const totalText = computed(() =>
  data.value ? formatDuration(data.value.totalSeconds) : '—',
);
const averageText = computed(() =>
  data.value ? formatDuration(data.value.dailyAverageSeconds) : '—',
);
const change = computed<null | {
  direction: number;
  text: string;
  title: string;
}>(() => {
  const current = data.value;
  if (!current) return null;
  const previous = current.previousTotalSeconds;
  const total = current.totalSeconds;
  const title = `较${previousLabel.value}同期（${current.previousPeriodStart} 至 ${current.previousPeriodEnd}），上期 ${formatDuration(previous)}，本期 ${formatDuration(total)}`;
  if (previous <= 0) {
    return total <= 0
      ? { direction: 0, text: '—', title }
      : { direction: 1, text: '新增', title };
  }
  const percent = Math.round(((total - previous) / previous) * 100);
  if (percent === 0) return { direction: 0, text: '持平', title };
  return {
    direction: percent > 0 ? 1 : -1,
    text: `${percent > 0 ? '+' : ''}${percent}%`,
    title,
  };
});
const skeletonBars = computed(() =>
  granularity.value === 'week' ? 7 : granularity.value === 'month' ? 31 : 12,
);

const monthPeak = computed(() =>
  Math.max(1, ...(data.value?.buckets ?? []).map((bucket) => bucket.seconds)),
);
function openPreview() {
  if (locked.value) openPage();
  else if (failed.value) void request.load();
  else if (data.value) emit('details', data.value);
}

const chartRef = ref<EchartsUIType>();
const { renderEcharts } = useEcharts(chartRef);

function durationParts(seconds: number) {
  if (!seconds || seconds <= 0) return [{ value: '0', unit: '分钟' }];
  if (seconds < 60) return [{ value: '不足 1', unit: '分钟' }];
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return [{ value: String(minutes), unit: '分钟' }];
  const parts = [{ value: String(Math.floor(minutes / 60)), unit: '小时' }];
  const rest = minutes % 60;
  if (rest > 0) parts.push({ value: String(rest), unit: '分' });
  return parts;
}

function formatDuration(seconds: number) {
  return durationParts(seconds)
    .map(({ value, unit }) => `${value} ${unit}`)
    .join(' ');
}

function bucketTitle(bucket: WereadStatsBucket, mode: WereadStatsGranularity) {
  if (mode === 'year') {
    const [year, month] = bucket.key.split('-');
    return `${year}年${Number(month)}月`;
  }
  const [, month, day] = bucket.key.split('-');
  return `${Number(month)}月${Number(day)}日`;
}

function draw() {
  const current = data.value;
  if (!current?.connected || !chartRef.value) return;

  const minutes = current.buckets.map((bucket) =>
    Math.max(0, bucket.seconds / 60),
  );
  const maxMinutes = Math.max(1, ...minutes);
  const barCount = minutes.filter((value) => value > 0).length;
  const delayStep = Math.min(150, 660 / Math.max(1, barCount - 1));
  let barIndex = 0;
  const barDelays = minutes.map((value) => {
    const delay = Math.round(barIndex * delayStep);
    if (value > 0) barIndex++;
    return delay;
  });
  const mode = current.granularity;

  function animateFirstBars() {
    if (hasShownBars || barCount === 0 || data.value !== current) return false;
    hasShownBars = true;
    return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  renderEcharts(() => ({
    animation: animateFirstBars(),
    animationDelay: (index: number) => barDelays[index] ?? 0,
    animationDuration: 180,
    grid: { bottom: 0, containLabel: true, left: 2, right: 2, top: 6 },
    tooltip: {
      axisPointer: { type: 'shadow' },
      confine: true,
      formatter: (params: any) => {
        const item = Array.isArray(params) ? params[0] : params;
        const bucket = current.buckets[item?.dataIndex];
        if (!bucket) return '';
        return `${bucketTitle(bucket, mode)}<br/>${
          bucket.seconds > 0 ? formatDuration(bucket.seconds) : '未阅读'
        }`;
      },
      trigger: 'axis',
    },
    xAxis: {
      axisLabel: {
        color: '#8c8c8c',
        fontSize: 10,
        interval: mode === 'month' ? (index: number) => index % 7 === 0 : 0,
        margin: 6,
      },
      axisLine: { lineStyle: { color: 'rgba(128, 128, 128, 0.25)' } },
      axisTick: { show: false },
      data: current.buckets.map((bucket) =>
        mode === 'week'
          ? bucket.label.replace(/^周/, '')
          : mode === 'year'
            ? bucket.label.replace(/月$/, '')
            : bucket.label,
      ),
      type: 'category',
    },
    yAxis: { max: maxMinutes, show: false, type: 'value' },
    series: [
      {
        barMaxWidth: mode === 'week' ? 36 : 24,
        barWidth: mode === 'week' ? '72%' : undefined,
        barMinHeight: 2,
        data: current.buckets.map((bucket, index) => ({
          itemStyle: {
            borderRadius: [3, 3, 0, 0],
            color: '#34a6ff',
          },
          value: bucket.seconds > 0 ? minutes[index] : null,
        })),
        type: 'bar',
      },
    ],
  }));
}

function clearTimer() {
  if (timer) clearInterval(timer);
  timer = undefined;
}
function refreshInterval() {
  if (data.value?.connected === false) return 0;
  const seconds = data.value?.refreshInterval;
  return typeof seconds === 'number' && Number.isFinite(seconds) && seconds > 0
    ? seconds * 1000
    : 0;
}
function stale() {
  if (!lastSuccess.value) return true;
  return (
    refreshInterval() > 0 && Date.now() - lastSuccess.value >= refreshInterval()
  );
}
function canRefresh() {
  return (
    active &&
    document.visibilityState !== 'hidden' &&
    available.value &&
    !locked.value
  );
}
function scheduleRefresh() {
  clearTimer();
  if (!canRefresh() || refreshInterval() <= 0) return;
  timer = setInterval(
    () => {
      if (stale()) void request.load();
    },
    Math.min(refreshInterval(), 30_000),
  );
}
function resume() {
  if (
    canRefresh() &&
    (!loaded.value ||
      failed.value ||
      !lastSuccess.value ||
      Date.now() - lastSuccess.value >= RETURN_STALE_MS)
  )
    void request.load();
  scheduleRefresh();
}
function visibilityChanged() {
  if (document.visibilityState === 'hidden') {
    clearTimer();
    request.invalidate();
  } else {
    resume();
  }
}

function openPage() {
  if (deniedPath.value) return locks.triggerUnlock(deniedPath.value, false);
  if (path.value) void router.push(path.value);
}
function changeGranularity(value: unknown) {
  const next = value === 'month' || value === 'year' ? value : 'week';
  if (next === granularity.value) return;
  granularity.value = next;
}

watch(granularity, (next) => {
  if (!props.preview) persistGranularity(next);
  if (resettingForIdentity || !available.value || locked.value) return;
  void request.load(true);
});
watch(
  identity,
  () => {
    hasShownBars = false;
  },
  { flush: 'sync' },
);
// 详情首次打开沿用刚点击的摘要。切换账号或重新解锁后必须重新读取。
let initialSnapshot = props.initialData;
watch(
  [identity, available, locked],
  () => {
    const initial = initialSnapshot;
    initialSnapshot = undefined;
    request.invalidate();
    clearTimer();
    resettingForIdentity = true;
    granularity.value =
      props.preview ?? initial?.granularity ?? readGranularity();
    resettingForIdentity = false;
    data.value = null;
    lastSuccess.value = 0;
    loaded.value = false;
    failed.value = false;
    if (!available.value || locked.value) return;
    if (initial) {
      data.value = initial;
      lastSuccess.value = Date.now();
      loaded.value = true;
    } else void request.load();
  },
  { flush: 'sync', immediate: true },
);
watch([data, chartRef], draw, { flush: 'post' });

onMounted(() => {
  void visuals.load();
  void locks.loadLockedMenus();
  document.addEventListener('visibilitychange', visibilityChanged);
  visibilityBound = true;
  resume();
});
onActivated(() => {
  active = true;
  resume();
});
onDeactivated(() => {
  active = false;
  clearTimer();
});
onBeforeUnmount(() => {
  clearTimer();
  if (visibilityBound) {
    document.removeEventListener('visibilitychange', visibilityChanged);
  }
});
</script>

<template>
  <button
    v-if="preview && visible"
    type="button"
    class="reading-preview flex min-w-0 flex-col justify-between rounded-lg bg-muted text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
    :aria-label="
      locked
        ? '解锁微信读书'
        : failed
          ? `重试${periodLabel}阅读`
          : `查看${periodLabel}阅读统计`
    "
    :aria-busy="loading"
    :title="
      data && !failed
        ? `${periodLabel}阅读 ${totalText}，日均 ${averageText}`
        : undefined
    "
    @click.stop="openPreview"
  >
    <span
      class="flex w-full items-center justify-between text-xs font-medium text-muted-foreground"
    >
      {{ periodLabel }}阅读
      <span v-if="failed && data" class="text-[11px] text-destructive"
        >刷新失败</span
      >
      <CardRefreshIndicator v-else-if="loading && data" />
    </span>
    <span
      v-if="locked || (!data && failed)"
      class="text-xs text-muted-foreground"
    >
      {{ locked ? '解锁' : '加载失败，点击重试' }}
    </span>
    <template v-else-if="data">
      <span class="flex items-baseline gap-1.5 whitespace-nowrap tabular-nums">
        <span
          v-for="part in totalParts"
          :key="part.unit"
          class="inline-flex items-baseline gap-0.5"
        >
          <span class="text-lg font-medium leading-5 lg:text-xl lg:leading-6">{{
            part.value
          }}</span>
          <span class="text-[11px] font-medium text-muted-foreground">{{
            part.unit === '分' ? '分钟' : part.unit
          }}</span>
        </span>
      </span>
      <span v-if="preview === 'week'" class="flex w-full justify-between">
        <span
          v-for="day in data.buckets"
          :key="day.key"
          class="flex flex-col items-center gap-0.5"
          :title="`${bucketTitle(day, 'week')}，${formatDuration(day.seconds)}`"
        >
          <span
            class="reading-mark"
            :class="{ 'reading-active': day.seconds > 0 }"
          >
            <svg
              v-if="day.seconds > 0"
              viewBox="0 0 14 14"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="m3 7 2.7 2.7L11 4.3"
                stroke="currentColor"
                stroke-width="1.8"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>
          </span>
          <span class="text-[10px] leading-3 text-muted-foreground">{{
            day.label.replace('周', '')
          }}</span>
        </span>
      </span>
      <span v-else class="flex h-7 w-full gap-0.5">
        <span
          v-for="day in data.buckets"
          :key="day.key"
          class="reading-track flex flex-1 items-end rounded-full"
          :title="`${bucketTitle(day, 'month')}，${formatDuration(day.seconds)}`"
        >
          <span
            v-if="day.seconds > 0"
            class="reading-active min-h-0.5 w-full rounded-full"
            :style="{ height: `${(day.seconds / monthPeak) * 100}%` }"
          ></span>
        </span>
      </span>
    </template>
    <template v-else>
      <span
        class="h-4 w-2/3 animate-pulse rounded bg-muted-foreground/20"
      ></span>
      <span
        class="h-7 w-full animate-pulse rounded bg-muted-foreground/10"
      ></span>
    </template>
  </button>
  <section
    v-else-if="!preview && visible"
    class="dashboard-section relative flex min-w-0 flex-col text-card-foreground"
    :class="
      props.initialData
        ? 'h-[min(320px,60vh)]'
        : 'h-[240px] rounded-xl border border-border bg-card sm:h-[250px] lg:h-[280px]'
    "
    aria-label="微信读书阅读统计"
    :aria-busy="loading"
  >
    <RefreshableCardHeader
      class="h-11 px-2.5 sm:px-3"
      label="刷新阅读统计"
      :error="failed && loaded"
      :loading="loading"
      :refresh="() => request.load(true)"
    >
      <button
        type="button"
        class="pointer-events-auto flex min-h-11 items-center gap-2 text-base font-semibold hover:text-primary"
        aria-label="查看微信读书"
        @click.stop="openPage"
      >
        <BusinessIcon card-key="section.weread-stats" class="size-4" />阅读统计
      </button>
      <div
        class="pointer-events-auto relative z-10 flex shrink-0 gap-0.5 rounded-lg bg-muted p-[3px]"
        role="group"
        aria-label="阅读统计粒度"
      >
        <button
          v-for="option in granularityOptions"
          :key="option.value"
          type="button"
          class="min-h-[26px] min-w-[30px] cursor-pointer rounded-md px-2 py-0.5 text-xs transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-default"
          :class="
            granularity === option.value
              ? 'bg-card text-foreground'
              : 'text-muted-foreground hover:text-foreground'
          "
          :disabled="loading || locked"
          :aria-label="`按${option.label}统计`"
          :aria-pressed="granularity === option.value"
          @click.stop="changeGranularity(option.value)"
        >
          {{ option.label }}
        </button>
      </div>
    </RefreshableCardHeader>

    <div
      v-if="locked"
      class="flex flex-1 items-center justify-center text-sm text-muted-foreground"
    >
      <button type="button" class="min-h-11 px-3" @click.stop="openPage">
        解锁
      </button>
    </div>

    <div
      v-else-if="!loaded && loading"
      class="flex min-h-0 flex-1 flex-col gap-1 px-2.5 pb-2 sm:px-3"
      role="status"
      aria-label="正在加载阅读统计"
    >
      <div class="h-6 w-36 animate-pulse rounded bg-muted-foreground/20"></div>
      <div class="h-3 w-24 animate-pulse rounded bg-muted-foreground/20"></div>
      <div class="mt-auto flex h-[100px] items-end gap-1.5" aria-hidden="true">
        <span
          v-for="index in skeletonBars"
          :key="index"
          class="flex-1 animate-pulse rounded-t bg-muted-foreground/20"
          :style="{ height: `${25 + ((index * 17) % 60)}%` }"
        ></span>
      </div>
    </div>

    <div
      v-else-if="failed && !loaded"
      class="flex flex-1 flex-col items-center justify-center gap-2 text-sm text-muted-foreground"
    >
      <span>阅读统计加载失败</span>
      <button
        type="button"
        class="rounded px-3 py-1 text-primary hover:bg-accent"
        @click.stop="request.load(true)"
      >
        重试
      </button>
    </div>

    <div
      v-else-if="data"
      class="flex min-h-0 flex-1 flex-col px-2.5 pb-2 sm:px-3"
    >
      <div class="flex items-baseline justify-between gap-2">
        <div
          class="flex min-w-0 flex-wrap items-baseline gap-x-1.5 gap-y-0.5"
          role="group"
          :aria-label="`${periodLabel} ${totalText}`"
        >
          <span class="text-xs text-muted-foreground" aria-hidden="true">{{
            periodLabel
          }}</span>
          <span
            v-for="part in totalParts"
            :key="part.unit"
            class="inline-flex items-baseline gap-1 whitespace-nowrap"
            aria-hidden="true"
          >
            <span class="text-base font-medium tabular-nums leading-6">{{
              part.value
            }}</span>
            <span class="text-xs font-normal text-muted-foreground">{{
              part.unit
            }}</span>
          </span>
        </div>
      </div>
      <div
        class="mt-0.5 flex flex-wrap items-baseline gap-x-4 gap-y-0.5 text-xs text-muted-foreground"
      >
        <span>日均 {{ averageText }}</span>
        <span
          v-if="change"
          class="inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap"
          :title="change.title"
          :aria-label="`${change.title}，${change.text}`"
        >
          <span class="mr-1">比{{ previousLabel }}</span>
          <span v-if="change.direction > 0" aria-hidden="true">↑</span>
          <span v-else-if="change.direction < 0" aria-hidden="true">↓</span>
          {{ change.text }}
        </span>
      </div>
      <div class="relative mt-1 min-h-0 flex-1">
        <EchartsUI ref="chartRef" height="100%" width="100%" />
        <div
          v-if="data.totalSeconds === 0"
          class="pointer-events-none absolute inset-0 flex items-center justify-center text-xs text-muted-foreground"
        >
          {{ emptyText }}
        </div>
        <div
          v-if="loading && loaded"
          class="pointer-events-none absolute inset-0 flex items-center justify-center bg-card/40"
        >
          <CardRefreshIndicator />
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.reading-preview {
  padding: 7px 10px;
}

.reading-mark,
.reading-track {
  background: hsl(var(--foreground) / 9%);
}

.reading-mark {
  width: 14px;
  height: 14px;
  border-radius: 3px;
}

.reading-active {
  color: hsl(var(--card));
  background: hsl(219deg 75% 56%);
}

.dark .reading-active {
  background: hsl(217deg 100% 78%);
}

@media (min-width: 1024px) {
  .reading-preview {
    padding: 10px;
  }
}
</style>
