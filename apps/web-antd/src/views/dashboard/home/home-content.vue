<script lang="ts" setup>
import type { Component } from 'vue';

import type { HomeSectionKind } from '#/api/core/home-sections';
import type { Task } from '#/api/core/todo';
import type { TimeSlot } from '#/views/time/time-tracker/types';

import {
  computed,
  defineAsyncComponent,
  h,
  nextTick,
  onActivated,
  onDeactivated,
  onMounted,
  onUnmounted,
  ref,
  shallowRef,
  watch,
} from 'vue';
import { useRouter } from 'vue-router';

import { VbenIcon } from '@vben/common-ui';
import { useAccessStore, useUserStore } from '@vben/stores';
import { openWindow } from '@vben/utils';

import { PushpinOutlined } from '@ant-design/icons-vue';
import { message } from 'ant-design-vue';
import dayjs from 'dayjs';

import {
  getDashboardCardDetail,
  getDashboardTasks,
  getWatchedTasks,
} from '#/api/core/dashboard';
import { getPinnedThoughts } from '#/api/core/think';
import { changeTaskState } from '#/api/core/todo';
import { getUserBindListApi } from '#/api/core/user-bind';
import BusinessIcon from '#/components/BusinessIcon.vue';
import RefreshableCardHeader from '#/components/RefreshableCardHeader.vue';
import {
  ACTION_OPEN_EXERCISE_MODAL,
  ACTION_OPEN_TIME_TRACKER_MODAL,
} from '#/constants/action';
import { useHomeCardsStore } from '#/store/home-cards';
import { useMenuVisualsStore } from '#/store/menu-visuals';
import { useQuickNavStore } from '#/store/quick-nav';
import { useSecondaryLockStore } from '#/store/secondary-lock';
import { accountBindingNavigationRevision } from '#/utils/binding-navigation';
import { findMenuChain } from '#/utils/menu-chain';

import AnalysisCard from './components/analysis-card.vue';
import BusinessCardSkeleton from './components/BusinessCardSkeleton.vue';
import ExerciseSummaryCard from './components/ExerciseSummaryCard.vue';
import GithubRecentCommits from './components/GithubRecentCommits.vue';
import HomeCardPending from './components/HomeCardPending.vue';
import HomeCardSortGrid from './components/HomeCardSortGrid.vue';
import { useHomeRequest } from './utils/useHomeRequest';

// 仅为已启用的卡片下载代码，等待期间按业务结构预留空间。
function lazyCard<T extends Component>(
  load: () => Promise<{ default: T }>,
  fallback = '',
) {
  const retry = shallowRef<() => void>();
  return defineAsyncComponent<T>({
    loader: () => load().then((module) => module.default),
    delay: 0,
    loadingComponent: ({ only, kind }: { kind?: string; only?: string }) =>
      h(HomeCardPending, {
        kind: only ?? kind ?? fallback,
        retry: retry.value,
      }),
    onError(_error, reload) {
      retry.value = () => {
        retry.value = undefined;
        reload();
      };
    },
  });
}

const FinanceCalendarCard = lazyCard(
  () => import('#/components/finance-calendar/FinanceCalendarCard.vue'),
);
const BusinessCards = lazyCard(() => import('./components/BusinessCards.vue'));
const QuickNavSection = lazyCard(
  () => import('./components/QuickNavSection.vue'),
  'links',
);
const SummaryHomeCard = lazyCard(
  () => import('./components/SummaryHomeCard.vue'),
);
const AnalyticsTimeTracker = lazyCard(
  () => import('./analytics-time-tracker.vue'),
  'time',
);
const WereadRecentCard = lazyCard(
  () => import('./components/WereadRecentCard.vue'),
  'weread',
);
const WereadStatsCard = lazyCard(
  () => import('./components/WereadStatsCard.vue'),
  'weread-stats',
);

interface OverviewItem {
  cardKey: string;
  icon: Component | string;
  iconColor?: string;
  iconClickUrl?: string;
  title: string;
  titleClickUrl?: string;
  totalTitle?: string;
  totalValue?: number | string;
  value?: number | string;
  valueColor?: string;
  loading?: boolean;
  refreshing?: boolean;
  error?: boolean;
  type?: string;
  refreshInterval?: number;
}

function sectionKind(key: string): HomeSectionKind {
  return key.slice(8) as HomeSectionKind;
}

