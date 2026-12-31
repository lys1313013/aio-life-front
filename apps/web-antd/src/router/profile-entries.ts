import type { RouteRecordStringComponent } from '@vben/types';

export const mcpToolsPath = '/mcp/tools';
export const apiKeysPath = '/mcp/api-keys';
export const queryGroupPath = '/ai';
export const personalCategoryPath = '/profile/category-management';
export const adminCategoryPath = '/system';

// 在登录后的动态布局注册，固定入口不分配菜单 ID，也不挂在数据查询目录下。
export function withProfileEntries(menus: RouteRecordStringComponent[]) {
  let profileFound = false;
  function visit(route: RouteRecordStringComponent): RouteRecordStringComponent {
    const item = { ...route };
    if (item.children) item.children = item.children.map(visit);
    if (item.path === '/profile') {
      profileFound = true;
      item.meta = { title: '个人中心', ...item.meta, fullPathKey: false };
    }
    if (item.path === personalCategoryPath && !item.children?.length) {
      item.redirect = '/profile?tab=categories';
    }
    if (item.path === queryGroupPath) {
      item.meta = {
        title: '数据查询',
        ...item.meta,
        hideInBreadcrumb: true,
        hideInMenu: !!item.meta?.hideInMenu || !item.children?.some(child => !child.meta?.hideInMenu),
      };
    }
    return item;
  }
  const routes = menus.map(visit);
  if (!profileFound) {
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
  routes.push(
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
      meta: { title: 'API Key 管理', hideInMenu: true, icon: 'ant-design:key-outlined' },
    },
    {
      name: 'Message',
      path: '/message',
      component: 'message/index',
      meta: { title: '消息中心', hideInMenu: true, fullPathKey: false, icon: 'ant-design:message-outlined' },
    },
  );
  return routes;
}
