import type { Badge } from './model';

import {
  computed,
  onActivated,
  onBeforeUnmount,
  onDeactivated,
  onMounted,
  ref,
  watch,
} from 'vue';

import { message } from 'ant-design-vue';

import {
  getAchievements,
  markAchievementsSeen,
  refreshAchievements,
  waitForWear,
} from '#/api/core/achievement';

import { earned, failedLabel, normalize } from './model';
import { useAchievementAccess } from './useAchievementAccess';
import { useBadgeActions } from './useBadgeActions';

const MAX_POLLS = 12;
const POLL_DELAY = 3000;

export function useAchievements() {
  const { access, albumLock, blocked, identity, locks } =
    useAchievementAccess();
  const {
    data,
    favorites,
    readLocal,
    savingWear,
    toggleFavorite,
    toggleWear,
    wearVersion,
  } = useBadgeActions(identity);
  const items = computed(() =>
    normalize(data.value?.items, (path) => blocked.value.get(path)),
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

  async function readSnapshot(refresh: boolean, requestVersion: number) {
    const before = wearVersion.value;
    const result = await (refresh ? refreshAchievements() : getAchievements());
    if (requestVersion !== version) return;
    if (before !== wearVersion.value && data.value) {
      result.wornCode = data.value.wornCode;
    }
    data.value = result;
    return result;
  }

  async function load(snapshot = false, polls = 0) {
    if (
      !active ||
      !identity.value ||
      !access.accessToken ||
      access.loginExpired ||
      albumLock.value ||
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
      if (!data.value) {
        await waitForWear(identity.value);
        if (requestVersion !== version) return;
      }
      let current = data.value;
      if (!current || snapshot || current.refreshing) {
        current = (await readSnapshot(false, requestVersion)) ?? null;
        if (!current || requestVersion !== version) return;
      }
      if (!snapshot && !current.refreshing) {
        current = (await readSnapshot(true, requestVersion)) ?? null;
        if (!current || requestVersion !== version) return;
      }
      if (current.refreshing) {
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

  function unlockAlbum() {
    if (albumLock.value) locks.triggerUnlock(albumLock.value, false);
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
    readLocal();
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
      readLocal();
      void load();
    },
    { flush: 'sync' },
  );

  // 来源授权过期时立即清掉旧快照，关闭详情并移除分享入口。
  watch(
    [() => locks.loaded, blocked, () => [...locks.unlockedPaths]],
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
    albumLock,
    unlockAlbum,
    data,
    items,
    loading,
    warning,
    selected,
    detail,
    toggleFavorite,
    toggleWear,
    savingWear,
    favorites,
    show,
    load,
  };
}