const homeCards = useHomeCardsStore();
const menuVisuals = useMenuVisualsStore();
const menuAccess = useAccessStore();
const locks = useSecondaryLockStore();
// 两项设置始终独立保存。共享同一个菜单权限时，在最近阅读的位置合并展示。
const mergeWeread = computed(() => {
  const menuId = menuVisuals.cardMenu('section.weread')?.menuId;
  return (
    !!menuId &&
    menuId === menuVisuals.cardMenu('section.weread-stats')?.menuId &&
    homeCards.enabled('section.weread') &&
    homeCards.enabled('section.weread-stats')
  );
});
const sections = computed(() =>
  mergeWeread.value
    ? homeCards.sections.filter(
        (item) => item.cardKey !== 'section.weread-stats',
      )
    : homeCards.sections,
);
const sectionMenus: Record<string, string[]> = {
  'section.exercise': ['/record/exercise', '/my-hub/exercise'],
  'section.github': ['/coding/github'],
  'section.thoughts': ['/record/think', '/my-hub/think'],
  'section.time': ['/time/time-tracker', '/time/dashboard'],
  'section.watched': ['/task/todo', '/task-center/todo'],
};
function lockedCardMenu(key: string) {
  const paths = sectionMenus[key] ?? [];
  const source = menuVisuals.cardMenu(key);
  const chains = paths.map((path) =>
    findMenuChain(menuAccess.accessMenus, [path]),
  );
  if (source?.menuId)
    chains.push(findMenuChain(menuAccess.accessMenus, [], [], source.menuId));
  const hiddenMenus =
    menuVisuals.snapshot?.menus.flatMap(({ menuId, path }) =>
      path && (paths.includes(path) || (menuId && source?.menuId === menuId))
        ? [{ menuId: menuId ?? undefined, path }]
        : [],
    ) ?? [];
  return chains
    .flat()
    .concat(hiddenMenus)
    .find(
      (menu) =>
        menu.menuId != null &&
        locks.isMenuLocked(menu.menuId) &&
        !locks.isUnlocked(menu.path),
    )?.path;
}
onMounted(() => menuVisuals.load());
const sectionVisibility = ref<Record<string, boolean>>({});
function sectionVisible(section: { cardKey: string }) {
  if (sectionMenus[section.cardKey] && lockedCardMenu(section.cardKey))
    return true;
  if (section.cardKey === 'section.watched')
    return (
      !watchedLoaded.value ||
      watchedError.value ||
      watchedTasks.value.length > 0
    );
  if (section.cardKey === 'section.github') return githubBound.value;
  if (section.cardKey === 'section.exercise')
    return exerciseLoading.value || !exerciseEmpty.value;
  return sectionVisibility.value[section.cardKey] !== false;
}
const overviewCards = computed<OverviewItem[]>(() => {
  if (loading.value && overviewItems.value.length === 0)
    return homeCards.items
      .filter((item) => item.group === 'overview' && item.isEnabled === 1)
      .map((item) => ({
        cardKey: item.cardKey,
        title: item.title,
        icon: item.icon,
        loading: true,
      }));
  return overviewItems.value
    .filter(
      (item) =>
        !lockedCardMenu(item.cardKey) &&
        (item.loading ||
          item.error ||
          (item.value !== undefined &&
            item.value !== null &&
            item.value !== '')),
    )
    .sort((a, b) => homeCards.order(a.cardKey) - homeCards.order(b.cardKey));
});
let active = true;
let dataGeneration = 0;
const openingEditor = ref('');
let openRevision = 0;

// 保留首次点击参数，模块加载完成并挂载后再打开。后续操作或离开首页使旧点击失效。
function homeEditor(key: string, load: () => Promise<{ default: Component }>) {
  const component = shallowRef<Component>();
  async function open(show: () => void, id?: null | string) {
    if (!active || lockedCardMenu(key)) return;
    const revision = ++openRevision;
    const generation = dataGeneration;
    const token = menuAccess.accessToken;
    const current = () =>
      active &&
      revision === openRevision &&
      generation === dataGeneration &&
      token === menuAccess.accessToken &&
      !menuAccess.loginExpired &&
      document.visibilityState !== 'hidden' &&
      !lockedCardMenu(key);
    openingEditor.value = '';
    if (!component.value) {
      openingEditor.value = id ? `${key}:${id}` : key;
      try {
        const editor = await load();
        if (!current()) return;
        component.value = editor.default;
        await nextTick();
      } catch {
        if (current()) message.error('编辑器加载失败，请重新点击');
        return;
      } finally {
        if (revision === openRevision) openingEditor.value = '';
      }
    }
    if (current()) show();
  }
  return { component, open };
}
const { component: TimeTrackerModal, open: launchTime } = homeEditor(
  'section.time',
  () => import('../../time/time-tracker/components/TimeTrackerModal.vue'),
);
const { component: ExerciseAddModal, open: launchExercise } = homeEditor(
  'section.exercise',
  () => import('../../my-hub/exercise/components/ExerciseAddModal.vue'),
);
const { component: ThinkModal, open: launchThought } = homeEditor(
  'section.thoughts',
  () => import('../../my-hub/think/ThinkModal.vue'),
);
const { component: TaskEditModal, open: launchTask } = homeEditor(
  'section.watched',
  () => import('../../task-center/todo/task-edit-modal.vue'),
);

const cardVersions = new Map<string, number>();
const homeUser = useUserStore();
const overviewItems = ref<OverviewItem[]>([]);

const watchedTasks = ref<Task[]>([]);
let watchedRevision = 0;
const previousStages = new Map<string, number>();
const taskBusy = ref(new Set<string>());
const watchedRequest = useHomeRequest({
  intervalSeconds: 1800,
  fetch: async () => {
    const revision = watchedRevision;
    return { revision, tasks: await getWatchedTasks() };
  },
  enabled: () =>
    homeCards.enabled('section.watched') && !lockedCardMenu('section.watched'),
  apply: (data) => {
    if (data.revision !== watchedRevision || taskBusy.value.size > 0) return;
    previousStages.clear();
    watchedTasks.value = data.tasks;
  },
  initialLoading: true,
});
const {
  loading: watchedLoading,
  loaded: watchedLoaded,
  failed: watchedError,
} = watchedRequest;
interface PinnedThought {
  id: string;
  content?: string;
  createTime?: string;
  hiddenContent: boolean;
}
const pinnedThoughts = ref<
  Pick<PinnedThought, 'content' | 'createTime' | 'id'>[]
>([]);
const thoughtsRequest = useHomeRequest({
  intervalSeconds: 3600,
  fetch: getPinnedThoughts,
  enabled: () =>
    homeCards.enabled('section.thoughts') &&
    !lockedCardMenu('section.thoughts'),
  apply: (data) => {
    pinnedThoughts.value = (data || []).map((item: PinnedThought) => ({
      id: item.id,
      createTime: item.createTime,
      content: item.hiddenContent ? '内容已隐藏' : item.content,
    }));
  },
  initialLoading: true,
});
const {
  loading: thoughtsLoading,
  loaded: thoughtsLoaded,
  failed: thoughtsError,
} = thoughtsRequest;
const thinkModalVisible = ref(false);
const editingThoughtId = ref<null | string>(null);
const timeTrackerModalRef = ref();
const timeTrackerDate = ref('');
const timeTrackerToday = ref(dayjs().format('YYYY-MM-DD'));
const timeTrackerDateCaption = computed(() =>
  timeTrackerDate.value && timeTrackerDate.value !== timeTrackerToday.value
    ? timeTrackerDate.value
    : '',
);
const nowMinutes = ref(new Date().getHours() * 60 + new Date().getMinutes());
const timeTrackerNowTimer = ref<ReturnType<typeof setInterval>>();
const exerciseModalRef = ref();
const exerciseSummaryCardRef = ref();
const exerciseLoading = ref(true);
const exerciseEmpty = ref(false);

