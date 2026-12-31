<script setup lang="ts">
import type { Component } from 'vue';

import type { BusinessCardItem, BusinessCardPage } from './business-card-data';

import {
  computed,
  nextTick,
  onActivated,
  onBeforeUnmount,
  onDeactivated,
  onMounted,
  ref,
  watch,
} from 'vue';

import { VbenIcon } from '@vben/common-ui';
import { useSortable } from '@vben/hooks';

import { Dropdown, Menu, MenuItem } from 'ant-design-vue';

import { getAccessFailure } from '#/api/request-error';
import RefreshableCardHeader from '#/components/RefreshableCardHeader.vue';
import MembershipLogo from '#/views/membership/MembershipLogo.vue';
import AnniversaryIcon from '#/views/my-hub/anniversary/AnniversaryIcon.vue';

import {
  BUSINESS_CARD_MAX_HEIGHT,
  GOAL_RING_RADIUS,
  GOAL_RING_WIDTH,
  goalProgressColor,
  goalRingDasharray,
} from './business-card-data';
import BusinessCardCover from './BusinessCardCover.vue';
import BusinessCardSkeleton from './BusinessCardSkeleton.vue';
import CardRefreshIndicator from './CardRefreshIndicator.vue';
import ReadingShelves from './ReadingShelves.vue';

const props = defineProps<{
  dragOrder?: boolean;
  fetchPage: (page: number) => Promise<BusinessCardPage>;
  goal?: boolean;
  icon: Component | string;
  iconColor?: string;
  locked?: boolean;
  media?: boolean;
  membership?: boolean;
  readingShelves?: boolean;
  reorder?: (ids: string[]) => Promise<unknown>;
  skeletonCount?: number;
  skeletonRowHeight?: number;
  title: string;
  unpin?: (id: string) => Promise<unknown>;
}>();
const emit = defineEmits<{
  'access-denied': [path: string];
  add: [];
  edit: [item: BusinessCardItem];
  navigate: [];
  unlock: [];
  visibility: [visible: boolean];
}>();
const items = ref<BusinessCardItem[]>([]);
const loading = ref(false);
const loadingMore = ref(false);
const error = ref(false);
const initialized = ref(false);
const visible = computed(
  () =>
    !!props.locked ||
    !initialized.value ||
    items.value.length > 0 ||
    error.value,
);
watch(visible, (value) => emit('visibility', value), { immediate: true });
const busyId = ref('');
const page = ref(0);
const hasMore = ref(false);
const orderRef = ref<HTMLElement>();
const dragging = ref(false);
const sortDisabled = computed(
  () => !props.dragOrder || props.locked || loading.value || !!busyId.value,
);
let suppressClickUntil = 0;
const scrollRef = ref<HTMLElement>();
const shelvesRef = ref<InstanceType<typeof ReadingShelves>>();
let generation = 0;
let mutation = 0;
let active = true;
let errorPage = 1;
let firstPageLoadedAt = 0;
const MAX_AGE = 60 * 60 * 1000;

function invalidateRead() {
  generation++;
  loading.value = false;
  loadingMore.value = false;
}

function invalidate(clear = false) {
  invalidateRead();
  mutation++;
  dragging.value = false;
  busyId.value = '';
  if (clear) {
    items.value = [];
    initialized.value = false;
    error.value = false;
  }
}

