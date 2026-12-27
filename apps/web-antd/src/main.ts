import { initPreferences, updatePreferences } from '@vben/preferences';
import '@vben/styles';
import '@vben/styles/antd';
import { unmountGlobalLoading } from '@vben/utils';

import { overridesPreferences } from './preferences';

import './assets/image-loading.css';

/**
 * 应用初始化完成之后再进行页面加载渲染
 */
async function initApplication() {
  // name用于指定项目唯一标识
  // 用于区分不同项目的偏好设置以及存储数据的key前缀以及其他一些需要隔离的数据
  const env = import.meta.env.PROD ? 'prod' : 'dev';
  const appVersion = import.meta.env.VITE_APP_VERSION;
  const namespace = `${import.meta.env.VITE_APP_NAMESPACE}-${appVersion}-${env}`;

  // app偏好设置初始化
  await initPreferences({
    namespace,
    overrides: overridesPreferences,
  });
  // 保留用户的显示偏好，品牌图始终跟随应用资源。
  updatePreferences({ logo: overridesPreferences.logo });

  // 启动应用并挂载
  // vue应用主要逻辑及视图
  const { bootstrap } = await import('./bootstrap');
  try {
    await bootstrap(namespace);
  } finally {
    // 首次路由解析完成后再移除遮罩，导航失败也不能遮挡错误提示。
    unmountGlobalLoading();
  }
}

initApplication();
