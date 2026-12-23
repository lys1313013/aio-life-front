import { computed, onActivated, onDeactivated, ref, shallowRef, watch } from 'vue';

import { getProfileAchievements, waitForWear } from '#/api/core/achievement';
import { useMenuVisualsStore } from '#/store/menu-visuals';
import { normalize, profileBadges } from '#/views/my-hub/achievement/model';
import {
  albumPath,
  useAchievementAccess,
} from '#/views/my-hub/achievement/useAchievementAccess';

export function useProfileBadges() {
  const { access, albumLock, blocked, identity, locks } = useAchievementAccess();
  const visuals = useMenuVisualsStore();
  const active = ref(true);
  const badges = shallowRef<ReturnType<typeof profileBadges>>();
  const failed = ref(false);
  const denied = ref(false);
  const retry = ref(0);
  const locked = computed(() => denied.value || !!albumLock.value);
  const achievement = computed(() => {
    if (
      !access.accessToken ||
      access.loginExpired ||
      visuals.requiresBinding(albumPath)
    ) return;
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
      badges.value = undefined;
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
        const items = normalize(result.items, (path) => blocked.value.get(path));
        badges.value = profileBadges(items, result.wornCode);
      } catch {
        if (!stale) failed.value = true;
      }
    },
    { immediate: true },
  );

  return { achievement, badges, failed, locked, retry };
}
