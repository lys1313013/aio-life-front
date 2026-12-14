<script setup lang="ts">
import type { WereadStatsSection } from '#/api/core/home-sections';
import type { WereadRecentBook } from '#/api/core/weread';

import {
  computed,
  nextTick,
  onBeforeUnmount,
  onDeactivated,
  onMounted,
  ref,
  watch,
} from 'vue';
import { useRouter } from 'vue-router';

import { useAccessStore, useUserStore } from '@vben/stores';

import dayjs from 'dayjs';

import { getWereadRecent } from '#/api/core/weread';
import { AppModal } from '#/components/app-modal';
import BusinessIcon from '#/components/BusinessIcon.vue';
import { useMenuVisualsStore } from '#/store/menu-visuals';
import { useSecondaryLockStore } from '#/store/secondary-lock';
import { findMenuChain } from '#/utils/menu-chain';
import BookLink from '#/views/my-hub/weread/book-link.vue';

import { useHomeRequest } from '../utils/useHomeRequest';
import { BUSINESS_CARD_MAX_HEIGHT } from './business-card-data';
import BusinessCardCover from './BusinessCardCover.vue';
import CardRefreshIndicator from './CardRefreshIndicator.vue';
import WereadStatsCard from './WereadStatsCard.vue';

const props = defineProps<{ withStats?: boolean }>();
const emit = defineEmits<{ visibility: [visible: boolean] }>();
const periods = ['week', 'month'] as const;
const previews = ref<InstanceType<typeof WereadStatsCard>[]>([]);
const detail = ref<WereadStatsSection>();
const router = useRouter();
const access = useAccessStore();
const user = useUserStore();
const visuals = useMenuVisualsStore();
const locks = useSecondaryLockStore();
const books = ref<WereadRecentBook[]>([]);
const connected = ref<boolean | null>(null);
const denied = ref(false);
const cardRef = ref<HTMLElement>();
const scrollRef = ref<HTMLElement>();
const draggingShelf = ref(false);
const firstColumns = 4;
const dragColumns = 2;
function columnStep(element: HTMLElement) {
  const column = element.querySelector<HTMLElement>('.weread-column');
  if (!column) return 0;
  const gap = Number.parseFloat(
    getComputedStyle(column.parentElement!).columnGap,
  );
  return column.getBoundingClientRect().width + gap;
}
function fetchFirstPage() {
  if (!props.withStats) return getWereadRecent();
  // 骨架与实书共用列宽。首批至少四列，超宽书架也要留出可拖动的余量。
  const shelf = scrollRef.value;
  const step = shelf && columnStep(shelf);
  const count = shelf && step ? Math.floor(shelf.clientWidth / step) + 1 : 0;
  return getWereadRecent(
    undefined,
    Math.min(20, Math.max(firstColumns, count) * rows.value),
  );
}
let shelfPointer:
  | undefined
  | {
      id: number;
      scrollLeft: number;
      x: number;
      y: number;
    };
let suppressShelfClick = false;

