import type { RouteRecordStringComponent } from '@vben/types';

import { createMemoryHistory, createRouter } from 'vue-router';

import { generateAccessible } from '@vben/access';

import { describe, expect, it } from 'vitest';

import { lockedMenuForRoute } from '#/utils/menu-chain';

import { withProfileEntries } from './profile-entries';

async function navigation(menus: RouteRecordStringComponent[]) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ name: 'Root', path: '/', component: {}, children: [] }],
  });
  const page = async () => ({});
  const { accessibleMenus } = await generateAccessible('backend', {
    router,
    routes: [],
    roles: [],
    layoutMap: { BasicLayout: page },
    pageMap: {
      '../views/_core/profile/index.vue': page,
      '../views/config-management/sysDictType/index.vue': page,
      '../views/config-management/sysDictData/index.vue': page,
      '../views/system/user/index.vue': page,
      '../views/message/index.vue': page,
      '../views/mcp/tools/index.vue': page,
      '../views/mcp/api-keys/index.vue': page,
      '../views/data-query/workbench/index.vue': page,
    },
    fetchMenuListAsync: async () => withProfileEntries(menus),
  });
  return { router, accessibleMenus };
}

describe('系统固定入口', () => {
  it('没有业务菜单也能解析固定路由，侧栏、菜单锁和查询权限保持为空', async () => {
    const { router, accessibleMenus } = await navigation([]);
    expect(accessibleMenus).toEqual([]);
    for (const path of ['/profile', '/mcp/tools', '/mcp/api-keys', '/message']) {
      const route = router.resolve(path);
      expect(route.matched.at(-1)?.components?.default).toBeDefined();
      expect(route.meta.hideInMenu).toBe(true);
      expect(route.meta.menuId).toBeUndefined();
      expect(route.meta.ignoreAccess).not.toBe(true);
      expect(router.getRoutes().filter((r) => r.path === path)).toHaveLength(1);
    }
    expect(router.hasRoute('QueryWorkbench')).toBe(false);
    expect(router.hasRoute('QuerySchema')).toBe(false);
  });

  it('数据查询的父锁仅保护查询页，个人分类仍沿用原目录锁', async () => {
    const { router, accessibleMenus } = await navigation([
      {
        name: 'MCP', path: '/ai', component: 'BasicLayout',
        meta: { title: '自定义查询', menuId: '2300' },
        children: [{
          name: 'QueryWorkbench', path: '/query/workbench', component: 'data-query/workbench/index',
          meta: { title: '查询工作台', menuId: '2302' },
        }],
      },
      {
        name: 'ProfileCategoryManagement', path: '/profile/category-management', component: 'BasicLayout',
        meta: { title: '分类管理', menuId: '2201', hideInMenu: true },
      },
    ]);
    expect(accessibleMenus).toMatchObject([{ name: '自定义查询', children: [{ path: '/query/workbench' }] }]);
    const locked = (path: string) => lockedMenuForRoute(router.resolve(path), {
      isMenuLocked: () => true, isUnlocked: () => false,
    });
    expect(locked('/query/workbench')).toBe('/ai');
    expect(locked('/profile/category-management')).toBe('/profile/category-management');
    for (const path of ['/mcp/tools', '/mcp/api-keys', '/message']) expect(locked(path)).toBeUndefined();
    for (const path of ['/time/category-admin', '/time/my-categories', '/system/wardrobe-categories', '/my-hub/exercise/category-config'])
      expect(router.resolve(path).matched).toHaveLength(0);
  });
});

it('两个字典入口归入系统管理，直达原路径时继承系统管理锁', async () => {
  const dictionaries = [
    {
      name: 'sysDictType',
      path: '/config-management/sysDictType',
      component: 'config-management/sysDictType/index',
      meta: { title: '字典类型', menuId: '1801' },
    },
    {
      name: 'sysDictData',
      path: '/config-management/sysDictData',
      component: 'config-management/sysDictData/index',
      meta: { title: '字典数据', menuId: '1802' },
    },
  ];
  const { router, accessibleMenus } = await navigation([
    {
      name: 'System',
      path: '/system',
      component: 'BasicLayout',
      meta: { title: '系统管理', menuId: '1900' },
      children: dictionaries,
    },
  ]);
  expect(accessibleMenus).toMatchObject([
    { path: '/system', children: dictionaries.map(({ path }) => ({ path })) },
  ]);
  for (const entry of dictionaries) {
    const route = router.resolve(entry.path);
    expect(route.meta.menuId).toBe(entry.meta.menuId);
    expect(lockedMenuForRoute(route, {
      isMenuLocked: (id) => id === '1900',
      isUnlocked: () => false,
    })).toBe('/system');
  }
});
