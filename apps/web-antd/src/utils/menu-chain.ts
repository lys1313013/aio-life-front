import type { Component } from 'vue';
import type { RouteLocationNormalized } from 'vue-router';

export interface MenuChainItem {
  icon?: Component | string;
  iconColor?: string;
  path: string;
  menuId?: string;
  children?: MenuChainItem[];
}
export function findMenuChain(
  menus: MenuChainItem[],
  paths: string[],
  parents: MenuChainItem[] = [],
  menuId?: string,
): MenuChainItem[] {
  for (const menu of menus) {
    const chain = [...parents, menu];
    if (menuId ? menu.menuId === menuId : paths.includes(menu.path))
      return chain;
    const nested = findMenuChain(menu.children ?? [], paths, chain, menuId);
    if (nested.length > 0) return nested;
  }
  return [];
}

export function lockedMenuForRoute(
  route: Pick<RouteLocationNormalized, 'matched' | 'meta' | 'path'>,
  locks: {
    isMenuLocked: (id: string) => boolean;
    isUnlocked: (path: string) => boolean;
  },
): string | undefined {
  const record = route.matched.find(
    ({ meta, path }) =>
      meta.menuId != null &&
      locks.isMenuLocked(meta.menuId) &&
      !locks.isUnlocked(path),
  );
  if (record) return record.path;
  if (
    route.meta.menuId != null &&
    !route.matched.some(({ meta }) => meta.menuId === route.meta.menuId) &&
    locks.isMenuLocked(route.meta.menuId) &&
    !locks.isUnlocked(route.path)
  )
    return route.path;
}