async function load(reset = false) {
  if (
    !active ||
    document.visibilityState === 'hidden' ||
    props.locked ||
    (loading.value && !reset)
  )
    return;
  if (!reset && initialized.value && !hasMore.value && !error.value) return;
  const version = ++generation;
  const targetPage = reset ? 1 : error.value ? errorPage : page.value + 1;
  loading.value = true;
  loadingMore.value = targetPage > 1;
  error.value = false;
  try {
    const result = await props.fetchPage(targetPage);
    if (version !== generation || !active || props.locked) return;
    if (targetPage === 1) firstPageLoadedAt = Date.now();
    const merged = targetPage === 1 ? [] : items.value;
    items.value = [
      ...new Map(
        [...merged, ...result.items].map((item) => [item.id, item]),
      ).values(),
    ];
    page.value = targetPage;
    hasMore.value = result.items.length > 0 && result.hasMore;
    initialized.value = true;
  } catch (error_) {
    if (version !== generation) return;
    const failure = getAccessFailure(error_);
    if (failure) {
      items.value = [];
      page.value = 0;
      hasMore.value = false;
      if (failure.kind === 'locked') emit('access-denied', failure.path);
    }
    error.value = true;
    errorPage = failure ? 1 : targetPage;
  } finally {
    if (version === generation) {
      loading.value = false;
      loadingMore.value = false;
    }
  }
  await nextTick();
  // A short first page must not strand subsequent pages without a scroll bar.
  const el = scrollRef.value;
  if (
    !error.value &&
    hasMore.value &&
    (props.readingShelves
      ? shelvesRef.value?.needsMore()
      : el && el.scrollHeight <= el.clientHeight)
  )
    void load();
}

function onScroll() {
  if (props.readingShelves) return;
  const el = scrollRef.value;
  if (
    !error.value &&
    el &&
    el.scrollHeight - el.scrollTop - el.clientHeight < 32
  )
    void load();
}

async function act(item: BusinessCardItem, direction?: -1 | 1) {
  if (busyId.value || loading.value || props.locked) return;
  const actionVersion = ++mutation;
  const dataVersion = generation;
  const current = () =>
    actionVersion === mutation &&
    dataVersion === generation &&
    active &&
    !props.locked;
  busyId.value = item.id;
  try {
    if (direction) {
      const index = items.value.findIndex((row) => row.id === item.id);
      const ordered = [...items.value];
      const other = index + direction;
      if (other < 0 || other >= ordered.length) return;
      [ordered[index], ordered[other]] = [ordered[other]!, ordered[index]!];
      await props.reorder?.(ordered.map((row) => row.id));
      if (current()) items.value = ordered;
    } else {
      await props.unpin?.(item.id);
      if (current())
        items.value = items.value.filter((row) => row.id !== item.id);
    }
  } catch {
    // A stale ordering set may be rejected after changes on another device.
    if (current()) await load(true);
  } finally {
    if (actionVersion === mutation) busyId.value = '';
  }
}

