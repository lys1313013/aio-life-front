import type { RouteRecordRaw } from 'vue-router';

const routes: RouteRecordRaw[] = [
  {
    meta: {
      icon: 'mdi:finance',
      keepAlive: true,
      order: 4,
      title: '财务中心',
    },
    name: 'FinanceManagement',
    path: '/finance-management',
    children: [
      {
        meta: { icon: 'lucide:credit-card', title: '银行卡', keepAlive: false },
        name: 'bankCards',
        path: '/finance-management/bank-cards',
        component: () => import('#/views/bank-card/index.vue'),
      },
      {
        meta: {
          icon: 'tabler:chart-donut-filled',
          title: '概览',
        },
        name: 'financeDashboard',
        path: '/finance-management/dashboard',
        component: () => import('#/views/my-hub/finance-dashboard/index.vue'),
      },
      {
        meta: {
          icon: 'svg:finance-sack-plus',
          title: '收入',
        },
        name: 'incomeManagement',
        path: '/finance-management/income',
        component: () => import('#/views/my-hub/income/index.vue'),
      },
      {
        meta: {
          icon: 'svg:finance-sack-minus',
          title: '支出',
        },
        name: 'expenseManagement',
        path: '/finance-management/expense',
        component: () => import('#/views/my-hub/expense/index.vue'),
      },
      {
        meta: {
          icon: 'svg:finance-bill-in',
          title: '账单导入',
        },
        name: 'alipayImport',
        path: '/finance-management/import',
        component: () => import('#/views/my-hub/expense/import.vue'),
      },
    ],
  },
];

export default routes;
