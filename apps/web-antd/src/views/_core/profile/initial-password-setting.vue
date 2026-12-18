<script setup lang="ts">
import type { WechatWebCredentials } from '#/api/core/wechat-web';

import { ref } from 'vue';

import { useUserStore } from '@vben/stores';

import { Button, Input, message } from 'ant-design-vue';

import { getUserInfoApi } from '#/api/core/user';
import { initializeWechatPassword } from '#/api/core/wechat-web';

import WechatVerification from './wechat-verification.vue';

const userStore = useUserStore();
const password = ref('');
const confirmation = ref('');
const error = ref('');
const saving = ref(false);
const credentials = ref<null | WechatWebCredentials>(null);
const revision = ref(0);

async function refreshPasswordStatus() {
  const user = userStore.userInfo;
  if (!user || user.hasPassword) return;
  const current = await getUserInfoApi().catch(() => null);
  if (
    current?.id === user.id &&
    userStore.userInfo === user &&
    current?.hasPassword
  ) {
    user.hasPassword = true;
  }
}

async function submit() {
  if (saving.value || !credentials.value || !userStore.userInfo) return;
  const user = userStore.userInfo;
  if (!password.value.trim() || password.value.length < 8) {
    error.value = '密码至少 8 位';
    return;
  }
  if (new TextEncoder().encode(password.value).length > 72) {
    error.value = '密码不能超过 72 字节';
    return;
  }
  if (password.value !== confirmation.value) {
    error.value = '两次输入的密码不一致';
    return;
  }
  saving.value = true;
  error.value = '';
  try {
    await initializeWechatPassword({
      ...credentials.value,
      newPassword: password.value,
    });
    password.value = '';
    confirmation.value = '';
    if (userStore.userInfo === user) {
      user.hasPassword = true;
      message.success('密码设置成功');
    }
  } catch {
    // 票据可能已消费，保留输入并重新核对账号状态，避免覆盖其他端刚设置的密码。
    credentials.value = null;
    revision.value++;
    if (userStore.userInfo === user) await refreshPasswordStatus();
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <form
    class="max-w-lg space-y-4"
    aria-label="设置密码"
    @input="error = ''"
    @submit.prevent="submit"
  >
    <p class="break-all">登录账号：{{ userStore.userInfo?.accountUsername }}</p>
    <div class="space-y-2">
      <label for="initial-password">新密码</label>
      <Input.Password
        id="initial-password"
        v-model:value="password"
        autocomplete="new-password"
        placeholder="至少 8 位"
        :disabled="saving"
        required
      />
    </div>
    <div class="space-y-2">
      <label for="confirm-initial-password">确认密码</label>
      <Input.Password
        id="confirm-initial-password"
        v-model:value="confirmation"
        autocomplete="new-password"
        placeholder="请再次输入新密码"
        :disabled="saving"
        required
      />
    </div>
    <p v-if="error" role="alert" class="text-destructive">{{ error }}</p>
    <WechatVerification
      :key="revision"
      purpose="password"
      :disabled="saving"
      @unavailable="refreshPasswordStatus"
      @verified="credentials = $event"
    />
    <div class="flex justify-end">
      <Button
        html-type="submit"
        type="primary"
        :disabled="!credentials"
        :loading="saving"
      >
        设置密码
      </Button>
    </div>
  </form>
</template>