async function saveOrder(from: number, to: number) {
  if (sortDisabled.value || !active || from === to || !props.reorder) return;
  const before = [...items.value];
  const item = before[from];
  if (!item || to < 0 || to >= before.length) return;
  const ordered = [...before];
  ordered.splice(from, 1);
  ordered.splice(to, 0, item);
  const actionVersion = ++mutation;
  const dataVersion = generation;
  const current = () =>
    actionVersion === mutation &&
    dataVersion === generation &&
    active &&
    !props.locked;
  busyId.value = item.id;
  items.value = ordered;
  try {
    await props.reorder(ordered.map((row) => row.id));
  } catch {
    if (current()) {
      items.value = before;
      await load(true);
    }
  } finally {
    if (actionVersion === mutation) busyId.value = '';
  }
}
function editItem(item: BusinessCardItem) {
  if (dragging.value || Date.now() < suppressClickUntil || busyId.value) return;
  emit('edit', item);
}
watch(
  orderRef,
  async (container, _, onCleanup) => {
    if (!container || !props.dragOrder) return;
    let cancelled = false;
    let destroy: (() => void) | undefined;
    let ids: string[] = [];
    let version = generation;
    onCleanup(() => {
      cancelled = true;
      destroy?.();
    });
    const sortable = await useSortable(container, {
      draggable: '[data-goal-id]',
      delay: 300,
      delayOnTouchOnly: false,
      touchStartThreshold: 5,
      forceFallback: true,
      animation: window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 0
        : 150,
      ghostClass: 'opacity-30',
      chosenClass: 'goal-order-chosen',
      disabled: sortDisabled.value,
      onChoose() {
        dragging.value = true;
        ids = items.value.map((row) => row.id);
        version = generation;
      },
      onUnchoose() {
        if (dragging.value) suppressClickUntil = Date.now() + 450;
        dragging.value = false;
      },
      onEnd(event) {
        dragging.value = false;
        suppressClickUntil = Date.now() + 450;
        const { item, oldIndex, oldDraggableIndex, newDraggableIndex } = event;
        // Restore Sortable's DOM move before Vue applies the saved order.
        if (oldIndex !== undefined) {
          item.remove();
          container.insertBefore(item, container.children[oldIndex] ?? null);
        }
        if (
          ('originalEvent' in event &&
            event.originalEvent instanceof Event &&
            event.originalEvent.type.endsWith('cancel')) ||
          version !== generation ||
          ids.join(',') !== items.value.map((row) => row.id).join(',')
        )
          return;
        if (oldDraggableIndex !== undefined && newDraggableIndex !== undefined)
          void saveOrder(oldDraggableIndex, newDraggableIndex);
      },
    }).initializeSortable();
    if (cancelled) {
      sortable?.destroy();
      return;
    }
    const stop = watch(
      sortDisabled,
      (value) => sortable?.option('disabled', value),
      { immediate: true },
    );
    destroy = () => {
      stop();
      sortable?.destroy();
    };
  },
  { flush: 'post' },
);

function resume() {
  if (!active || document.visibilityState === 'hidden' || busyId.value) return;
  if (error.value) void load();
  else if (!initialized.value || Date.now() - firstPageLoadedAt >= MAX_AGE)
    void load(true);
}

function visibilityChanged() {
  if (!active) return;
  if (document.visibilityState === 'hidden') invalidateRead();
  else resume();
}
onMounted(() => {
  void load(true);
  document.addEventListener('visibilitychange', visibilityChanged);
});
onActivated(() => {
  if (!active) {
    active = true;
    resume();
  }
});
onDeactivated(() => {
  active = false;
  invalidate();
});
onBeforeUnmount(() => {
  active = false;
  invalidate();
  document.removeEventListener('visibilitychange', visibilityChanged);
});
watch(
  () => props.locked,
  (locked) => {
    invalidate(locked);
    if (!locked) void load(true);
  },
);
defineExpose({
  reload() {
    // 列表保存时首页可能处于后台，恢复显示后仍需补刷。
    firstPageLoadedAt = 0;
    return load(true);
  },
});
</script>