function handleExerciseLoaded(isEmpty: boolean) {
  exerciseLoading.value = false;
  exerciseEmpty.value = isEmpty;
}

const timeTrackerCardRef = ref();
const githubRecentCommitsRef = ref();
const githubBound = ref(false);
const githubUsername = ref('');

function editTime(slot?: TimeSlot, date?: string, records?: TimeSlot[]) {
  void launchTime(() => {
    if (date && date !== timeTrackerDate.value) return;
    void timeTrackerModalRef.value?.open(slot, date, records);
  });
}
function openExercise() {
  void launchExercise(() => exerciseModalRef.value?.open());
}

function openTimeTracker() {
  if (
    !timeTrackerCardRef.value?.date ||
    timeTrackerCardRef.value?.loading ||
    timeTrackerCardRef.value?.ignoreClick()
  )
    return;
  editTime(undefined, timeTrackerCardRef.value.date);
}

async function refreshTimeTracker() {
  if (!homeCards.enabled('section.time')) return;
  await timeTrackerCardRef.value?.loadData?.();
}

// 本地缓存的 GitHub 绑定决策 + 用户名：秒填，让最近提交区块与其它区块同时出现
const GITHUB_BIND_CACHE_KEY = `aio-life:github-bind:${homeUser.userInfo?.userId || homeUser.userInfo?.id || ''}`;

interface GithubBindCache {
  bound: boolean;
  username?: string;
}

function readGithubBindCache(): GithubBindCache | null {
  try {
    const raw = localStorage.getItem(GITHUB_BIND_CACHE_KEY);
    return raw ? (JSON.parse(raw) as GithubBindCache) : null;
  } catch {
    return null;
  }
}

function writeGithubBindCache(data: GithubBindCache) {
  try {
    localStorage.setItem(GITHUB_BIND_CACHE_KEY, JSON.stringify(data));
  } catch {
    // 隐私模式等场景忽略写入失败
  }
}

function clearGithubBindCache() {
  localStorage.removeItem(GITHUB_BIND_CACHE_KEY);
}

function restoreGithubCache() {
  const cached = readGithubBindCache();
  if (cached) {
    githubBound.value = cached.bound;
    githubUsername.value = cached.username || '';
  }
}

const githubBindingRequest = useHomeRequest({
  enabled: () => homeCards.enabled('section.github'),
  fetch: getUserBindListApi,
  apply: (binds) => {
    const githubBind = binds.find(
      (item) => item.platform === 'github' && item.platformUsername,
    );
    const username = githubBind?.platformUsername || '';
    githubUsername.value = username;
    if (username) {
      writeGithubBindCache({
        bound: githubBound.value,
        username,
      });
    } else {
      clearGithubBindCache();
    }
  },
  onError: (error) => console.error('查询 GitHub 绑定失败:', error),
});

const editingWatchedTask = ref<null | Task>(null);

function openEditTaskModal(task: Task) {
  if (taskBusy.value.has(task.id)) return;
  void launchTask(() => {
    if (!taskBusy.value.has(task.id))
      editingWatchedTask.value =
        watchedTasks.value.find((item) => item.id === task.id) ?? null;
  }, task.id);
}

const refreshTimers = new Map<string, ReturnType<typeof setTimeout>>();
const cardLastSettled = new Map<string, number>();

function loadWatchedTasks() {
  if (!homeCards.enabled('section.watched')) return Promise.resolve();
  return watchedRequest.load();
}

function loadPinnedThoughts() {
  if (!homeCards.enabled('section.thoughts')) return Promise.resolve();
  return thoughtsRequest.load();
}

function removeWatched(id: string) {
  watchedRevision++;
  previousStages.delete(id);
  watchedTasks.value = watchedTasks.value.filter((t) => t.id !== id);
  editingWatchedTask.value = null;
}
function savedWatched(task: Task) {
  if (task.isStarred !== 1) return removeWatched(task.id);
  if (
    task.status === 2 &&
    editingWatchedTask.value &&
    editingWatchedTask.value.status !== 2
  ) {
    previousStages.set(task.id, editingWatchedTask.value.status);
  }
  editingWatchedTask.value = null;
  replaceWatched(task);
}
function replaceWatched(task: Task) {
  watchedRevision++;
  const index = watchedTasks.value.findIndex((t) => t.id === task.id);
  if (index !== -1) watchedTasks.value[index] = task;
}

function openThinkModal(id: null | string) {
  void launchThought(() => {
    editingThoughtId.value = id;
    thinkModalVisible.value = true;
  }, id);
}

function onThoughtSaved() {
  void thoughtsRequest.load(true);
}

function onThoughtDeleted() {
  void thoughtsRequest.load(true);
}

async function handleCompleteTask(task: Task) {
  if (taskBusy.value.has(task.id)) return;
  taskBusy.value.add(task.id);
  const status = task.status === 2 ? (previousStages.get(task.id) ?? 0) : 2;
  if (task.status !== 2) previousStages.set(task.id, task.status);
  // 快捷完成后原位保留到下次刷新，撤销时恢复之前的阶段。
  replaceWatched({ ...task, status });
  try {
    const result = await changeTaskState(task.id, {
      version: task.version,
      status,
    });
    if (!lockedCardMenu('section.watched')) replaceWatched(result);
  } catch {
    if (!lockedCardMenu('section.watched')) replaceWatched(task);
  } finally {
    taskBusy.value.delete(task.id);
  }
}
function formatTimeRange(task: Task) {
  return [
    task.plannedDate,
    task.startTime?.slice(11, 16),
    task.endTime ? `– ${task.endTime.slice(11, 16)}` : '',
  ]
    .filter(Boolean)
    .join(' ');
}

function formatThoughtTime(dateStr?: string): string {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hour = String(date.getHours()).padStart(2, '0');
  return `${year}-${month}-${day} ${hour}`;
}

function clearCardTimer(type?: string) {
  if (type && refreshTimers.has(type)) {
    clearTimeout(refreshTimers.get(type));
    refreshTimers.delete(type);
  }
}

