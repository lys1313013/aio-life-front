/**
 * 该文件可自行根据业务逻辑进行调整
 */
import type { RequestClientOptions } from '@vben/request';

import { useAppConfig } from '@vben/hooks';
import { preferences } from '@vben/preferences';
import {
  authenticateResponseInterceptor,
  defaultResponseInterceptor,
  errorMessageResponseInterceptor,
  getAdapter,
  RequestClient,
  withGetRetry,
} from '@vben/request';
import { useAccessStore } from '@vben/stores';

import { message } from 'ant-design-vue';

import { useAuthStore } from '#/store';
import { useSecondaryLockStore } from '#/store/secondary-lock';
import {
  accountBindingWriteRevision,
  isAccountBindingWrite,
} from '#/utils/binding-navigation';

import { refreshTokenApi } from './core/auth';
import { rememberErrorStatus } from './request-error';

const { apiURL } = useAppConfig(import.meta.env, import.meta.env.PROD);

function createRequestClient(
  baseURL: string,
  options?: RequestClientOptions,
  queryProtocol = false,
) {
  const client = new RequestClient({
    ...options,
    baseURL,
  });

  // 保持 GET 的有限重试策略；在传输层完成，避免重复执行响应拦截器。
  client.instance.defaults.adapter = withGetRetry(
    getAdapter(client.instance.defaults.adapter),
  );

  /**
   * 重新认证逻辑
   */
  async function doReAuthenticate() {
    console.warn('Access token or refresh token is invalid or expired. ');
    const accessStore = useAccessStore();
    const authStore = useAuthStore();
    accessStore.setAccessToken(null);
    if (
      preferences.app.loginExpiredMode === 'modal' &&
      accessStore.isAccessChecked
    ) {
      accessStore.setLoginExpired(true);
    } else {
      await authStore.logout();
    }
  }

  /**
   * 刷新token逻辑
   */
  async function doRefreshToken() {
    const accessStore = useAccessStore();
    const resp = await refreshTokenApi();
    const newToken = resp.data;
    accessStore.setAccessToken(newToken);
    return newToken;
  }

  function formatToken(token: null | string) {
    return token ? `Bearer ${token}` : null;
  }

  // 请求头处理
  client.addRequestInterceptor({
    fulfilled: async (config) => {
      const accessStore = useAccessStore();

      config.headers.Authorization = formatToken(accessStore.accessToken);
      config.headers['Accept-Language'] = preferences.app.locale;
      // 仅用于日志关联页面名称，不携带查询参数，也不参与鉴权。
      config.headers['X-Page-Path'] = window.location.pathname;
      return config;
    },
  });

  if (!queryProtocol) {
    client.addResponseInterceptor({
      fulfilled: (response) => {
        const token = useAccessStore().accessToken;
        if (
          token &&
          response.config.headers.Authorization === formatToken(token) &&
          response.data?.code === 0 &&
          response.data?.data !== false &&
          isAccountBindingWrite(response.config.url, response.config.method)
        ) {
          accountBindingWriteRevision.value++;
        }
        return response;
      },
    });
  }

  // 处理返回的响应数据格式
  client.addResponseInterceptor(
    defaultResponseInterceptor({
      codeField: queryProtocol ? 'rscode' : 'code',
      dataField: 'data',
      successCode: queryProtocol ? '0' : 0,
    }),
  );

  // token过期的处理
  client.addResponseInterceptor(
    authenticateResponseInterceptor({
      client,
      doReAuthenticate,
      doRefreshToken,
      enableRefreshToken: preferences.app.enableRefreshToken,
      formatToken,
    }),
  );

  // 二级锁错误处理
  client.addResponseInterceptor({
    fulfilled: (response) => response,
    rejected: (error) => {
      if (!queryProtocol && error?.response?.status === 403) {
        const { response } = error;
        // 网关可能只返回空串或 HTML。RequestClient 只抛出 data，需保留拒绝状态。
        if (!response.data || typeof response.data !== 'object') {
          response.data = new Error('无权访问');
        }
        rememberErrorStatus(response.data, response.status);
      }
      const responseData = error?.response?.data ?? {};
      if (!queryProtocol && responseData?.code === 2001) {
        const requestUrl = error?.config?.url ?? '';
        const lockedMenuPath = responseData?.data?.menuPath;
        const menuPath =
          typeof lockedMenuPath === 'string' && lockedMenuPath.startsWith('/')
            ? lockedMenuPath
            : requestUrl.startsWith('/')
              ? requestUrl
              : `/${requestUrl}`;
        const secondaryLockStore = useSecondaryLockStore();
        secondaryLockStore.triggerUnlock(menuPath, false);
        return Promise.reject(error);
      }
      return Promise.reject(error);
    },
  });

  // 通用的错误处理,如果没有进入上面的错误处理逻辑，就会进入这里
  client.addResponseInterceptor(
    errorMessageResponseInterceptor((msg: string, error) => {
      // 忽略特定接口的报错
      if (
        // 微信取码不可用时登录页会隐藏入口，账号注销页自行展示重试提示。
        error?.config?.url === '/auth/wechat/web/capabilities' ||
        error?.config?.url === '/auth/wechat/web/create' ||
        error?.config?.url?.includes('/dashboard/card') ||
        error?.config?.url?.includes('/message/unread-count')
      ) {
        return;
      }
      // 二级锁错误不弹 error message，由二级锁弹窗处理
      const responseData = error?.response?.data ?? {};
      if (!queryProtocol && responseData?.code === 2001) {
        return;
      }
      // 这里可以根据业务进行定制,你可以拿到 error 内的信息进行定制化处理，根据不同的 code 做不同的提示，而不是直接使用 message.error 提示 msg
      // 当前mock接口返回的错误字段是 error 或者 message
      const errorMessage =
        (queryProtocol ? responseData?.result : responseData?.message) ?? '';
      // 如果没有错误信息，则会根据状态码进行提示
      // 首屏通常会并发请求多个接口。服务异常时共用同一个 key，后续错误会
      // 更新当前提示而不是继续堆叠，同时不影响业务层的成功/警告提示。
      message.error({
        content: errorMessage || msg,
        key: 'global-request-error',
      });
    }),
  );

  return client;
}

export const requestClient = createRequestClient(apiURL, {
  responseReturn: 'data',
});

export const baseRequestClient = new RequestClient({ baseURL: apiURL });

/** 独立 Query 服务使用 rscode 协议，复用登录刷新。 */
export const queryRequestClient = createRequestClient(
  import.meta.env.VITE_GLOB_QUERY_URL || '/query-api',
  { responseReturn: 'data', timeout: 20_000 },
  true,
);
