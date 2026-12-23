import type { RouteRecordRaw } from 'vue-router';

import { computed } from 'vue';

import { useAccessStore, useUserStore } from '@vben/stores';

import { useSecondaryLockStore } from '#/store/secondary-lock';

export const albumPath = '/profile/achievement';

export function useAchievementAccess() {
  const user = useUserStore();
  const access = useAccessStore();
  const locks = useSecondaryLockStore();
  const identity = computed(
    () => user.userInfo?.userId || user.userInfo?.id || '',
  );

  // 使用完整授权路由，隐藏入口和被用户收起的来源也要继承父级菜单锁。
  const blocked = computed(() => {
    const paths = new Map<string, string>();
    function visit(routes: RouteRecordRaw[], parent?: string) {
      for (const { path, meta, children } of routes) {
        let locked = parent;
        if (
          !locked &&
          meta?.menuId &&
          locks.isMenuLocked(meta.menuId) &&
          !locks.isUnlocked(path)
        ) {
          locked = path;
        }
        if (locked) paths.set(path, locked);
        if (children) visit(children, locked);
      }
    }
    visit(access.accessRoutes);
    return paths;
  });
  const albumLock = computed(() => blocked.value.get(albumPath));
  return { access, albumLock, blocked, identity, locks };
}
