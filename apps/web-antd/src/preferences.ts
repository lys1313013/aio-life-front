import { defineOverridesPreferences } from '@vben/preferences';

const appIcon = `${import.meta.env.BASE_URL}pwa-source.svg`;

/**
 * @description 项目配置文件
 * 只需要覆盖项目中的一部分配置，不需要的配置不用覆盖，会自动使用默认配置
 * !!! 更改配置后请清空缓存，否则可能不生效
 */
export const overridesPreferences = defineOverridesPreferences({
  // overrides
  app: {
    defaultHomePath: '/',
    name: import.meta.env.VITE_APP_TITLE,
    preferencesButtonPosition: 'header',
  },
  copyright: {
    companyName: 'lys1313013',
    date: '2026',
    enable: true,
    icp: '京ICP备2025157981号',
    icpLink: 'https://beian.miit.gov.cn/',
    companySiteLink: 'https://github.com/lys1313013',
  },
  logo: {
    source: appIcon,
    sourceDark: appIcon,
  },
  theme: {
    mode: 'light',
  },
});