function setupCardRefresh(item: OverviewItem) {
  const { type, refreshInterval } = item;
  if (!type) return;

  clearCardTimer(type);
  if (
    !active ||
    document.visibilityState === 'hidden' ||
    !Number.isFinite(refreshInterval) ||
    !refreshInterval ||
    refreshInterval <= 0
  )
    return;

  const interval = refreshInterval * 1000;
  const elapsed = Date.now() - (cardLastSettled.get(type) ?? Date.now());
  refreshTimers.set(
    type,
    setTimeout(() => refreshCard(item), Math.max(0, interval - elapsed)),
  );
}

function pauseOverview() {
  dataGeneration++;
  openRevision++;
  openingEditor.value = '';
  refreshTimers.forEach((timer) => clearTimeout(timer));
  refreshTimers.clear();
  overviewItems.value.forEach((item) => {
    item.loading = false;
    item.refreshing = false;
  });
}

function handleVisibilityChange() {
  if (!active) return;
  if (document.visibilityState === 'hidden') {
    pauseOverview();
    return;
  }
  updateNow();
  overviewItems.value.forEach((item) => {
    if (item.type && (item.error || !cardLastSettled.has(item.type))) {
      void refreshCard(item);
    } else {
      setupCardRefresh(item);
    }
  });
  syncBindingCards();
}

function stopTimers() {
  active = false;
  pauseOverview();
  document.removeEventListener('visibilitychange', handleVisibilityChange);
  clearInterval(timeTrackerNowTimer.value);
}
onUnmounted(stopTimers);
onDeactivated(stopTimers);
onActivated(() => {
  if (active) return;
  active = true;
  document.addEventListener('visibilitychange', handleVisibilityChange);
  startNowTimer();
  handleVisibilityChange();
});

function updateNow() {
  if (!active || document.visibilityState === 'hidden') return;
  const now = new Date();
  timeTrackerToday.value = dayjs(now).format('YYYY-MM-DD');
  nowMinutes.value = now.getHours() * 60 + now.getMinutes();
}
function startNowTimer() {
  updateNow();
  timeTrackerNowTimer.value = setInterval(updateNow, 60_000);
}
onMounted(startNowTimer);

const needsOverview = () =>
  homeCards.enabled('section.github') ||
  homeCards.items.some(
    (item) => item.group === 'overview' && item.isEnabled === 1,
  );
const overviewRequest = useHomeRequest({
  enabled: needsOverview,
  initialLoading: needsOverview(),
  fetch: getDashboardTasks,
  apply: (tasks) => {
    // GITHUB 卡出现 ⟺ 后端 Redis 决策判定展示（未绑定则无此卡）；以任务列表为准修正本地缓存
    githubBound.value = tasks.some((t) => t.type === 'GITHUB');
    writeGithubBindCache({
      bound: githubBound.value,
      username: githubUsername.value,
    });
    const items: OverviewItem[] = [];
    // 2. 构建初始列表（占位符）
    tasks
      .filter((task) =>
        homeCards.enabled(`overview.${task.type.toLowerCase()}`),
      )
      .sort(
        (a, b) =>
          homeCards.order(`overview.${a.type.toLowerCase()}`) -
          homeCards.order(`overview.${b.type.toLowerCase()}`),
      )
      .forEach((task) => {
        const previous = overviewItems.value.find(
          (item) => item.type === task.type,
        );
        items.push({
          ...previous,
          cardKey: `overview.${task.type.toLowerCase()}`,
          title: task.title,
          type: task.type,
          loading: !previous,
          refreshing: !!previous,
          icon: task.icon,
          iconColor: task.iconColor,
          totalTitle: task.totalTitle,
          totalValue: previous?.totalValue ?? '',
          value: previous?.value ?? '',
        });
      });

    overviewItems.value = items;

    // 3. 首次加载与后续刷新共用状态收尾，单张卡片失败不影响其他卡片。
    overviewItems.value.forEach((item) => {
      loadCard(item);
    });
  },
});
const { loading, failed: overviewError } = overviewRequest;
let bindingCardsRevision = accountBindingNavigationRevision.value;
function syncBindingCards() {
  if (
    !active ||
    document.visibilityState === 'hidden' ||
    bindingCardsRevision === accountBindingNavigationRevision.value
  )
    return;
  bindingCardsRevision = accountBindingNavigationRevision.value;
  void githubBindingRequest.load(true);
  void overviewRequest.load(true);
}
watch(accountBindingNavigationRevision, syncBindingCards);

onMounted(() => {
  document.addEventListener('visibilitychange', handleVisibilityChange);
  if (homeCards.enabled('section.links')) void quickNavStore.load();
  if (homeCards.enabled('section.github')) {
    restoreGithubCache();
    void githubBindingRequest.load();
  }
  void loadWatchedTasks();
  void loadPinnedThoughts();
  void overviewRequest.load();
});

async function refreshCard(item: OverviewItem, force = false) {
  if (
    !active ||
    document.visibilityState === 'hidden' ||
    (!force && (item.loading || item.refreshing)) ||
    !item.type
  ) {
    return;
  }

  // 静默刷新：保留旧数据 + 顶部进度条，不替换为 skeleton 以避免高度抖动
  item.refreshing = true;
  await loadCard(item);
}

async function loadCard(item: OverviewItem) {
  if (lockedCardMenu(item.cardKey)) return;
  const generation = dataGeneration;
  const type = item.type!;
  const version = (cardVersions.get(type) || 0) + 1;
  cardVersions.set(type, version);
  const current = () =>
    active &&
    generation === dataGeneration &&
    document.visibilityState !== 'hidden' &&
    !lockedCardMenu(item.cardKey) &&
    cardVersions.get(type) === version &&
    overviewItems.value.includes(item);
  try {
    const res = await getDashboardCardDetail(item.type!);
    if (!current()) return;
    if (!res) {
      throw new Error('卡片数据为空');
    }
    Object.assign(item, res);
    item.error = false;
  } catch (error) {
    if (!current()) return;
    console.error(`Failed to fetch card ${item.title}`, error);
    item.error = true;
  } finally {
    if (current()) {
      item.loading = false;
      item.refreshing = false;
      cardLastSettled.set(type, Date.now());
      setupCardRefresh(item);
    }
  }
}