function startShelfDrag(event: PointerEvent) {
  suppressShelfClick = false;
  if (!event.isPrimary || event.button !== 0) return;
  if (!props.withStats && event.pointerType !== 'mouse') return;
  const element = scrollRef.value;
  if (!element || element.scrollWidth <= element.clientWidth) return;
  shelfPointer = {
    id: event.pointerId,
    scrollLeft: element.scrollLeft,
    x: event.clientX,
    y: event.clientY,
  };
}
function moveShelfDrag(event: PointerEvent) {
  const element = scrollRef.value;
  if (!element || shelfPointer?.id !== event.pointerId) return;
  if (event.buttons !== 1) {
    endShelfDrag(event);
    return;
  }
  const dx = event.clientX - shelfPointer.x;
  const dy = event.clientY - shelfPointer.y;
  if (!draggingShelf.value) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 6) return;
    if (Math.abs(dy) > Math.abs(dx)) {
      shelfPointer = undefined;
      return;
    }
    draggingShelf.value = true;
    suppressShelfClick = true;
    element.setPointerCapture(event.pointerId);
  }
  event.preventDefault();
  element.scrollLeft = shelfPointer.scrollLeft - dx;
}
function endShelfDrag(event: PointerEvent) {
  if (shelfPointer?.id !== event.pointerId) return;
  const start = shelfPointer;
  const dragged = draggingShelf.value;
  shelfPointer = undefined;
  draggingShelf.value = false;
  const element = scrollRef.value;
  if (!element || !props.withStats || !dragged || event.type !== 'pointerup')
    return;
  const distance = start.x - event.clientX;
  const step = columnStep(element);
  if (!step || Math.abs(distance) < 16) return;
  // 松手后至少移动两列，长拖仍按实际距离。先追加骨架再定位，避免被旧滚动边界截断。
  const page = Math.min(dragColumns, Math.ceil(element.clientWidth / step));
  const steps = Math.max(page, Math.round(Math.abs(distance) / step));
  const left = start.scrollLeft + Math.sign(distance) * steps * step;
  if (
    distance > 0 &&
    !moreFailed.value &&
    left + element.clientWidth >= element.scrollWidth - 32
  ) {
    void loadMore();
  }
  void nextTick(() => {
    if (element !== scrollRef.value || shelfPointer) return;
    element.scrollTo({
      left,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'instant'
        : 'smooth',
    });
  });
}
function guardShelfClick(event: MouseEvent) {
  // 拖动结束产生的 click 不能打开书籍或触发空白刷新；键盘点击仍然可用。
  if (suppressShelfClick && event.detail > 0) {
    event.preventDefault();
    event.stopPropagation();
    suppressShelfClick = false;
  }
}
const wideShelf = ref(false);
const rows = computed(() => (props.withStats || wideShelf.value ? 2 : 1));
const columns = computed(() => {
  const result: WereadRecentBook[][] = [];
  for (let index = 0; index < books.value.length; index += rows.value) {
    result.push(books.value.slice(index, index + rows.value));
  }
  return result;
});
const nextCursor = ref<null | string>(null);
const loadingMore = ref(false);
const moreFailed = ref(false);
let pageGeneration = 0;
const identity = computed(
  () => user.userInfo?.userId || user.userInfo?.id || '',
);
const chain = computed(() =>
  findMenuChain(
    access.accessMenus,
    [],
    [],
    visuals.cardMenu('section.weread')?.menuId ?? undefined,
  ),
);
const path = computed(() => chain.value.at(-1)?.path);
const locked = computed(
  () =>
    !locks.loaded ||
    denied.value ||
    chain.value.some(
      (menu) =>
        (locks.isMenuLocked(String(menu.menuId)) &&
          !locks.isUnlocked(menu.path)) ||
        (locks.showModal && locks.pendingTargetPath === menu.path),
    ),
);
const available = computed(() => !!path.value && !access.loginExpired);
const request = useHomeRequest({
  returnStaleSeconds: 300,
  onResume: () => fillViewport(),
  onSuspend: () => {
    pageGeneration++;
    loadingMore.value = false;
  },
  enabled: () => available.value && !locked.value,
  fetch: fetchFirstPage,
  onStart: () => {
    pageGeneration++;
    loadingMore.value = false;
    moreFailed.value = false;
  },
  apply: (data) => {
    books.value = data.books;
    connected.value = data.connected;
    nextCursor.value = data.nextCursor ?? null;
    void nextTick(() => {
      if (scrollRef.value) scrollRef.value.scrollLeft = 0;
      fillViewport();
    });
  },
  onError: (error) => {
    if (
      (error as { response?: { data?: { code?: number } } })?.response?.data
        ?.code === 2001
    ) {
      denied.value = true;
      books.value = [];
      connected.value = null;
    }
  },
});
const { loading, loaded, failed } = request;
const initialLoading = computed(() => !loaded.value && loading.value);
const placeholderColumns = computed(() => {
  if (initialLoading.value) {
    if (props.withStats) return firstColumns;
    return wideShelf.value ? 2 : 3;
  }
  if (!loadingMore.value) return 0;
  return props.withStats ? dragColumns : 1;
});
function refresh() {
  void request.load();
  for (const preview of previews.value) void preview.refresh();
}
function closeDetail() {
  detail.value = undefined;
}
watch(
  [
    identity,
    locked,
    available,
    () => connected.value === false,
    () => props.withStats,
  ],
  closeDetail,
  { flush: 'sync' },
);
onDeactivated(closeDetail);
const visible = computed(
  () =>
    available.value &&
    (connected.value !== false || failed.value || locked.value),
);
watch(visible, (value) => emit('visibility', value), { immediate: true });
watch(
  [identity, available, locked],
  () => {
    request.invalidate();
    pageGeneration++;
    loadingMore.value = false;
    moreFailed.value = false;
    nextCursor.value = null;
    books.value = [];
    connected.value = null;
    loaded.value = false;
    failed.value = false;
    if (available.value && !locked.value) void request.load();
  },
  { immediate: true, flush: 'sync' },
);
watch(
  identity,
  () => {
    denied.value = false;
  },
  { flush: 'sync' },
);
watch(
  () => locks.unlockedPaths.size,
  () => {
    denied.value = false;
  },
);
void visuals.load();
void locks.loadLockedMenus();
function openPage() {
  if (path.value) void router.push(path.value);
}
async function loadMore() {
  const cursor = nextCursor.value;
  const version = request.version();
  if (
    !request.current(version) ||
    !cursor ||
    loading.value ||
    loadingMore.value ||
    !available.value ||
    locked.value
  )
    return;
  const generation = ++pageGeneration;
  const valid = () =>
    request.current(version) &&
    generation === pageGeneration &&
    !locked.value &&
    available.value;
  loadingMore.value = true;
  moreFailed.value = false;
  try {
    const data = await getWereadRecent(cursor);
    if (!valid()) return;
    if (!data.connected) {
      connected.value = false;
      books.value = [];
      nextCursor.value = null;
      return;
    }
    books.value = [
      ...new Map(
        [...books.value, ...data.books].map((book) => [book.bookId, book]),
      ).values(),
    ];
    nextCursor.value =
      data.books.length > 0 && data.nextCursor !== cursor
        ? (data.nextCursor ?? null)
        : null;
    void nextTick(fillViewport);
  } catch (error) {
    if (!valid()) return;
    if (
      (error as { response?: { data?: { code?: number } } })?.response?.data
        ?.code === 2001
    ) {
      denied.value = true;
      books.value = [];
      nextCursor.value = null;
    } else moreFailed.value = true;
  } finally {
    if (valid()) loadingMore.value = false;
  }
}
function fillViewport() {
  const element = scrollRef.value;
  if (
    element &&
    element.clientWidth > 0 &&
    nextCursor.value &&
    !loading.value &&
    !loadingMore.value &&
    !moreFailed.value &&
    element.scrollWidth <= element.clientWidth + 1
  )
    void loadMore();
}
function onScroll() {
  const element = scrollRef.value;
  if (
    element &&
    !moreFailed.value &&
    element.scrollWidth - element.scrollLeft - element.clientWidth < 32
  )
    void loadMore();
}
function updateShelfMode() {
  const width = cardRef.value?.getBoundingClientRect().width ?? 0;
  if (width <= 0) return;
  const nextMode = !props.withStats && width >= 400;
  if (wideShelf.value !== nextMode) {
    wideShelf.value = nextMode;
    if (scrollRef.value) scrollRef.value.scrollLeft = 0;
  }
  void nextTick(fillViewport);
}
let resizeObserver: ResizeObserver | undefined;
watch(() => props.withStats, updateShelfMode, { flush: 'post' });
watch(
  cardRef,
  (element) => {
    resizeObserver?.disconnect();
    if (!element) return;
    updateShelfMode();
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver ??= new ResizeObserver(updateShelfMode);
      resizeObserver.observe(element);
    }
  },
  { flush: 'post' },
);
onMounted(() => {
  window.addEventListener('resize', updateShelfMode);
});
onBeforeUnmount(() => {
  resizeObserver?.disconnect();
  window.removeEventListener('resize', updateShelfMode);
});
function readingDate(value: string) {
  const date = dayjs(Number(value) * 1000);
  const prefix = date.isSame(dayjs(), 'day')
    ? ''
    : date.isSame(dayjs().subtract(1, 'day'), 'day')
      ? '昨天'
      : date.format(date.year() === dayjs().year() ? 'MM-DD' : 'YYYY-MM-DD');
  return `${prefix ? `${prefix} ` : ''}${date.format('HH:mm')}`;
}
</script>

