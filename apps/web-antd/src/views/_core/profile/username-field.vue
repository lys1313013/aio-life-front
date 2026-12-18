<script setup lang="ts">
import type { UsernameChangeVO } from '#/api/payload';

import { onBeforeUnmount, ref, watch } from 'vue';

import { useUserStore } from '@vben/stores';

import { EditOutlined } from '@ant-design/icons-vue';
import { Button, Input, message } from 'ant-design-vue';

import { changeUsername, getUsernameStatus } from '#/api/core/user';
import { AppModal } from '#/components/app-modal';

defineOptions({ inheritAttrs: false });
defineProps<{ disabled?: boolean; value?: null | string }>();
const emit = defineEmits<{ 'update:value': [value: string] }>();
const userStore = useUserStore();
const status = ref<null | UsernameChangeVO>(null);
const loading = ref(false);
const saving = ref(false);
const draft = ref('');
const error = ref('');
let revision = 0;

function close() {
  revision++;
  status.value = null;
  loading.value = false;
  saving.value = false;
  draft.value = '';
  error.value = '';
}
watch(() => userStore.userInfo?.id, close, { flush: 'sync' });
onBeforeUnmount(close);

function syncUsername(data: UsernameChangeVO) {
  if (!data.accountUsername || !userStore.userInfo) return;
  userStore.userInfo.accountUsername = data.accountUsername;
  emit('update:value', data.accountUsername);
}

async function open() {
  if (loading.value || status.value || !userStore.userInfo) return;
  const version = ++revision;
  loading.value = true;
  try {
    const data = await getUsernameStatus();
    if (version !== revision) return;
    syncUsername(data);
    status.value = data;
  } catch {
    // 请求失败由全局拦截器提示。
  } finally {
    if (version === revision) loading.value = false;
  }
}

async function save() {
  const currentUsername = status.value?.accountUsername;
  if (!currentUsername || !status.value?.remainingChanges || saving.value)
    return;
  const newUsername = draft.value.trim();
  if (!newUsername || newUsername.length > 50 || /\s/.test(newUsername)) {
    error.value = '请输入 1 至 50 个字符，不能包含空白';
    return;
  }
  if (newUsername.toLowerCase() === currentUsername.toLowerCase()) {
    error.value = '新账号不能与当前账号相同';
    return;
  }
  const version = revision;
  saving.value = true;
  try {
    const data = await changeUsername({ currentUsername, newUsername });
    if (version !== revision) return;
    syncUsername(data);
    close();
    message.success(`账号已修改，今年还可修改 ${data.remainingChanges} 次`);
  } catch {
    // 保留输入，方便账号被占用时重试。
  } finally {
    if (version === revision) saving.value = false;
  }
}
</script>

<template>
  <div class="flex w-full items-center gap-2">
    <span class="min-w-0 break-all">{{ value }}</span>
    <Button
      type="text"
      aria-label="修改登录账号"
      title="修改登录账号"
      :loading="loading"
      :disabled="disabled"
      @click="open"
    >
      <template #icon><EditOutlined /></template>
    </Button>
  </div>
  <AppModal
    title="修改登录账号"
    :open="!!status"
    :width="420"
    :busy="saving"
    :confirm-loading="saving"
    :footer="status?.remainingChanges === 0 ? false : undefined"
    ok-text="确认修改"
    :ok-button-props="{ disabled: !draft.trim() }"
    @cancel="close"
    @ok="save"
  >
    <div v-if="status" class="space-y-4">
      <p class="break-all">当前账号：{{ status.accountUsername }}</p>
      <template v-if="status.remainingChanges > 0">
        <div class="space-y-2">
          <label for="new-username">新账号</label>
          <Input
            id="new-username"
            v-model:value="draft"
            placeholder="最多 50 个字符，不能包含空白"
            autocomplete="off"
            :disabled="saving"
            @input="error = ''"
          />
          <p v-if="error" class="text-destructive" role="alert">{{ error }}</p>
        </div>
        <p class="text-sm text-muted-foreground">
          每年可修改 2 次，今年还可修改
          {{ status.remainingChanges }} 次。修改后请用新账号登录，原账号将释放。
        </p>
      </template>
      <template v-else>
        <p>
          今年的 2 次修改机会已用完，{{ status.year + 1 }} 年 1 月 1
          日起可再次修改。
        </p>
        <div class="flex justify-end">
          <Button type="primary" @click="close">知道了</Button>
        </div>
      </template>
    </div>
  </AppModal>
</template>
