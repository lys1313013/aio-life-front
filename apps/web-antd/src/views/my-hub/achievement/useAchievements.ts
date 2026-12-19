import type { Badge } from './model';

import type { AchievementOverviewVO } from '#/api/payload';

import {
  computed,
  onActivated,
  onBeforeUnmount,
  onDeactivated,
  onMounted,
  ref,
  shallowRef,
  watch,
} from 'vue';

import { useAccessStore, useUserStore } from '@vben/stores';

import { message } from 'ant-design-vue';

import {
  getAchievements,
  markAchievementsSeen,
  refreshAchievements,
} from '#/api/core/achievement';
import { useSecondaryLockStore } from '#/store/secondary-lock';
import { findMenuChain } from '#/utils/menu-chain';

import { earned, failedLabel, normalize } from './model';

const MAX_POLLS = 12;
const POLL_DELAY = 3000;

function readFavorites(key: string) {
  try {
    const entries: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
    if (Array.isArray(entries))
      return new Set(
        entries.filter((code): code is string => typeof code === 'string'),
      );
  } catch {
    /* 存储不可用时本次会话仍可收藏 */
  }
  return new Set<string>();
}

export function useAchievements() {
  const user = useUserStore();
  const access = useAccessStore();
  const locks = useSecondaryLockStore();
  const identity = computed(
    () => user.userInfo?.userId || user.userInfo?.id || '',
  );
  const storageKey = computed(
    () => `aio-life:achievement:favorites:${identity.value}`,
  );
  const favorites = ref(new Set<string>());
  const data = shallowRef<AchievementOverviewVO | null>(null);
  const items = computed(() =>
    normalize(data.value?.items, (path) => {
      if (locks.lockedMenuIds.size === 0) return;
      return findMenuChain(access.accessMenus, [path]).find(
        (menu) =>
          menu.menuId &&
          locks.isMenuLocked(menu.menuId) &&
          !locks.isUnlocked(menu.path),
      )?.path;
    }),
  );
  const loading = ref(false);
  const error = ref('');
  const warning = computed(() => {
    const failed = data.value?.failedSources ?? [];
    if (error.value) return error.value;
    if (data.value?.refreshing || failed.length === 0) return '';
    return `${failedLabel(failed)}同步失败`;
  });
  const selected = ref('');
  const detail = computed(() =>
    items.value.find(
      (item) => item.code === selected.value && !item.lockedMenuPath,
    ),
  );
  const notified = new Set<string>();
  let active = false;
  let version = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  function toggleFavorite(item: Badge) {
    if (!identity.value || !earned(item)) return;
    const list = favorites.value;
    if (list.has(item.code)) list.delete(item.code);
    else list.add(item.code);
    try {
      localStorage.setItem(storageKey.value, JSON.stringify([...list]));
    } catch {
      message.warning('浏览器未保存收藏，仅本次有效');
    }
  }

  function notify() {
    const codes = items.value
      .filter((item) => earned(item) && item.unread && !notified.has(item.code))
      .map((item) => item.code);
    if (codes.length === 0 || document.hidden) return;
    message.success(`新解锁 ${codes.length} 枚成就`);
    for (const code of codes) notified.add(code);
    const localVersion = version;
    void markAchievementsSeen({ codes }).catch(() => {
      if (version === localVersion)
        for (const code of codes) notified.delete(code);
    });
  }

  function reset() {
    version++;
    clearTimeout(timer);
    loading.value = false;
    selected.value = '';
    error.value = '';
    data.value = null;
  }

  async function load(snapshot = false, polls = 0) {
    if (
      !active ||
      !identity.value ||
      !access.accessToken ||
      access.loginExpired ||
      loading.value
    )
      return;
    const requestVersion = version;
    clearTimeout(timer);
    loading.value = true;
    error.value = '';
    try {
      if (!locks.loaded) {
        // 加载成功后由锁态监听重取快照，失败后保留重试入口。
        await locks.loadLockedMenus();
        if (requestVersion === version && !locks.loaded)
          error.value = '验证失败';
        return;
      }
      if (!data.value || snapshot || data.value.refreshing) {
        const result = await getAchievements();
        if (requestVersion !== version) return;
        data.value = result;
      }
      if (!snapshot && !data.value.refreshing) {
        const result = await refreshAchievements();
        if (requestVersion !== version) return;
        data.value = result;
      }
      if (data.value.refreshing) {
        if (polls < MAX_POLLS) {
          timer = setTimeout(() => load(true, polls + 1), POLL_DELAY);
        } else {
          error.value = '同步仍在进行，稍后重试';
        }
      } else notify();
    } catch {
      if (requestVersion === version)
        error.value = data.value ? '更新失败' : '加载失败';
    } finally {
      if (requestVersion === version) loading.value = false;
    }
  }

  function show(item: Badge) {
    if (item.lockedMenuPath) locks.triggerUnlock(item.lockedMenuPath, false);
    else selected.value = item.code;
  }

  function onVisibility() {
    if (!loading.value && !data.value?.refreshing) notify();
  }
  function enter() {
    if (active) return;
    active = true;
    document.addEventListener('visibilitychange', onVisibility);
    favorites.value = readFavorites(storageKey.value);
    void load();
  }
  function leave() {
    active = false;
    document.removeEventListener('visibilitychange', onVisibility);
    reset();
  }

  watch(
    [identity, () => access.accessToken, () => access.loginExpired],
    () => {
      reset();
      notified.clear();
      favorites.value = readFavorites(storageKey.value);
      void load();
    },
    { flush: 'sync' },
  );

  // 来源授权过期时立即清掉旧快照，关闭详情并移除分享入口。
  watch(
    () => [locks.loaded, ...locks.lockedMenuIds, ...locks.unlockedPaths],
    () => {
      reset();
      void load();
    },
    { flush: 'sync' },
  );

  onMounted(enter);
  onActivated(enter);
  onDeactivated(leave);
  onBeforeUnmount(leave);

  return {
    data,
    items,
    loading,
    warning,
    selected,
    detail,
    toggleFavorite,
    favorites,
    show,
    load,
  };
}