<template>
  <section
    v-if="visible"
    ref="cardRef"
    class="weread-card relative flex min-w-0 flex-col rounded-xl border border-border bg-card text-card-foreground"
    :class="{ 'weread-card-wide': wideShelf, 'weread-merged': withStats }"
    :style="{ '--weread-max-height': `${BUSINESS_CARD_MAX_HEIGHT}px` }"
    aria-label="微信读书首页卡片"
    :aria-busy="loading"
  >
    <!-- 空白刷新按钮位于所有内容之下，支持键盘且不拦截书籍和标题。 -->
    <button
      type="button"
      class="weread-refresh absolute inset-0 rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
      aria-label="刷新微信读书"
      :disabled="loading || locked"
      @click.stop="refresh"
    ></button>
    <header
      class="pointer-events-none relative flex h-11 shrink-0 items-center justify-between px-2.5 sm:px-3"
    >
      <button
        type="button"
        class="pointer-events-auto flex min-h-11 items-center gap-2 text-base font-semibold hover:text-primary"
        aria-label="查看微信读书"
        @click.stop="openPage"
      >
        <BusinessIcon card-key="section.weread" class="size-4" />微信读书
      </button>
      <CardRefreshIndicator v-if="loading && loaded && !locked" />
    </header>
    <div
      v-if="locked"
      class="weread-placeholder pointer-events-none relative flex items-center justify-center text-sm text-muted-foreground"
    >
      <button
        class="pointer-events-auto min-h-11 px-3"
        type="button"
        @click.stop="openPage"
      >
        解锁
      </button>
    </div>
    <div
      v-else
      class="pointer-events-none relative flex min-h-0 min-w-0 flex-1"
    >
      <div v-if="withStats" class="weread-summaries pointer-events-auto">
        <WereadStatsCard
          v-for="period in periods"
          :key="period"
          ref="previews"
          :preview="period"
          @details="detail = $event"
        />
      </div>
      <div class="min-w-0 flex-1">
        <div
          v-if="initialLoading || books.length > 0"
          ref="scrollRef"
          class="weread-body relative"
          :class="{
            'weread-loading': initialLoading,
            'weread-scroll pointer-events-auto': !initialLoading,
            'weread-dragging': draggingShelf,
          }"
          :tabindex="initialLoading ? undefined : 0"
          :role="initialLoading ? 'status' : undefined"
          :aria-label="initialLoading ? '正在加载最近阅读' : '最近阅读列表'"
          @pointerdown.stop="startShelfDrag"
          @pointermove="moveShelfDrag"
          @pointerup="endShelfDrag"
          @pointercancel="endShelfDrag"
          @lostpointercapture.self="endShelfDrag"
          @mousedown.stop
          @touchstart.stop
          @dragstart.prevent
          @scroll.passive="onScroll"
          @click.capture="guardShelfClick"
          @click.stop="refresh"
        >
          <div class="weread-track">
            <div
              v-for="column in columns"
              :key="column[0]!.bookId"
              class="weread-column"
            >
              <div
                v-for="book in column"
                :key="book.bookId"
                class="weread-book pointer-events-auto"
                @click.stop
              >
                <BookLink
                  :book="book"
                  compact
                  :title="
                    withStats
                      ? [
                          book.title,
                          book.progress == null ? '' : `${book.progress}%`,
                          readingDate(book.readUpdateTime),
                        ]
                          .filter(Boolean)
                          .join(' · ')
                      : undefined
                  "
                  class="weread-book-link hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
                >
                  <BusinessCardCover
                    class="weread-cover"
                    :natural-ratio="!withStats"
                    :public-url="book.cover"
                    :icon="visuals.visual('section.weread').icon"
                  />
                  <span v-if="!withStats" class="weread-content">
                    <span class="weread-title truncate" :title="book.title">{{
                      book.title
                    }}</span>
                    <span class="weread-meta text-muted-foreground">
                      <span
                        class="shrink-0 tabular-nums"
                        :aria-label="`${book.title}阅读进度`"
                        >{{
                          book.progress == null ? '—' : `${book.progress}%`
                        }}</span
                      >
                      <span class="min-w-0 truncate tabular-nums">{{
                        readingDate(book.readUpdateTime)
                      }}</span>
                    </span>
                  </span>
                </BookLink>
              </div>
            </div>
            <div
              v-for="n in placeholderColumns"
              :key="`skeleton-${n}`"
              class="weread-column"
              :role="loadingMore && n === 1 ? 'status' : undefined"
              :aria-label="
                loadingMore && n === 1 ? '正在加载更多书籍' : undefined
              "
              @click.stop
            >
              <div
                v-for="row in rows"
                :key="row"
                class="weread-book weread-skeleton"
                aria-hidden="true"
              >
                <span
                  class="weread-cover image-loading-shimmer rounded bg-muted-foreground/10"
                ></span>
                <span v-if="!withStats" class="weread-content">
                  <span class="h-3 w-4/5 rounded bg-muted-foreground/10"></span>
                  <span
                    class="h-2.5 w-3/5 rounded bg-muted-foreground/10"
                  ></span>
                </span>
              </div>
            </div>
            <div v-if="moreFailed" class="weread-status">
              <button
                type="button"
                class="min-h-11 text-sm text-destructive"
                aria-label="重试加载更多书籍"
                @click.stop="loadMore"
              >
                加载失败，点击重试
              </button>
            </div>
          </div>
        </div>
        <div
          v-else
          class="weread-placeholder pointer-events-none relative flex items-center justify-center text-sm text-muted-foreground"
          role="status"
        >
          <button
            v-if="failed && withStats"
            type="button"
            class="pointer-events-auto min-h-11 text-primary"
            aria-label="重试最近阅读"
            @click.stop="request.load()"
          >
            加载失败，重试
          </button>
          <template v-else>
            {{ failed ? '加载失败，点击空白处重试' : '暂无最近阅读' }}
          </template>
        </div>
      </div>
    </div>
    <span
      v-if="failed && books.length > 0"
      class="pointer-events-none absolute right-3 top-3 text-xs text-destructive"
      role="alert"
      >刷新失败</span
    >
    <AppModal
      v-if="detail"
      open
      :footer="null"
      :width="520"
      :submit-on-enter="false"
      aria-label="微信读书阅读统计"
      @cancel="closeDetail"
    >
      <WereadStatsCard :initial-data="detail" />
    </AppModal>
  </section>
