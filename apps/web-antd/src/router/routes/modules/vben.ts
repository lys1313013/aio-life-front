import type { RouteRecordRaw } from 'vue-router';

import { $t } from '#/locales';

const routes: RouteRecordRaw[] = [
  {
    name: 'Achievement',
    path: '/profile/achievement',
    component: () => import('#/views/my-hub/achievement/index.vue'),
    meta: { title: '成就图鉴', icon: 'ph:star-duotone', hideInMenu: true },
  },
  {
    name: 'ProfileCategoryManagement',
    path: '/profile/category-management',
    meta: { title: '分类管理', icon: 'mdi:tag-multiple-outline', hideInMenu: true },
    redirect: '/profile?tab=categories',
  },
  {
    name: 'VbenAbout',
    path: '/vben-admin/about',
    component: () => import('#/views/_core/about/index.vue'),
    meta: {
      icon: 'lucide:copyright',
      title: $t('demos.vben.about'),
      order: 9999,
      authority: ['admin'],
    },
  },
  {
    name: 'Profile',
    path: '/profile',
    component: () => import('#/views/_core/profile/index.vue'),
    meta: {
      fullPathKey: false,
      hideInTab: true,
      icon: 'lucide:user',
      hideInMenu: true,
      title: $t('page.auth.profile'),
    },
  },
];

export default routes;
