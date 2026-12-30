import type { RouteRecordStringComponent } from '@vben/types';

export const mcpToolsPath = '/mcp/tools';
export const apiKeysPath = '/mcp/api-keys';
export const queryGroupPath = '/ai';
export const adminCategoryPaths = {
  time: '/time/category-admin',
  general: '/system',
  wardrobe: '/system/wardrobe-categories',
};

// 个人入口在登录后注册。优先使用服务端路由，保留菜单 ID 和上级菜单锁。
export function withProfileEntries(menus: RouteRecordStringComponent[]) {
  const found = new Set<string>();
  let group: RouteRecordStringComponent | undefined;
  function visit(
    route: RouteRecordStringComponent,
  ): RouteRecordStringComponent {
    const item = { ...route };
    found.add(item.path);
    if (item.path === queryGroupPath) group = item;
    if (item.children) item.children = item.children.map(visit);
    if (item.path === '/profile') {
      item.meta = { title: '个人中心', ...item.meta, fullPathKey: false };
    }
    if ([adminCategoryPaths.time, adminCategoryPaths.wardrobe].includes(item.path)) {
      item.meta = { title: '分类管理（管理员）', ...item.meta, hideInMenu: true };
    }
    if (item.path === mcpToolsPath || item.path === apiKeysPath) {
      item.meta = {
        ...item.meta,
        title: item.path === mcpToolsPath ? 'AI 接入' : 'API Key 管理',
        hideInMenu: true,
      };
    }
    return item;
  }
  const routes = menus.map(visit);
  if (!found.has('/profile')) {
    routes.push({
      name: 'Profile',
      path: '/profile',
      component: '_core/profile/index',
      meta: {
        title: '个人中心',
        hideInMenu: true,
        hideInTab: true,
        fullPathKey: false,
      },
    });
  }
  const personal: RouteRecordStringComponent[] = [
    {
      name: 'mcpTools',
      path: mcpToolsPath,
      component: 'mcp/tools/index',
      meta: { title: 'AI 接入', hideInMenu: true, icon: 'carbon:cube' },
    },
    {
      name: 'mcpApiKeys',
      path: apiKeysPath,
      component: 'mcp/api-keys/index',
      meta: {
        title: 'API Key 管理',
        hideInMenu: true,
        icon: 'ant-design:key-outlined',
      },
    },
  ];
  const missing = personal.filter((route) => !found.has(route.path));
  if (group) {
    group.children = [...(group.children ?? []), ...missing];
    // 只有连接器和密钥时收起整个分组；其余查询页仍按原授权显示。
    const first = group.children.find((route) => !route.meta?.hideInMenu);
    group.meta = {
      ...group.meta,
      hideInBreadcrumb: true,
      hideInMenu: !first || group.meta?.hideInMenu,
      title:
        group.meta?.title && group.meta.title !== 'AI 接入'
          ? group.meta.title
          : '数据查询',
    };
    if (
      first &&
      (!group.redirect ||
        group.redirect === mcpToolsPath ||
        group.redirect === apiKeysPath)
    ) {
      group.redirect = first.path;
    }
  } else {
    routes.push(...missing);
  }
  return routes;
}