</template>

<style scoped>
.weread-card {
  box-sizing: border-box;

  --weread-card-height: 240px;
  --weread-body-height: calc(var(--weread-card-height) - 58px);
  --weread-columns: 3;
  --weread-gap: 12px;
  --weread-cover-height: min(144px, calc(var(--weread-body-height) - 62px));

  height: var(--weread-card-height);
  padding-bottom: 12px;
  overflow: hidden;
}

.weread-body {
  height: var(--weread-body-height);
  min-height: 0;
}

.weread-scroll {
  overflow: auto hidden;
  overscroll-behavior-x: contain;
  scrollbar-width: none;
  user-select: none;
}

.weread-dragging,
.weread-dragging :deep(*) {
  cursor: grabbing;
}

.weread-scroll::-webkit-scrollbar {
  display: none;
}

.weread-loading {
  overflow: hidden;
}

.weread-placeholder {
  min-height: var(--weread-body-height);
}

.weread-track {
  box-sizing: border-box;
  display: flex;
  width: 100%;
  height: 100%;
  gap: var(--weread-gap);
  padding-inline: 12px;
}

.weread-column {
  display: flex;
  flex: 0 0
    calc(
      (100% - var(--weread-gap) * (var(--weread-columns) - 1)) /
        var(--weread-columns)
    );
  flex-direction: column;
  min-width: 0;
}

