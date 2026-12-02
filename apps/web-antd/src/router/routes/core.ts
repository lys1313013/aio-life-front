import type { RouteRecordRaw } from 'vue-router';

import { LOGIN_PATH } from '@vben/constants';

import { $t } from '#/locales';
import { BROWSER_EXTENSION_PATH } from '#/utils/browser-extension-flow';

const BasicLayout = () => import('#/layouts/basic.vue');
const AuthPageLayout = () => import('#/layouts/auth.vue');
/** 全局404页面 */
const fallbackNotFoundRoute: RouteRecordRaw = {
  component: () => import('#/views/_core/fallback/not-found.vue'),
  meta: {
    hideInBreadcrumb: true,
    hideInMenu: true,
    hideInTab: true,
    title: '404',
  },
  name: 'FallbackNotFound',
  path: '/:path(.*)*',
};

/** 基本路由，这些路由是必须存在的 */
const coreRoutes: RouteRecordRaw[] = [
  /**
   * 根路由
   * 使用基础布局，作为所有页面的父级容器，子级就不必配置BasicLayout。
   * 此路由必须存在，首页由动态子路由提供。
   */
  {
    component: BasicLayout,
    meta: {
      hideInBreadcrumb: true,
      title: 'Root',
    },
    name: 'Root',
    path: '/',
    children: [
      {
        meta: {
          hideInMenu: true,
          icon: 'mdi:message-alert-outline',
          keepAlive: true,
          title: '反馈',
        },
        name: 'Feedback',
        path: '/feedback',
        component: () => import('#/views/my-hub/feedback/index.vue'),
      },
    ],
  },
  {
    component: () => import('#/views/intro/index.vue'),
    meta: {
      ignoreAccess: true,
      title: '产品介绍',
    },
    name: 'ProductIntro',
    path: '/intro',
  },
  {
    name: 'BrowserExtensionAuthorize',
    path: BROWSER_EXTENSION_PATH,
    component: () =>
      import('#/views/_core/authentication/browser-extension.vue'),
    meta: { title: '连接浏览器助手' },
  },
  {
    component: AuthPageLayout,
    meta: {
      hideInTab: true,
      title: 'Authentication',
    },
    name: 'Authentication',
    path: '/auth',
    redirect: LOGIN_PATH,
    children: [
      {
        name: 'LegalPolicy',
        path: 'policy',
        component: () => import('#/views/_core/authentication/policy.vue'),
        meta: { title: '隐私政策与服务条款' },
      },
      {
        name: 'Login',
        path: 'login',
        component: () => import('#/views/_core/authentication/login.vue'),
        meta: {
          title: $t('page.auth.login'),
        },
      },
      {
        name: 'CodeLogin',
        path: 'code-login',
        component: () => import('#/views/_core/authentication/code-login.vue'),
        meta: {
          title: $t('page.auth.codeLogin'),
        },
      },
      {
        name: 'AppQrCodeLogin',
        path: 'app-qrcode-login',
        component: () =>
          import('#/views/_core/authentication/app-qrcode-login.vue'),
        meta: { title: 'App 扫码登录' },
      },
      {
        name: 'QrCodeLogin',
        path: 'qrcode-login',
        component: () =>
          import('#/views/_core/authentication/qrcode-login.vue'),
        meta: {
          title: $t('page.auth.qrcodeLogin'),
        },
      },
      {
        name: 'ForgetPassword',
        path: 'forget-password',
        component: () =>
          import('#/views/_core/authentication/forget-password.vue'),
        meta: {
          title: $t('page.auth.forgetPassword'),
        },
      },
      {
        name: 'Register',
        path: 'register',
        component: () => import('#/views/_core/authentication/register.vue'),
        meta: {
          title: $t('page.auth.register'),
        },
      },
    ],
  },
];

export { coreRoutes, fallbackNotFoundRoute };
