import type { RouteRecordRaw } from 'vue-router';

const routes: RouteRecordRaw[] = [
  {
    meta: {
      icon: 'tabler:lock-password',
      order: 10,
      title: '密码管理',
    },
    name: 'PasswordManager',
    path: '/password-manager',
    component: () => import('#/views/password-manager/index.vue'),
  },
];

export default routes;