<template>
  <section
    v-if="visible"
    class="business-list-card flex h-auto min-h-0 min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-card text-card-foreground md:h-[250px] lg:h-[280px]"
    :class="{
      'media-list-card': media && !readingShelves,
      'membership-card': membership,
      'reading-list-card': readingShelves,
    }"
    :style="{ maxHeight: `${BUSINESS_CARD_MAX_HEIGHT}px` }"
    :aria-label="title"
  >
    <RefreshableCardHeader
      class="px-2.5 sm:px-3"
      :label="`刷新${title}`"
      :loading="loading"
      :show-indicator="false"
      :disabled="locked || !!busyId"
      :refresh="() => load(true)"
    >
      <button
        type="button"
        class="home-card-title flex min-h-11 min-w-0 items-center gap-2 text-base font-semibold hover:text-primary"
        @click="emit('navigate')"
      >
        <VbenIcon
          :icon="icon"
          :style="{ color: iconColor || 'hsl(var(--foreground))' }"
          class="size-4 shrink-0"
        /><span>{{ title }}</span>
      </button>
      <div v-if="!locked" class="flex items-center">
        <CardRefreshIndicator
          v-if="loading && items.length > 0 && !loadingMore"
          :class="readingShelves ? 'absolute right-full mr-1' : 'mr-1'"
        />
        <button
          type="button"
          class="card-icon"
          :aria-label="`新增${title}`"
          @click="emit('add')"
        >
          <VbenIcon icon="mdi:plus" class="size-5" />
        </button>
      </div>
    </RefreshableCardHeader>
    <button
      v-if="locked"
      type="button"
      class="m-3 flex min-h-11 items-center justify-center gap-2 text-muted-foreground"
      :aria-label="`解锁${title}`"
      @click="emit('unlock')"
    >
      <VbenIcon icon="mdi:lock-outline" class="size-5" />
    </button>
    <div
      v-else
      ref="scrollRef"
      class="business-card-scroll relative min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-2.5 sm:px-3"
      :style="
        !readingShelves && items.length === 0
          ? {
              minHeight: membership
                ? 'calc(4 * var(--membership-row-height) + var(--business-card-bottom-padding))'
                : media
                  ? 'calc(var(--media-row-height) + var(--business-card-bottom-padding))'
                  : `calc(${(skeletonRowHeight || 64) * (skeletonCount || 1)}px + var(--business-card-bottom-padding))`,
            }
          : {}
      "
      :class="{
        'pt-1': media && !readingShelves,
        'reading-card-scroll': readingShelves,
        'reading-card-placeholder': readingShelves && items.length === 0,
      }"
      @scroll="onScroll"
    >
      <ReadingShelves
        v-if="readingShelves"
        ref="shelvesRef"
        :items="items"
        :icon="icon"
        :loading="loading"
        :loading-more="loadingMore"
        @edit="emit('edit', $event)"
        @more="!error && load()"
      />
      <div v-else ref="orderRef" :class="{ 'media-row-grid': media }">
        <div
          v-for="(item, index) in items"
          :key="item.id"
          class="group flex min-w-0 items-center rounded-lg transition-colors hover:bg-secondary/50"
          :data-goal-id="dragOrder ? item.id : undefined"
          :class="{ 'goal-sort-row': dragOrder }"
          :aria-busy="(!!busyId && dragOrder) || busyId === item.id"
        >
          <button
            type="button"
            class="flex min-h-14 min-w-0 flex-1 items-center gap-3 rounded-lg px-2 py-2 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
            :class="{
              'goal-row': goal,
              'membership-row': item.membership,
              'media-row': item.media,
            }"
            :disabled="!!busyId"
            :aria-label="`编辑${item.title}`"
            @click="editItem(item)"
            @keydown.alt.up.prevent="dragOrder && saveOrder(index, index - 1)"
            @keydown.alt.down.prevent="dragOrder && saveOrder(index, index + 1)"
          >
            <span
              v-if="item.progressPercent !== undefined"
              class="relative order-last flex size-14 shrink-0 items-center justify-center"
              role="progressbar"
              :aria-label="`${item.title}进度`"
              :aria-valuenow="item.progressPercent"
              :aria-valuemin="0"
              :aria-valuemax="100"
            >
              <svg
                class="absolute inset-0 size-full -rotate-90"
                viewBox="0 0 56 56"
                fill="none"
                :stroke="goalProgressColor(item.progressPercent)"
                :stroke-width="GOAL_RING_WIDTH"
                aria-hidden="true"
              >
                <circle
                  cx="28"
                  cy="28"
                  :r="GOAL_RING_RADIUS"
                  stroke-opacity="0.15"
                />
                <circle
                  v-if="item.progressPercent > 0"
                  cx="28"
                  cy="28"
                  :r="GOAL_RING_RADIUS"
                  :stroke-dasharray="goalRingDasharray(item.progressPercent)"
                  stroke-linecap="round"
                />
              </svg>
              <span class="text-xs font-medium tabular-nums"
                >{{ item.progressPercent }}%</span
              >
            </span>
            <BusinessCardCover
              v-else-if="item.media"
              class="media-cover"
              :file-id="item.fileId"
              :fallback-file-id="item.coverUrl"
              :icon="icon"
            />
            <span
              v-else-if="item.emoji"
              class="flex w-8 shrink-0 justify-center text-2xl"
            >
              <AnniversaryIcon :icon="item.emoji" />
            </span>
            <MembershipLogo
              v-else-if="item.membership"
              :icon-key="item.providerIconKey"
              :category="item.category"
              :name="item.title"
            />
            <VbenIcon
              v-else
              :icon="item.icon || icon"
              class="mx-1 size-6 shrink-0 text-muted-foreground"
            />
            <span class="min-w-0 flex-1">
              <span
                class="line-clamp-2 break-words text-sm font-medium"
                :class="item.media || goal ? 'leading-4' : 'leading-5'"
                >{{ item.title }}</span
              >
              <span
                class="mt-1 flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground"
                :class="{ 'flex-wrap': item.progressPercent !== undefined }"
              >
                <span
                  v-if="item.media"
                  class="size-1 shrink-0 rounded-full"
                  :class="
                    item.inProgress ? 'bg-primary/70' : 'bg-muted-foreground/40'
                  "
                  aria-hidden="true"
                ></span>
                <span class="truncate">{{ item.subtitle }}</span>
                <span
                  v-if="item.dueDate"
                  class="inline-flex shrink-0 items-center gap-1 tabular-nums"
                  :aria-label="`截止 ${item.dueDate}`"
                >
                  <span class="mr-0.5" aria-hidden="true">·</span>
                  <VbenIcon
                    icon="mdi:calendar-blank-outline"
                    class="size-3.5"
                    aria-hidden="true"
                  />
                  <span>{{ item.dueDate }}</span>
                </span>
                <VbenIcon
                  v-if="item.autoRenew"
                  icon="mdi:autorenew"
                  class="size-3 shrink-0"
                  aria-label="自动续费"
                />
              </span>
              <span
                v-if="item.detail"
                class="mt-0.5 block truncate text-xs text-muted-foreground"
                >{{ item.detail }}</span
              >
            </span>
            <span
              v-if="item.badge"
              class="shrink-0 whitespace-nowrap text-xs tabular-nums"
              :class="
                item.badgeTone === 'info'
                  ? 'text-blue-600 dark:text-blue-400'
                  : item.badgeTone === 'warning'
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-muted-foreground'
              "
              >{{ item.badge }}</span
            >
          </button>
          <span
            v-if="dragOrder && busyId === item.id"
            role="status"
            aria-label="正在保存排序"
            class="card-icon shrink-0"
            ><VbenIcon icon="mdi:loading" class="animate-spin"
          /></span>
          <Dropdown v-if="unpin && !dragOrder" :trigger="['click']">
            <button
              type="button"
              class="card-icon shrink-0"
              :disabled="!!busyId || loading"
              :aria-label="`${item.title}操作`"
            >
              <VbenIcon
                :icon="busyId === item.id ? 'mdi:loading' : 'mdi:dots-vertical'"
                :class="{ 'animate-spin': busyId === item.id }"
              />
            </button>
            <template #overlay>
              <Menu>
                <MenuItem
                  v-if="reorder"
                  :disabled="index === 0"
                  @click="act(item, -1)"
                >
                  上移
                </MenuItem>
                <MenuItem
                  v-if="reorder"
                  :disabled="index === items.length - 1"
                  @click="act(item, 1)"
                >
                  下移
                </MenuItem>
                <MenuItem @click="act(item)">取消首页固定</MenuItem>
              </Menu>
            </template>
          </Dropdown>
        </div>
      </div>
      <BusinessCardSkeleton
        v-if="!readingShelves && loading && items.length === 0"
        :goal="goal"
        :media="media"
        :count="skeletonCount || 1"
        :row-height="
          membership
            ? 'var(--membership-row-height)'
            : media
              ? 'var(--media-row-height)'
              : skeletonRowHeight
        "
      />
      <BusinessCardSkeleton
        v-else-if="!readingShelves && loadingMore"
        :media="media"
        :count="1"
        :row-height="media ? 'var(--media-row-height)' : undefined"
        label="加载更多"
      />
      <button
        v-if="error"
        type="button"
        class="flex min-h-11 w-full items-center justify-center gap-1 text-sm text-muted-foreground"
        :class="{
          'absolute inset-x-0 top-0 bg-card/95':
            items.length > 0 && errorPage === 1,
          'reading-card-retry': readingShelves && items.length === 0,
        }"
        :aria-label="`${title}加载失败，重试`"
        @click="load()"
      >
        <VbenIcon icon="mdi:refresh" class="size-4" />重试
      </button>
    </div>
  </section>
