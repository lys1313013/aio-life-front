import type { RouteRecordRaw } from 'vue-router';

import { createMemoryHistory, createRouter } from 'vue-router';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createRouterGuard } from './guard';
import { coreRoutes, fallbackNotFoundRoute } from './routes/core';

const state = vi.hoisted(() => ({
  access: {
    accessToken: '',
    isAccessChecked: false,
    setAccessMenus: vi.fn(),
    setAccessRoutes: vi.fn(),
    setIsAccessChecked(value: boolean) {
      this.isAccessChecked = value;
    },
  },
  user: { userInfo: { roles: [], homePath: '/' } },
  generateAccess: vi.fn(),
  lockedIds: new Set<string>(),
  bindingPaths: new Set<string>(),
  triggerUnlock: vi.fn(),
}));

vi.mock('@vben/constants', () => ({ LOGIN_PATH: '/auth/login' }));
vi.mock('@vben/preferences', () => ({
  preferences: {
    app: { defaultHomePath: '/' },
    transition: { progress: false },
  },
}));
vi.mock('@vben/stores', () => ({
  getTabKey: (route: { path: string }) => route.path,
  useAccessStore: () => state.access,
  useUserStore: () => state.user,
  useTabbarStore: () => ({ tabLastActiveTime: new Map() }),
}));
vi.mock('@vben/utils', () => ({
  startProgress: vi.fn(),
  stopProgress: vi.fn(),
}));
vi.mock('#/api/core/menu', () => ({
  getMenuPreferencesApi: async () => ({ hiddenMenuIds: [] }),
}));
vi.mock('#/locales', () => ({ $t: (key: string) => key }));
vi.mock('#/router/routes', () => ({
  accessRoutes: [],
  coreRouteNames: ['Root', 'Login'],
}));
vi.mock('#/store', () => ({ useAuthStore: () => ({}) }));
vi.mock('#/store/menu-visuals', () => ({
  useMenuVisualsStore: () => ({
    requiresBinding: (path: string) => state.bindingPaths.has(path),
  }),
}));
vi.mock('#/store/secondary-lock', () => ({
  useSecondaryLockStore: () => ({
    loadLockedMenus: async () => {},
    isMenuLocked: (id: string) => state.lockedIds.has(id),
    isUnlocked: () => false,
    triggerUnlock: state.triggerUnlock,
  }),
}));
vi.mock('#/utils/menu-visibility', () => ({
  filterVisibleMenus: (menus: unknown[]) => menus,
}));
vi.mock('./navigation', () => ({ refreshNavigation: state.generateAccess }));

function stubPage(route: RouteRecordRaw): RouteRecordRaw {
  const result = { ...route };
  if ('component' in result) result.component = {};
  if (result.children) {
    result.children = result.children.map((child) => stubPage(child));
  }
  return result;
}

function makeRouter() {
  // 使用实际路由路径和重定向，只替换页面组件以隔离页面 API 请求。
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [...coreRoutes, fallbackNotFoundRoute].map((route) =>
      stubPage(route),
    ),
  });
  state.generateAccess.mockImplementation(async () => {
    router.addRoute('Root', {
      name: 'Analytics',
      path: '/',
      component: {},
      meta: { title: '主页' },
    });
    router.addRoute('Root', {
      name: 'Locked',
      path: '/locked',
      component: {},
      meta: { menuId: '9007199254740993', title: '锁定页' },
    });
    router.addRoute('Root', {
      name: 'Profile',
      path: '/profile',
      component: {},
    });
    state.access.setIsAccessChecked(true);
    return { accessibleMenus: [], accessibleRoutes: [] };
  });
  createRouterGuard(router);
  return router;
}

describe('根路径首页', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.access.accessToken = '';
    state.access.isAccessChecked = false;
    state.user.userInfo.homePath = '/';
    state.lockedIds.clear();
    state.bindingPaths.clear();
  });

  it('未登录访问根路径仍跳转登录，不放行基础布局', async () => {
    const router = makeRouter();
    await router.push('/');
    expect(router.currentRoute.value.fullPath).toBe('/auth/login');
    expect(state.generateAccess).not.toHaveBeenCalled();
  });

  it('已登录直接访问根路径会加载动态首页并保留基础布局', async () => {
    state.access.accessToken = 'test-token';
    const router = makeRouter();
    await router.push('/');
    expect(state.generateAccess).toHaveBeenCalledOnce();
    expect(router.currentRoute.value.path).toBe('/');
    expect(
      router.currentRoute.value.matched.map((route) => route.name),
    ).toEqual(['Root', 'Analytics']);
  });

  it('登录回跳使用后端返回的当前 homePath', async () => {
    state.access.accessToken = 'test-token';
    state.user.userInfo.homePath = '/';
    const router = makeRouter();
    await router.push('/auth/login');
    expect(router.currentRoute.value.path).toBe('/');
    expect(router.currentRoute.value.name).toBe('Analytics');
  });
  it('保留大整数菜单 ID 并拦截已锁页面', async () => {
    state.access.accessToken = 'test-token';
    state.lockedIds.add('9007199254740993');
    const router = makeRouter();
    await router.push('/');
    await router.push('/locked?view=goals');
    expect(state.triggerUnlock).toHaveBeenCalledWith(
      '/locked',
      true,
      '/locked?view=goals',
    );
    expect(router.currentRoute.value.path).toBe('/');
  });

  it('只有因缺少账号绑定而过滤的直达路径跳转到账号绑定', async () => {
    state.access.accessToken = 'test-token';
    state.bindingPaths.add('/coding/github');
    const router = makeRouter();
    await router.push('/coding/github');
    expect(router.currentRoute.value.fullPath).toBe('/profile?tab=bind');
    await router.push('/private-menu');
    expect(router.currentRoute.value.name).toBe('FallbackNotFound');
  });

  it('首次直达大整数 ID 的锁页面时先回首页', async () => {
    state.access.accessToken = 'test-token';
    state.lockedIds.add('9007199254740993');
    const router = makeRouter();
    await router.push('/locked?view=goals');
    expect(state.triggerUnlock).toHaveBeenCalledWith(
      '/locked',
      true,
      '/locked?view=goals',
    );
    expect(router.currentRoute.value.path).toBe('/');
  });
});