function handleCardClick(item: OverviewItem) {
  refreshCard(item);
}

function handleCardAction(url: string) {
  if (url === ACTION_OPEN_TIME_TRACKER_MODAL) {
    editTime();
  } else if (url === ACTION_OPEN_EXERCISE_MODAL) {
    // 点击「今日运动」标题进入运动页面，而非弹出录入弹窗
    navTo({ url: '/record/exercise' });
  }
}

// 时迹记录可携带运动明细，需要同步刷新运动卡片；阅读卡片由微信读书独立刷新
const TIME_TRACKER_RELATED_CARDS = ['EXERCISE'];

function refreshCardsByTypes(types: string[]) {
  const typeSet = new Set(types);
  overviewItems.value.forEach((item) => {
    if (item.type && typeSet.has(item.type)) {
      refreshCard(item, true);
    }
  });
}

function handleTimeTrackerSuccess() {
  // 1. 时迹区块
  void timeTrackerCardRef.value?.loadData?.(true);
  // 2. 时迹波及的卡片（写入后刷新使旧请求失效）
  refreshCardsByTypes(TIME_TRACKER_RELATED_CARDS);
  // 3. 运动区块（时迹分类可能带运动明细）
  exerciseSummaryCardRef.value?.reload?.(true);
}

function handleExerciseSuccess() {
  overviewItems.value.forEach((item) => {
    if (
      item.titleClickUrl === ACTION_OPEN_EXERCISE_MODAL ||
      item.iconClickUrl === ACTION_OPEN_EXERCISE_MODAL
    ) {
      refreshCard(item, true);
    }
  });
  exerciseSummaryCardRef.value?.reload?.(true);
}

const router = useRouter();
const quickNavStore = useQuickNavStore();

function navTo(nav: { url?: string }) {
  if (nav.url?.startsWith('http')) {
    openWindow(nav.url);
    return;
  }
  if (nav.url) {
    router.push(nav.url);
  }
}
watch(
  () => lockedCardMenu('section.watched'),
  (path) => {
    if (!path) {
      void loadWatchedTasks();
      return;
    }
    watchedRequest.invalidate();
    watchedTasks.value = [];
    editingWatchedTask.value = null;
    previousStages.clear();
  },
);
watch(
  () => lockedCardMenu('section.thoughts'),
  (path) => {
    if (!path) {
      void loadPinnedThoughts();
      return;
    }
    thoughtsRequest.invalidate();
    pinnedThoughts.value = [];
    thinkModalVisible.value = false;
  },
);
watch(
  () => overviewItems.value.map((item) => lockedCardMenu(item.cardKey)),
  (paths, previous) => {
    for (const [index, item] of overviewItems.value.entries()) {
      if (!item.type || paths[index] === previous[index]) continue;
      if (paths[index]) {
        clearCardTimer(item.type);
        item.value = undefined;
        item.totalValue = undefined;
        item.loading = false;
        item.refreshing = false;
      } else {
        void refreshCard(item, true);
      }
    }
  },
);
</script>