.weread-book {
  display: flex;
  flex: 1 1 0;
  align-items: center;
  min-height: 0;
  min-width: 0;
}

.weread-skeleton,
.weread-card :deep(.weread-book-link) {
  position: relative;
  display: flex;
  width: 100%;
  min-width: 0;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  text-align: center;
}

.weread-card :deep(.weread-book-link .ant-spin) {
  position: absolute;
  top: 0;
  right: 0;
}

.weread-cover {
  width: min(calc(var(--weread-cover-height) * 2 / 3), 100%);
  height: var(--weread-cover-height);
  flex-shrink: 0;
}

.weread-content {
  display: flex;
  width: 100%;
  min-width: 0;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}

.weread-title {
  display: block;
  max-width: 100%;
  font-size: 13px;
  font-weight: 400;
  line-height: 20px;
}

.weread-meta {
  display: flex;
  max-width: 100%;
  align-items: center;
  justify-content: center;
  gap: 4px;
  font-size: 11px;
  font-weight: 400;
  line-height: 16px;
  white-space: nowrap;
}

.weread-status {
  display: flex;
  min-width: 160px;
  height: 100%;
  flex: 0 0 160px;
  align-items: center;
  justify-content: center;
}

/* 与首页网格共用外侧高度。周月摘要和两排书各分一半可用高度。 */
.weread-merged {
  --weread-gap: 10px;
  --weread-cover-height: calc(
    (var(--weread-body-height) - var(--weread-gap)) / 2
  );
}

