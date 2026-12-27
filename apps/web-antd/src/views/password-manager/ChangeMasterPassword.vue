<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue';

import { Button, Form, FormItem, message } from 'ant-design-vue';

import { saveVaultKey } from '#/api/core/password-manager';
import { AppModal } from '#/components/app-modal';
import MaskedPasswordInput from '#/components/MaskedPasswordInput.vue';
import { prepareVault, unlockVault } from '#/utils/vault-key';

const props = defineProps<{ ownerId: string; wrappedKey: string }>();
const emit = defineEmits<{ changed: [wrappedKey: string] }>();
const open = ref(false);
const master = ref('');
const next = ref('');
const confirm = ref('');
const pending = ref(false);
const error = ref('');
let epoch = 0;

function clear() {
  epoch++;
  master.value = next.value = confirm.value = error.value = '';
  pending.value = false;
}

watch(
  open,
  (value) => {
    if (!value) clear();
  },
  { flush: 'sync' },
);
watch([() => props.ownerId, () => props.wrappedKey], () => {
  open.value = false;
});
onBeforeUnmount(clear);

async function submit() {
  if (pending.value || !open.value) return;
  if (!globalThis.crypto?.subtle) {
    error.value = '请在本机或 HTTPS 页面使用密码库';
    return;
  }
  if (!master.value) {
    error.value = '请输入当前主密码';
    return;
  }
  if (next.value.length < 12 || next.value !== confirm.value) {
    error.value = '新主密码至少 12 位，两次输入须一致';
    return;
  }

  const run = epoch;
  const { ownerId, wrappedKey } = props;
  const password = next.value;
  pending.value = true;
  error.value = '';
  try {
    let updated: string;
    try {
      const vault = await prepareVault(password, ownerId, {
        password: master.value,
        wrapped: wrappedKey,
      });
      if (run !== epoch) return;
      updated = vault.wrappedKey;
      await unlockVault(password, ownerId, updated);
    } catch {
      if (run === epoch) error.value = '当前主密码不正确或密钥校验失败';
      return;
    }
    if (run !== epoch) return;
    await saveVaultKey(updated, wrappedKey);
    if (run !== epoch) return;
    open.value = false;
    emit('changed', updated);
    message.success('主密码已更新，请重新解锁');
  } catch {
    // 保存失败由请求层提示，保留表单供重试。
  } finally {
    if (run === epoch) pending.value = false;
  }
}
</script>

<template>
  <Button @click="open = true">修改主密码</Button>
  <AppModal
    v-model:open="open"
    title="修改主密码"
    centered
    destroy-on-close
    :confirm-loading="pending"
    :mask-closable="false"
    ok-text="保存"
    @ok="submit"
  >
    <Form layout="vertical" @submit.prevent="submit">
      <FormItem label="当前主密码">
        <MaskedPasswordInput v-model:value="master" :disabled="pending" />
      </FormItem>
      <FormItem label="新主密码">
        <MaskedPasswordInput
          v-model:value="next"
          placeholder="至少 12 位"
          :disabled="pending"
        />
      </FormItem>
      <FormItem label="确认新主密码">
        <MaskedPasswordInput v-model:value="confirm" :disabled="pending" />
      </FormItem>
    </Form>
    <p v-if="error" class="text-destructive" role="alert">{{ error }}</p>
  </AppModal>
</template>
