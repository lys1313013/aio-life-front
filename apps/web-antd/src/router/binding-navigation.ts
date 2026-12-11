import type { Router } from 'vue-router';

import { watch } from 'vue';

import { useAccessStore, useTabbarStore, useUserStore } from '@vben/stores';

import { useMenuVisualsStore } from '#/store/menu-visuals';
import { useQuickNavStore } from '#/store/quick-nav';
import {
  accountBindingLocation,
  accountBindingNavigationRevision,
  accountBindingWriteRevision,
} from '#/utils/binding-navigation';

import { refreshNavigation } from './navigation';
import { accessRoutes } from './routes';

export function installBindingNavigation(router: Router) {
  async function refresh(bindingWritten: boolean) {
    const { accessToken, isAccessChecked } = useAccessStore();
    if (!accessToken || !isAccessChecked) return;
    const visuals = useMenuVisualsStore();
    const previous = JSON.stringify(
      visuals.snapshot.bindingRequiredPaths ?? [],
    );
    const result = await refreshNavigation({
      roles: useUserStore().userInfo?.roles ?? [],
      router,
      routes: accessRoutes,
    });
    const current = () => useAccessStore().accessToken === accessToken;
    if (!result || !current()) return;

    if (
      bindingWritten ||
      previous !== JSON.stringify(visuals.snapshot.bindingRequiredPaths ?? [])
    ) {
      useQuickNavStore().refreshAfterBinding(visuals.requiresBinding);
      accountBindingNavigationRevision.value++;
    }
    if (visuals.requiresBinding(router.currentRoute.value.path)) {
      await router.replace(accountBindingLocation);
    }
    if (!current()) return;
    const tabs = useTabbarStore();
    for (const tab of tabs.tabs.filter((tab) =>
      visuals.requiresBinding(tab.path),
    )) {
      if (!current()) return;
      await tabs.closeTab(tab, router);
    }
  }

  function refreshSafely(bindingWritten: boolean) {
    // 导航刷新失败时，已有快照可以继续使用，回前台时重新读取。
    void refresh(bindingWritten).catch(() => {});
  }

  watch(accountBindingWriteRevision, () => refreshSafely(true));
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') refreshSafely(false);
  });
}
