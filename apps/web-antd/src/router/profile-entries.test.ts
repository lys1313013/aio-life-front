import type { RouteRecordStringComponent } from '@vben/types';

import { createMemoryHistory, createRouter } from 'vue-router';

import { generateAccessible } from '@vben/access';

import { describe, expect, it } from 'vitest';

import { lockedMenuForRoute } from '#/utils/menu-chain';

import { withProfileEntries } from './profile-entries';

const tools = {
  name: 'mcpTools',
  path: '/mcp/tools',
  component: 'mcp/tools/index',
  meta: { title: '连接器（MCP）', menuId: '9007199254740993' },
};
const keys = {
  name: 'mcpApiKeys',
  path: '/mcp/api-keys',
  component: 'mcp/api-keys/index',
  meta: { title: 'API Key 管理', menuId: '2304' },
};
function group(children: RouteRecordStringComponent[]) {
  return {
    name: 'MCP',
    path: '/ai',
    component: 'BasicLayout',
    meta: { title: 'AI 接入', menuId: '2300' },
    redirect: tools.path,
    children,
  };
}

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
      '../views/system/user/index.vue': page,
      '../views/system/user-dict/index.vue': page,
      '../views/system/wardrobe-categories/index.vue': page,
      '../views/time/time-tracker/admin/index.vue': page,
      '../views/mcp/tools/index.vue': page,
      '../views/mcp/api-keys/index.vue': page,
      '../views/data-query/workbench/index.vue': page,
    },
    fetchMenuListAsync: async () => withProfileEntries(menus),
  });
  return { router, accessibleMenus };
}

describe('个人中心的 AI 接入和 API Key 管理', () => {
  it.each([
    { label: '没有业务菜单', menus: [] },
    { label: '只有连接器', menus: [group([tools])] },
    { label: '只有 API Key 管理', menus: [group([keys])] },
    { label: '已有两项', menus: [group([tools, keys])] },
  ])('$label 时两个页面都可访问，侧栏没有空分组', async ({ menus }) => {
    const { router, accessibleMenus } = await navigation(menus);
    expect(accessibleMenus).toEqual([]);
    for (const path of ['/profile', tools.path, keys.path]) {
      const route = router.resolve(path);
      expect(route.matched.at(-1)?.components?.default).toBeDefined();
      expect(route.meta.hideInMenu).toBe(true);
      expect(route.meta.ignoreAccess).not.toBe(true);
      expect(router.getRoutes().filter((r) => r.path === path)).toHaveLength(1);
    }
    expect(router.hasRoute('QueryWorkbench')).toBe(false);
    expect(router.hasRoute('QuerySchema')).toBe(false);
  });

  it('保留授权的查询项和原菜单锁，分组不再跳转到连接器', async () => {
    const query = {
      name: 'QueryWorkbench',
      path: '/query/workbench',
      component: 'data-query/workbench/index',
      meta: { title: '查询工作台', menuId: '2302' },
    };
    const original = group([tools, keys, query]);
    const { router, accessibleMenus } = await navigation([original]);
    expect(accessibleMenus).toMatchObject([
      { name: '数据查询', children: [{ path: query.path }] },
    ]);
    expect(router.resolve('/ai').matched.at(-1)?.redirect).toBe(query.path);
    expect(router.hasRoute('QuerySchema')).toBe(false);
    for (const entry of [tools, keys]) {
      const route = router.resolve(entry.path);
      expect(route.meta.menuId).toBe(entry.meta.menuId);
      const locks = {
        isMenuLocked: (id: string) => [entry.meta.menuId, '2300'].includes(id),
        isUnlocked: () => false,
      };
      expect(lockedMenuForRoute(route, locks)).toBe('/ai');
      expect(
        lockedMenuForRoute(route, {
          ...locks,
          isUnlocked: (path) => path === '/ai',
        }),
      ).toBe(entry.path);
    }
    expect(original.meta.title).toBe('AI 接入');
    expect(original.children[0]?.meta).not.toHaveProperty('hideInMenu');
  });
});

it('管理员分类从侧栏移除，保留授权路由及父级和单项菜单锁', async () => {
  const categories = [
    {
      name: 'UserDictAdmin',
      path: '/system/user-dict',
      component: 'system/user-dict/index',
      meta: { title: '用户字典管理', menuId: '1903' },
    },
    {
      name: 'TimeTrackerCategoryAdmin',
      path: '/time/category-admin',
      component: 'time/time-tracker/admin/index',
      meta: { title: '时迹分类', menuId: '1304' },
    },
    {
      name: 'WardrobeCategoryAdmin',
      path: '/system/wardrobe-categories',
      component: 'system/wardrobe-categories/index',
      meta: { title: '衣橱分类', menuId: '1913' },
    },
  ];
  const { router, accessibleMenus } = await navigation([
    {
      name: 'System',
      path: '/system',
      component: 'BasicLayout',
      meta: { title: '系统管理', menuId: '1900' },
      children: [
        {
          name: 'UserCenter',
          path: '/system/user',
          component: 'system/user/index',
          meta: { title: '用户中心', menuId: '1901' },
        },
        ...categories,
      ],
    },
  ]);
  expect(accessibleMenus).toMatchObject([
    { path: '/system', children: [{ path: '/system/user' }] },
  ]);
  for (const entry of categories) {
    const route = router.resolve(entry.path);
    expect(route.meta.menuId).toBe(entry.meta.menuId);
    expect(route.meta.hideInMenu).toBe(true);
    for (const [id, path] of [
      ['1900', '/system'],
      [entry.meta.menuId, entry.path],
    ]) {
      expect(
        lockedMenuForRoute(route, {
          isMenuLocked: (menuId) => id === menuId,
          isUnlocked: () => false,
        }),
      ).toBe(path);
    }
  }
  const denied = await navigation([]);
  for (const entry of categories)
    expect(denied.router.hasRoute(entry.name)).toBe(false);
});
