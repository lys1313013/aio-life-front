import { createApp, watchEffect } from 'vue';

import { registerAccessDirective } from '@vben/access';
import { registerLoadingDirective } from '@vben/common-ui/es/loading';
import { preferences } from '@vben/preferences';
import { initStores } from '@vben/stores';
import { stopProgress } from '@vben/utils';

import { useTitle } from '@vueuse/core';

import { $t, setupI18n } from '#/locales';

import { initComponentAdapter } from './adapter/component';
import { initSetupVbenForm } from './adapter/form';
import App from './app.vue';
import { initialNavigationFailed, router } from './router';
import { installBindingNavigation } from './router/binding-navigation';

async function bootstrap(namespace: string) {
  // 表单初始化会读取已注册的组件和 v-model 绑定规则。
  initComponentAdapter();
  initSetupVbenForm();

  const app = createApp(App);

  // 注册v-loading指令
  registerLoadingDirective(app, {
    loading: 'loading', // 在这里可以自定义指令名称，也可以明确提供false表示不注册这个指令
    spinning: 'spinning',
  });

  // 路由守卫和首个视图都依赖已恢复的登录状态和语言包。
  await Promise.all([setupI18n(app), initStores(app, { namespace })]);
  registerAccessDirective(app);

  // 配置路由及路由守卫
  installBindingNavigation(router);
  app.use(router);

  // 动态更新标题
  watchEffect(() => {
    if (preferences.app.dynamicTitle) {
      const routeTitle = router.currentRoute.value.meta?.title;
      const pageTitle =
        (routeTitle ? `${$t(routeTitle)} - ` : '') + preferences.app.name;
      useTitle(pageTitle);
    }
  });

  app.mount('#app');
  try {
    await router.isReady();
  } catch {
    // 首次守卫抛错不会执行 afterEach。接口错误已由请求拦截器提示。
    initialNavigationFailed.value = true;
    if (preferences.transition.progress) await stopProgress();
  }
}

export { bootstrap };