<template>
  <div class="dashboard-home p-2 sm:p-4">
    <button
      v-if="overviewError"
      type="button"
      aria-label="概览加载失败，重试"
      :disabled="loading"
      class="mb-2 rounded p-2 text-xs text-primary"
      @click="overviewRequest.load()"
    >
      加载失败，重试
    </button>
    <HomeCardSortGrid
      :items="overviewCards"
      group="overview"
      class="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-5"
    >
      <template #default="{ item }">
        <AnalysisCard
          :compact-icon="item.cardKey === 'overview.exercise'"
          :loading="item.loading"
          :refreshing="item.refreshing"
          :error="item.error"
          :retry-text="
            item.type === 'DUOLINGO' || item.type === 'GITHUB'
              ? '网络异常，请重试'
              : ''
          "
          :icon="menuVisuals.visual(item.cardKey).icon"
          :icon-color="menuVisuals.visual(item.cardKey).iconColor"
          :icon-click-url="item.iconClickUrl"
          :title="item.title"
          :title-click-url="item.titleClickUrl"
          :total-title="item.totalTitle"
          :total-value="item.totalValue"
          :value="item.value"
          :value-color="item.valueColor"
          class="min-w-0 cursor-pointer"
          @click="handleCardClick(item)"
          @retry="refreshCard(item)"
          @action="handleCardAction"
        />
      </template>
    </HomeCardSortGrid>
    <HomeCardSortGrid
      :items="sections"
      group="section"
      :visible="sectionVisible"
      class="mt-2 grid items-stretch gap-2 sm:mt-3 sm:gap-3 md:grid-cols-2 lg:grid-cols-3"
    >
      <template #default="{ dragging, item: section }">
        <button
          v-if="
            sectionMenus[section.cardKey] && lockedCardMenu(section.cardKey)
          "
          type="button"
          class="dashboard-section flex min-h-20 items-center justify-center gap-2 rounded-xl bg-card text-card-foreground"
          @click="locks.triggerUnlock(lockedCardMenu(section.cardKey)!, false)"
        >
          <VbenIcon icon="lucide:lock" />
          解锁{{ section.title }}
        </button>
        <!-- 时迹统计 -->
        <div
          v-if="
            section.cardKey === 'section.time' &&
            !lockedCardMenu(section.cardKey)
          "
          class="dashboard-section flex h-[240px] min-w-0 flex-col rounded-xl border border-border bg-card text-card-foreground transition-all sm:h-[250px] lg:h-[280px]"
        >
          <RefreshableCardHeader
            class="p-2.5 pb-1.5 sm:p-3 sm:pb-1.5"
            :label="`刷新时迹${
              timeTrackerDateCaption ? ` ${timeTrackerDateCaption}` : ''
            }`"
            :caption="timeTrackerDateCaption"
            :error="timeTrackerCardRef?.failed && timeTrackerCardRef?.loaded"
            :loading="timeTrackerCardRef?.loading"
            :refresh="refreshTimeTracker"
          >
            <button
              type="button"
              class="home-card-title select-none text-base font-semibold transition-colors hover:text-primary"
              title="进入时迹"
              @click.stop="navTo({ url: '/time/time-tracker' })"
            >
              <BusinessIcon
                card-key="section.time"
                class="mr-2 inline-block size-4 align-middle"
              />时迹
            </button>
            <button
              type="button"
              class="relative flex min-w-11 items-center justify-center gap-1 rounded-full bg-secondary/60 px-2 py-1 transition-colors before:absolute before:inset-x-0 before:top-1/2 before:h-11 before:-translate-y-1/2 hover:bg-secondary disabled:opacity-50"
              aria-label="记录时迹"
              :aria-busy="openingEditor === 'section.time'"
              :disabled="
                !timeTrackerDate ||
                timeTrackerCardRef?.loading ||
                openingEditor === 'section.time'
              "
              @click.stop="openTimeTracker"
            >
              <span
                v-if="timeTrackerCardRef?.unrecordedText"
                class="font-mono text-xs tabular-nums leading-none text-foreground"
              >
                {{ timeTrackerCardRef.unrecordedText }}
              </span>
              <VbenIcon
                v-if="openingEditor === 'section.time'"
                icon="lucide:loader-circle"
                class="size-4 animate-spin"
              />
              <span v-else class="text-sm leading-none text-muted-foreground"
                >+</span
              >
            </button>
          </RefreshableCardHeader>
          <div class="flex-1 overflow-hidden p-1.5 pt-0 sm:p-2 sm:pt-0">
            <AnalyticsTimeTracker
              :ref="
                (el) => {
                  timeTrackerCardRef = el;
                }
              "
              :sorting="dragging"
              :now-minutes="nowMinutes"
              :today="timeTrackerToday"
              @edit="editTime"
              @update:date="(v) => (timeTrackerDate = v)"
            />
          </div>
        </div>

        <!-- 快捷导航 -->
        <QuickNavSection
          v-if="section.cardKey === 'section.links'"
          class="dashboard-section"
        />

        <!-- 待办：单列布局按内容自适应，双列及以上保持统一卡片高度。 -->
        <div
          v-if="
            section.cardKey === 'section.watched' &&
            !lockedCardMenu(section.cardKey) &&
            (!watchedLoaded || watchedError || watchedTasks.length > 0)
          "
          class="dashboard-section relative flex h-auto min-w-0 flex-col rounded-xl border border-border bg-card text-card-foreground transition-all md:h-[250px] lg:h-[280px]"
        >
          <RefreshableCardHeader
            class="p-2.5 pb-1.5 sm:p-3 sm:pb-1.5"
            label="刷新待办"
            :error="watchedError"
            :refresh="loadWatchedTasks"
            :loading="watchedLoading"
          >
            <div class="flex items-center gap-2">
              <button
                type="button"
                class="home-card-title cursor-pointer select-none text-base font-semibold transition-colors hover:text-primary"
                title="进入待办"
                @click="navTo({ url: '/task/todo' })"
              >
                <BusinessIcon
                  card-key="section.watched"
                  class="mr-2 inline-block size-4 align-middle"
                />待办
              </button>
            </div>
          </RefreshableCardHeader>

          <div
            v-if="watchedLoading && !watchedLoaded"
            class="flex-1 space-y-1 overflow-hidden p-2.5 pt-1.5 sm:p-3 sm:pt-1.5"
          >
            <BusinessCardSkeleton :count="1" :row-height="64" />
          </div>

          <div
            v-else-if="watchedLoaded && watchedTasks.length === 0"
            class="m-2.5 flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-border py-6 text-center sm:m-3"
          >
            <PushpinOutlined
              class="mx-auto mb-2 text-[32px] text-muted-foreground"
              aria-hidden="true"
            />
            <p class="text-sm text-muted-foreground">暂无固定的待办</p>
            <p class="mt-1 text-xs text-muted-foreground">
              在任务看板点击星标关注任务
            </p>
          </div>

          <div
            v-else
            :class="{ 'min-h-16': watchedError && watchedTasks.length === 0 }"
            class="flex-1 space-y-1 overflow-y-auto p-2.5 pt-1.5 sm:p-3 sm:pt-1.5"
          >
            <div
              v-for="(task, index) in watchedTasks"
              :key="task.id"
              class="group relative flex items-center gap-2 rounded-xl p-2 transition-all hover:bg-accent hover:text-accent-foreground"
              :style="{ animationDelay: `${index * 50}ms` }"
            >
              <button
                class="flex-shrink-0 rounded border-2 border-border p-0.5 transition-all hover:border-green-500 hover:bg-green-500/10 focus:outline-none focus:ring-0 focus:ring-offset-0 active:outline-none"
                :class="{
                  'border-green-500 bg-green-500 hover:border-green-600 hover:bg-green-600':
                    task.status === 2,
                }"
                :aria-label="task.status === 2 ? '标记未完成' : '完成待办'"
                :aria-busy="taskBusy.has(task.id)"
                :disabled="taskBusy.has(task.id)"
                @click="handleCompleteTask(task)"
              >
                <svg
                  v-if="task.status === 2"
                  class="size-3 text-white"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    stroke-width="3"
                    d="M5 13l4 4L19 7"
                  />
                </svg>
                <div v-else class="size-3"></div>
              </button>

              <div class="flex min-w-0 flex-wrap items-center gap-2">
                <span
                  :class="
                    [
                      'bg-muted text-muted-foreground',
                      'bg-orange-500/10 text-orange-600',
                      'bg-destructive/10 text-destructive',
                    ][task.priority]
                  "
                  class="rounded px-1.5 py-0.5 text-[10px] font-medium"
                >
                  {{ ['普通', '中', '高'][task.priority] }}
                </span>
                <button
                  :disabled="taskBusy.has(task.id)"
                  :aria-busy="openingEditor === `section.watched:${task.id}`"
                  class="relative cursor-pointer break-all text-left text-xs font-medium leading-snug text-foreground transition-colors hover:text-primary"
                  :class="{
                    'text-muted-foreground line-through': task.status === 2,
                  }"
                  @click.stop="openEditTaskModal(task)"
                >
                  {{ task.title }}
                  <VbenIcon
                    v-if="openingEditor === `section.watched:${task.id}`"
                    icon="lucide:loader-circle"
                    class="absolute -right-5 top-0 size-4 animate-spin"
                  />
                </button>
                <span
                  v-if="task.projectName"
                  class="rounded-md bg-secondary px-1.5 py-0.5 text-[10px] font-medium text-secondary-foreground"
                >
                  {{ task.projectName }}
                </span>
                <span
                  v-if="task.plannedDate"
                  class="inline-flex items-center gap-1 text-[10px] text-muted-foreground"
                >
                  <svg
                    class="size-2.5"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      stroke-width="2"
                      d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                    />
                  </svg>
                  {{ formatTimeRange(task) }}
                </span>
              </div>
            </div>
          </div>
        </div>

        <!-- 固定闪念：单列布局按内容自适应，双列及以上保持统一卡片高度。 -->
        <div
          v-if="
            section.cardKey === 'section.thoughts' &&
            !lockedCardMenu(section.cardKey)
          "
          class="dashboard-section relative flex h-auto min-w-0 flex-col rounded-xl border border-border bg-card text-card-foreground transition-all md:h-[250px] lg:h-[280px]"
        >
          <RefreshableCardHeader
            class="p-2.5 pb-1.5 sm:p-3 sm:pb-1.5"
            label="刷新闪念"
            :error="thoughtsError"
            :refresh="loadPinnedThoughts"
            :loading="thoughtsLoading"
          >
            <button
              type="button"
              class="home-card-title select-none text-base font-semibold transition-colors hover:text-primary"
              title="进入闪念"
              @click.stop="navTo({ url: '/record/think' })"
            >
              <BusinessIcon
                card-key="section.thoughts"
                class="mr-2 inline-block size-4 align-middle"
              />闪念
            </button>
            <button
              type="button"
              class="flex size-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-primary"
              aria-label="记录闪念"
              :aria-busy="openingEditor === 'section.thoughts'"
              @click.stop="openThinkModal(null)"
            >
              <VbenIcon
                v-if="openingEditor === 'section.thoughts'"
                icon="lucide:loader-circle"
                class="size-5 animate-spin"
              />
              <VbenIcon v-else icon="mdi:plus" class="size-5" />
            </button>
          </RefreshableCardHeader>

          <div
            v-if="thoughtsLoading && !thoughtsLoaded"
            class="flex-1 space-y-1 overflow-hidden p-2.5 pt-1.5 sm:p-3 sm:pt-1.5"
          >
            <BusinessCardSkeleton :count="1" :row-height="64" />
          </div>

          <div
            v-else-if="thoughtsLoaded && pinnedThoughts.length === 0"
            class="m-2.5 flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-border py-6 text-center sm:m-3"
          >
            <svg
              class="mx-auto mb-2 size-8 text-muted-foreground"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="1.5"
                d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z"
              />
            </svg>
            <p class="text-sm text-muted-foreground">暂无固定的闪念</p>
            <p class="mt-1 text-xs text-muted-foreground">
              在闪念编辑中开启“固定到首页”
            </p>
          </div>

          <div
            v-else
            :class="{
              'min-h-16': thoughtsError && pinnedThoughts.length === 0,
            }"
            class="flex-1 space-y-1 overflow-y-auto p-2.5 pt-1.5 sm:p-3 sm:pt-1.5"
          >
            <button
              type="button"
              v-for="(thought, index) in pinnedThoughts"
              :key="thought.id"
              :aria-busy="openingEditor === `section.thoughts:${thought.id}`"
              class="group relative flex w-full cursor-pointer items-start gap-2 rounded-xl p-2 text-left transition-all hover:bg-accent hover:text-accent-foreground"
              :style="{ animationDelay: `${index * 50}ms` }"
              @click="openThinkModal(thought.id)"
            >
              <span
                class="line-clamp-3 min-w-0 flex-1 whitespace-pre-wrap break-words text-xs font-medium leading-snug text-foreground"
              >
                {{ thought.content }}
              </span>
              <span
                class="mt-0.5 flex-shrink-0 whitespace-nowrap text-[10px] text-muted-foreground"
              >
                <VbenIcon
                  v-if="openingEditor === `section.thoughts:${thought.id}`"
                  icon="lucide:loader-circle"
                  class="absolute right-2 size-4 animate-spin"
                />
                <span
                  :class="{
                    invisible:
                      openingEditor === `section.thoughts:${thought.id}`,
                  }"
                  >{{ formatThoughtTime(thought.createTime) }}</span
                >
              </span>
            </button>
          </div>
        </div>

        <BusinessCards
          v-if="
            [
              'section.goal',
              'section.anniversary',
              'section.reading',
              'section.membership',
              'section.movie',
            ].includes(section.cardKey)
          "
          :only="section.cardKey.slice(8)"
          @visibility="sectionVisibility[section.cardKey] = $event"
        />

        <FinanceCalendarCard
          v-if="
            section.cardKey === 'section.expense' ||
            section.cardKey === 'section.income' ||
            section.cardKey === 'section.finance'
          "
          :kind="
            section.cardKey === 'section.income'
              ? 'income'
              : section.cardKey === 'section.finance'
                ? 'finance'
                : 'expense'
          "
          @visibility="sectionVisibility[section.cardKey] = $event"
        />
        <SummaryHomeCard
          v-if="
            [
              'section.memo',
              'section.video',
              'section.device',
              'section.wardrobe',
            ].includes(section.cardKey)
          "
          :kind="sectionKind(section.cardKey)"
          @visibility="sectionVisibility[section.cardKey] = $event"
        />

        <WereadRecentCard
          v-if="section.cardKey === 'section.weread'"
          :with-stats="mergeWeread"
          :key="section.cardKey + accountBindingNavigationRevision"
          @visibility="sectionVisibility[section.cardKey] = $event"
        />

        <WereadStatsCard
          v-if="section.cardKey === 'section.weread-stats'"
          :key="section.cardKey + accountBindingNavigationRevision"
          @visibility="sectionVisibility[section.cardKey] = $event"
        />

        <!-- 运动：单列布局按内容自适应，双列及以上保持统一卡片高度。 -->
        <div
          v-if="
            section.cardKey === 'section.exercise' &&
            !lockedCardMenu(section.cardKey)
          "
          v-show="exerciseLoading || !exerciseEmpty"
          class="dashboard-section relative flex h-auto min-w-0 flex-col rounded-xl border border-border bg-card text-card-foreground transition-all md:h-[250px] lg:h-[280px]"
        >
          <RefreshableCardHeader
            class="p-2.5 pb-1.5 sm:p-3 sm:pb-1.5"
            label="刷新运动"
            :loading="exerciseSummaryCardRef?.loading"
            :refresh="() => exerciseSummaryCardRef?.reload?.()"
          >
            <div class="flex items-center gap-2">
              <span class="inline-flex text-foreground">
                <BusinessIcon card-key="section.exercise" class="size-4" />
              </span>
              <button
                type="button"
                class="home-card-title cursor-pointer select-none text-base font-semibold transition-colors hover:text-primary"
                title="进入运动记录"
                @click="navTo({ url: '/record/exercise' })"
              >
                运动
              </button>
            </div>

            <button
              type="button"
              aria-label="新增运动"
              class="flex size-8 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-primary"
              :aria-busy="openingEditor === 'section.exercise'"
              @click.stop="openExercise"
            >
              <VbenIcon
                v-if="openingEditor === 'section.exercise'"
                icon="lucide:loader-circle"
                class="size-5 animate-spin"
              />
              <VbenIcon v-else icon="mdi:plus" class="size-5" />
            </button>
          </RefreshableCardHeader>
          <ExerciseSummaryCard
            :ref="
              (el) => {
                exerciseSummaryCardRef = el;
              }
            "
            @loaded="handleExerciseLoaded"
          />
        </div>

        <!-- GitHub 最近提交：未绑定时不渲染。注意：移动端下不要写死固定高度，使用 min-h-0 让其根据内容自适应高度，避免内容较少时出现大量留白。PC 端可使用 sm:min-h-[xxx] 等固定高度。 -->
        <div
          v-if="
            section.cardKey === 'section.github' &&
            githubBound &&
            !lockedCardMenu(section.cardKey)
          "
          class="dashboard-section flex h-[240px] min-w-0 flex-col rounded-xl border border-border bg-card text-card-foreground transition-all sm:h-[250px] lg:h-[280px]"
        >
          <RefreshableCardHeader
            class="p-2.5 pb-1.5 sm:p-3 sm:pb-1.5"
            label="刷新最近提交"
            :error="
              githubRecentCommitsRef?.failed && githubRecentCommitsRef?.loaded
            "
            :loading="githubRecentCommitsRef?.loading"
            :refresh="() => githubRecentCommitsRef?.load?.()"
          >
            <div class="flex items-center gap-2">
              <a
                v-if="githubUsername"
                :href="`https://github.com/${githubUsername}`"
                target="_blank"
                rel="noopener noreferrer"
                class="inline-flex cursor-pointer text-foreground transition-colors hover:text-primary"
                :title="`访问 ${githubUsername} 的 GitHub 主页`"
              >
                <BusinessIcon card-key="section.github" class="size-4" />
              </a>
              <span v-else class="inline-flex text-foreground">
                <BusinessIcon card-key="section.github" class="size-4" />
              </span>
              <a
                v-if="githubUsername"
                :href="`https://github.com/${githubUsername}`"
                target="_blank"
                rel="noopener noreferrer"
                class="cursor-pointer select-none text-base font-semibold transition-colors hover:text-primary"
                :title="`访问 ${githubUsername} 的 GitHub 主页`"
              >
                最近提交
              </a>
              <span v-else class="select-none text-base font-semibold"
                >最近提交</span
              >
            </div>
          </RefreshableCardHeader>
          <GithubRecentCommits
            :ref="
              (el) => {
                githubRecentCommitsRef = el;
              }
            "
          />
        </div>
      </template>
    </HomeCardSortGrid>
    <TimeTrackerModal
      v-if="TimeTrackerModal && !lockedCardMenu('section.time')"
      ref="timeTrackerModalRef"
      :category-options="timeTrackerCardRef?.categoryOptions"
      @success="handleTimeTrackerSuccess"
    />
    <ExerciseAddModal
      v-if="ExerciseAddModal && !lockedCardMenu('section.exercise')"
      ref="exerciseModalRef"
      @success="handleExerciseSuccess"
    />
    <ThinkModal
      v-if="ThinkModal"
      v-model:visible="thinkModalVisible"
      :thought-id="editingThoughtId"
      @saved="onThoughtSaved"
      @deleted="onThoughtDeleted"
    />
    <TaskEditModal
      v-if="TaskEditModal && editingWatchedTask"
      :task="editingWatchedTask"
      @close="editingWatchedTask = null"
      @saved="savedWatched"
      @deleted="removeWatched"
    />
  </div>
</template>

<style scoped>
/* 首页保留页面和卡片滚动，仅隐藏原生滚动条。 */
.dashboard-home :deep(.overflow-y-auto),
:global(html:has(.dashboard-home)),
:global(body:has(.dashboard-home)) {
  scrollbar-width: none;
}

.dashboard-home :deep(.overflow-y-auto::-webkit-scrollbar),
:global(html:has(.dashboard-home)::-webkit-scrollbar),
:global(body:has(.dashboard-home)::-webkit-scrollbar) {
  display: none;
}

.dashboard-section {
  max-height: 240px;
}

@media (min-width: 640px) {
  .dashboard-section {
    max-height: 250px;
  }
}

@media (min-width: 1024px) {
  .dashboard-section {
    max-height: 280px;
  }
}
</style>
