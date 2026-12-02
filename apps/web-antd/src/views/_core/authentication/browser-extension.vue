<script lang="ts" setup>
import { onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import { LOGIN_PATH } from '@vben/constants';
import { useAccessStore } from '@vben/stores';

import { pickPayload } from '#/api/payload';
import { baseRequestClient } from '#/api/request';

import {
  browserExtensionCallback,
  readBrowserExtensionFlow,
  waitForBrowserExtensionLogin,
} from '#/utils/browser-extension-flow';

const route = useRoute();
const router = useRouter();
const accessStore = useAccessStore();
const flow = readBrowserExtensionFlow(route.query);
const displayName = ref('');
const busy = ref(true);
const error = ref('');
let confirmedAccountToken: null | string = null;

function redirectToLogin() {
  waitForBrowserExtensionLogin(route.fullPath);
  accessStore.setAccessToken(null);
  return router.replace(LOGIN_PATH);
}

function handleError(cause: unknown) {
  const response = (cause as { response?: { status?: number } })?.response;
  if (response?.status === 401) return redirectToLogin();
  error.value = '暂时无法连接 AIO Life，请稍后重试。';
}

onMounted(async () => {
  if (!flow) {
    error.value = '授权请求无效，请从浏览器插件重新发起授权。';
    busy.value = false;
    return;
  }
  if (!accessStore.accessToken) {
    await redirectToLogin();
    return;
  }
  try {
    const token = accessStore.accessToken;
    const { data: result } = await baseRequestClient.instance.get<{
      code: number;
      data: { realName?: string; username?: string };
    }>('/user/info', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (result.code !== 0 || !result.data) throw new Error();
    confirmedAccountToken = token;
    displayName.value =
      result.data.realName || result.data.username || '当前账号';
  } catch (cause) {
    await handleError(cause);
  } finally {
    busy.value = false;
  }
});

async function authorize() {
  if (!flow || busy.value || !confirmedAccountToken) return;
  if (accessStore.accessToken !== confirmedAccountToken) {
    router.go(0);
    return;
  }
  busy.value = true;
  error.value = '';
  try {
    const { data: result } = await baseRequestClient.instance.post<{
      code: number;
      data: string;
    }>(
      '/auth/browser-extension/authorize',
      pickPayload('BrowserExtensionAuthorizeReq', {
        codeChallenge: flow.challenge,
      }),
      { headers: { Authorization: `Bearer ${confirmedAccountToken}` } },
    );
    if (result.code !== 0 || !/^[A-Za-z0-9_-]{43}$/.test(result.data)) {
      throw new Error();
    }
    window.location.replace(browserExtensionCallback(result.data, flow.state));
  } catch (cause) {
    await handleError(cause);
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <main class="grid min-h-dvh place-items-center bg-background px-6 py-8">
    <section class="w-full max-w-sm space-y-5">
      <h1 class="text-2xl font-semibold">连接 AIO Life 浏览器助手</h1>
      <p v-if="displayName" class="text-sm text-muted-foreground">
        将以「{{ displayName }}」同步豆瓣和 B 站记录，并录入购物商品。
      </p>
      <p v-if="error" role="alert" class="text-sm text-destructive">
        {{ error }}
      </p>
      <button
        v-if="displayName"
        class="h-11 w-full rounded-lg bg-primary px-4 font-medium text-primary-foreground disabled:opacity-50"
        type="button"
        :disabled="busy"
        @click="authorize"
      >
        {{ busy ? '正在连接…' : '授权连接' }}
      </button>
      <p v-else-if="busy" role="status" class="text-sm text-muted-foreground">
        正在检查 AIO Life 登录状态…
      </p>
      <button
        v-else-if="flow && error"
        class="h-11 w-full rounded-lg bg-primary px-4 font-medium text-primary-foreground"
        type="button"
        @click="() => router.go(0)"
      >
        重试
      </button>
    </section>
  </main>
</template>
