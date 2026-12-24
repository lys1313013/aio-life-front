import { computed, onActivated, onDeactivated, ref, watch } from 'vue';

import { getProfileAchievements, waitForWear } from '#/api/core/achievement';
import { useMenuVisualsStore } from '#/store/menu-visuals';
import {
  earned,
  normalize,
  profileBadges,
} from '#/views/my-hub/achievement/model';
import {
  albumPath,
  useAchievementAccess,
} from '#/views/my-hub/achievement/useAchievementAccess';
import { useBadgeActions } from '#/views/my-hub/achievement/useBadgeActions';

export function useProfileBadges() {
  const { access, albumLock, blocked, identity, locks } =
    useAchievementAccess();
  const visuals = useMenuVisualsStore();
  const active = ref(true);
  const { data, favorites, readLocal, savingWear, toggleFavorite, toggleWear } =
    useBadgeActions(identity);
  const selected = ref('');
  const items = computed(() =>
    normalize(data.value?.items, (path) => blocked.value.get(path)),
  );
  const badges = computed(() =>
    data.value ? profileBadges(items.value, data.value.wornCode) : undefined,
  );
  const detail = computed(() =>
    items.value.find((item) => item.code === selected.value && earned(item)),
  );

  function openWorn() {
    const worn = badges.value?.worn;
    if (!worn) return;
    readLocal();
    selected.value = worn.code;
  }
  const failed = ref(false);
  const denied = ref(false);
  const retry = ref(0);
  const locked = computed(() => denied.value || !!albumLock.value);
  const achievement = computed(() => {
    if (
      !access.accessToken ||
      access.loginExpired ||
      visuals.requiresBinding(albumPath)
    )
      return;
    const menu = access.accessRoutes.find((entry) => entry.path === albumPath);
    if (menu) return { path: albumPath, title: menu.meta?.title || '成就图鉴' };
  });

  onActivated(() => {
    active.value = true;
  });
  onDeactivated(() => {
    active.value = false;
  });

  watch(
    [active, achievement, identity, blocked, () => locks.loaded, retry],
    async (_, __, onCleanup) => {
      selected.value = '';
      data.value = null;
      denied.value = false;
      failed.value = false;
      if (!active.value || !achievement.value || !identity.value) return;
      let stale = false;
      onCleanup(() => {
        stale = true;
      });
      try {
        if (!locks.loaded) {
          await locks.loadLockedMenus();
          if (!stale && !locks.loaded) failed.value = true;
          return;
        }
        if (locked.value) return;
        await waitForWear(identity.value);
        if (stale) return;
        const result = await getProfileAchievements();
        if (stale) return;
        if (!result) {
          denied.value = true;
          return;
        }
        data.value = result;
      } catch {
        if (!stale) failed.value = true;
      }
    },
    { immediate: true },
  );

  return {
    achievement,
    badges,
    failed,
    locked,
    retry,
    selected,
    detail,
    openWorn,
    favorites,
    savingWear,
    toggleFavorite,
    toggleWear,
  };
}
