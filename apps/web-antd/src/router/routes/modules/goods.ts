import type { RouteRecordRaw } from 'vue-router';

const routes: RouteRecordRaw[] = [
  {
    meta: {
      icon: 'lucide:package',
      keepAlive: true,
      order: 5,
      title: '物品中心',
    },
    name: 'Goods',
    path: '/goods',
    children: [
      {
        meta: { icon: 'svg:household', title: '生活用品' },
        name: 'Household',
        path: '/household',
        component: () => import('#/views/household/index.vue'),
      },
      {
        meta: {
          icon: 'svg:device-desktop-phone',
          title: '设备墙',
        },
        name: 'device',
        path: '/my-hub/device',
        component: () => import('#/views/my-hub/device/index.vue'),
      },
    ],
  },
];

export default routes;