</template>

<style scoped>
.goal-sort-row {
  user-select: none;
  -webkit-touch-callout: none;
}

.goal-order-chosen {
  background: hsl(var(--accent));
  box-shadow: 0 4px 14px rgb(0 0 0 / 10%);
  cursor: grabbing;
}

.business-list-card {
  --business-card-bottom-padding: 10px;

  container: business-card / inline-size;
}

.business-card-scroll {
  padding-bottom: var(--business-card-bottom-padding);
}

.reading-list-card {
  --shelf-cover-height: 99px;
  --shelf-top-padding: 8px;
}

@media (min-width: 768px) and (max-width: 1023px) {
  .reading-list-card {
    --shelf-cover-height: 84px;
  }
}

.reading-card-scroll {
  padding-top: var(--shelf-top-padding);
}

.reading-card-placeholder {
  min-height: calc(
    var(--shelf-cover-height) + var(--shelf-top-padding) +
      var(--business-card-bottom-padding)
  );
}

.reading-card-retry {
  min-height: var(--shelf-cover-height);
}

@media (min-width: 640px) {
  .business-list-card {
    --business-card-bottom-padding: 12px;
  }
}

.goal-row {
  /* 56px 进度环与上下各 4px 留白，平板 250px 卡片可完整展示三行。 */
  min-height: 64px;
  padding-block: 4px;
}

