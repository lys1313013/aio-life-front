<script lang="ts" setup>
import { computed, ref, watch } from 'vue';
import { useRouter } from 'vue-router';

import { LOGIN_PATH } from '@vben/constants';

import { Button, Spin } from 'ant-design-vue';
import QRCode from 'qrcode';

import { useAuthStore } from '#/store';

import { useQrLogin } from './use-qr-login';

defineOptions({ name: 'AppQrCodeLogin' });
const router = useRouter();
const auth = useAuthStore();
const {
  ticket,
  status,
  loading,
  finishing,
  error,
  terminal,
  text,
  refresh,
  retry,
} = useQrLogin((token) => auth.completeLogin(token));
const qrImage = ref('');
const preparing = computed(
  () => loading.value || (status.value === 'WAITING' && !qrImage.value),
);
watch(
  () => ticket.value?.qrContent,
  async (content) => {
    qrImage.value = '';
    if (!content) return;
    try {
      const image = await QRCode.toDataURL(content, {
        width: 256,
        margin: 4,
        errorCorrectionLevel: 'M',
      });
      if (ticket.value?.qrContent === content) qrImage.value = image;
    } catch {
      if (ticket.value?.qrContent === content) {
        status.value = 'FAILED';
        error.value = '二维码生成失败，请重试';
      }
    }
  },
);
</script>

<template>
  <div class="mx-auto flex w-full max-w-sm flex-col items-center gap-4">
    <h1 class="text-2xl font-semibold text-foreground">App 扫码登录</h1>
    <div
      class="relative flex h-64 w-64 max-w-full items-center justify-center rounded-xl bg-card"
      :aria-busy="preparing"
    >
      <Spin v-if="preparing" size="large" aria-label="正在生成二维码" />
      <img
        v-else-if="status === 'WAITING'"
        :src="qrImage"
        alt="AIO Life 登录二维码"
        class="h-full w-full rounded-xl"
      />
      <Button v-else-if="terminal" @click="refresh">刷新二维码</Button>
      <Spin v-else />
    </div>
    <p
      class="min-h-5 text-center text-sm"
      :class="error ? 'text-destructive' : 'text-muted-foreground'"
      :role="error ? 'alert' : 'status'"
    >
      {{ preparing ? '' : error || text }}
    </p>
    <Button
      v-if="error && !terminal"
      :loading="loading || finishing"
      @click="retry"
    >
      重试
    </Button>
    <Button
      class="w-full"
      type="link"
      :disabled="finishing"
      @click="router.push(LOGIN_PATH)"
    >
      返回账号登录
    </Button>
  </div>
</template>
