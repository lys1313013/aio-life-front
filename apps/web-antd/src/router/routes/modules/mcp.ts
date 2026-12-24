import type { RouteRecordRaw } from 'vue-router';

import {
  apiKeysPath,
  mcpToolsPath,
  queryGroupPath,
} from '../../profile-entries';

const routes: RouteRecordRaw[] = [
  {
    meta: {
      icon: 'carbon:tools',
      keepAlive: true,
      order: 5,
      title: '数据查询',
      hideInBreadcrumb: true,
    },
    name: 'MCP',
    path: queryGroupPath,
    children: [
      {
        meta: {
          icon: 'mdi:database-search-outline',
          title: '查询工作台',
          fullPathKey: false,
          keepAlive: false,
        },
        name: 'QueryWorkbench',
        path: '/query/workbench',
        component: () => import('#/views/data-query/workbench/index.vue'),
      },
      {
        meta: {
          icon: 'lucide:library',
          title: '数据模型',
          fullPathKey: false,
          keepAlive: false,
        },
        name: 'QueryModels',
        path: '/query/models',
        component: () => import('#/views/data-query/models/index.vue'),
      },
      {
        meta: {
          authority: ['admin'],
          icon: 'lucide:network',
          keepAlive: false,
          title: '数据库关系图谱',
        },
        name: 'QuerySchema',
        path: '/query/schema',
        component: () => import('#/views/data-query/schema/index.vue'),
      },
      {
        meta: {
          authority: ['admin'],
          icon: 'lucide:table-properties',
          keepAlive: false,
          title: '统计视图',
        },
        name: 'StatisticViews',
        path: '/query/views',
        component: () => import('#/views/data-query/views/index.vue'),
      },
      {
        meta: {
          icon: 'carbon:cube',
          title: 'AI 接入',
          hideInMenu: true,
        },
        name: 'mcpTools',
        path: mcpToolsPath,
        component: () => import('#/views/mcp/tools/index.vue'),
      },
      {
        meta: {
          icon: 'ant-design:key-outlined',
          title: 'API Key 管理',
          hideInMenu: true,
        },
        name: 'mcpApiKeys',
        path: apiKeysPath,
        component: () => import('#/views/mcp/api-keys/index.vue'),
      },
    ],
  },
];

export default routes;