.membership-row {
  min-height: var(--membership-row-height);
  padding-block: calc((var(--membership-row-height) - 40px) / 2);
}

.membership-card {
  --membership-card-height: 280px;

  /* 标题 44px、边框 2px，剩余高度均分给四条会员和底部留白。 */
  --membership-row-height: calc(
    (
        var(--membership-card-height) - 46px -
          var(--business-card-bottom-padding)
      ) /
      4
  );
}

@media (min-width: 768px) {
  .membership-card {
    --membership-card-height: 250px;
  }
}

@media (min-width: 1024px) {
  .membership-card {
    --membership-card-height: 280px;
  }
}

.media-row {
  height: var(--media-row-height, 64px);
  gap: 10px;
  padding-block: 4px;
}

.media-list-card {
  --media-row-height: 64px;
}

@media (min-width: 768px) {
  .media-list-card {
    --media-card-height: 250px;

    /* 标题 44px、边框 2px、顶部 4px，剩余高度分配给三行和底部内边距。 */
    --media-row-height: calc(
      (var(--media-card-height) - 50px - var(--business-card-bottom-padding)) /
        3
    );
  }
}

@media (min-width: 1024px) {
  .media-list-card {
    --media-card-height: 280px;
  }
}

.media-cover {
  width: calc((var(--media-row-height, 64px) - 16px) * 2 / 3);
  height: calc(var(--media-row-height, 64px) - 16px);
}

:deep(.media-row-grid) {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  column-gap: 12px;
}

@container business-card (min-width: 380px) {
  :deep(.media-row-grid) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.card-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  color: hsl(var(--muted-foreground));
}

.card-icon:hover {
  color: hsl(var(--primary));
}

.card-icon:disabled {
  cursor: wait;
  opacity: 0.5;
}
</style>