.weread-summaries {
  display: grid;
  flex: 0 0 clamp(134px, 40%, 164px);
  grid-template-rows: repeat(2, minmax(0, 1fr));
  gap: var(--weread-gap);
  margin-inline: 12px var(--weread-gap);
}

.weread-merged .weread-placeholder {
  padding-right: 12px;
  font-size: 12px;
  text-align: center;
}

.weread-merged .weread-scroll {
  touch-action: pan-y pinch-zoom;
}

.weread-merged .weread-track {
  width: max-content;
  min-width: 100%;
  padding-left: 0;
}

.weread-merged .weread-column {
  flex: 0 0 calc(var(--weread-cover-height) * 2 / 3);
  gap: var(--weread-gap);
}

.weread-merged .weread-book {
  position: relative;
  width: calc(var(--weread-cover-height) * 2 / 3);
  flex: 0 0 var(--weread-cover-height);
}

.weread-merged .weread-cover,
.weread-merged :deep(.weread-book-link) {
  width: 100%;
  height: 100%;
  border-radius: 8px;
}

.weread-merged .weread-book > :deep(a:not(.weread-book-link)),
.weread-merged .weread-book > :deep(button:not(.weread-book-link)),
.weread-merged :deep(.weread-book-link small) {
  position: absolute;
  right: 0;
  bottom: 0;
  left: 0;
  padding: 2px;
  font-size: 11px;
  line-height: 14px;
  text-align: center;
  background: hsl(var(--card) / 92%);
}

.weread-card-wide {
  --weread-columns: 2;
  --weread-cover-height: min(
    104px,
    calc((var(--weread-body-height) - 8px) / 2)
  );
}

.weread-card-wide .weread-column {
  gap: 8px;
}

.weread-card-wide .weread-skeleton,
.weread-card-wide :deep(.weread-book-link) {
  height: 100%;
  flex-direction: row;
  justify-content: flex-start;
  gap: 12px;
  text-align: left;
}

.weread-card-wide .weread-content {
  flex: 1;
  align-items: flex-start;
}

.weread-card-wide .weread-meta {
  justify-content: flex-start;
}

.weread-card-wide .weread-title {
  width: 100%;
}

@media (min-width: 640px) {
  .weread-card {
    --weread-card-height: 250px;
  }
}

@media (min-width: 1024px) {
  .weread-card {
    --weread-card-height: var(--weread-max-height);
  }
}
</style>
