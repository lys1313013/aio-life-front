<script setup lang="ts">
import type { WechatWebCredentials } from '#/api/core/wechat-web';

import { computed, onBeforeUnmount, ref, watch } from 'vue';

import { useUserStore } from '@vben/stores';

import { EditOutlined } from '@ant-design/icons-vue';
import { Button, Input, message } from 'ant-design-vue';

import {
  bindEmail,
  sendCurrentEmailCode,
  sendEmailBindingCode,
  verifyEmailChange,
} from '#/api/core/user';
import { AppModal } from '#/components/app-modal';

import WechatVerification from './wechat-verification.vue';

defineOptions({ inheritAttrs: false });
const props = defineProps<{ disabled?: boolean; value?: null | string }>();
const emit = defineEmits<{ 'update:value': [value: string] }>();
const userStore = useUserStore();
const hasPassword = computed(() => userStore.userInfo?.hasPassword);
const open = ref(false);
const busy = ref(false);
const sent = ref(false);
const currentCode = ref('');
const currentSent = ref(false);
const alternative = ref(false);
const ticket = ref('');
const verifying = computed(() => !!props.value && !ticket.value);
const masked = computed(() => {
  const address = props.value || '';
  const at = address.lastIndexOf('@');
  if (at < 1) return '***';
  return `${address.slice(0, at > 2 ? 2 : 1)}***${address.slice(at)}`;
});
const email = ref('');
const code = ref('');
const password = ref('');
const credentials = ref<null | WechatWebCredentials>(null);
const revision = ref(0);
const remaining = ref(0);
const sentAddress = ref('');
const canResume = computed(
  () => remaining.value > 0 && sentAddress.value === email.value.trim(),
);
const submitLabel = computed(() => {
  if (verifying.value)
    return alternative.value || currentSent.value ? '下一步' : '发送验证码';
  if (sent.value) return props.value ? '确认换绑' : '确认绑定';
  return canResume.value ? '返回验证码输入' : '发送验证码';
});
const submitDisabled = computed(() => {
  if (verifying.value)
    return alternative.value
      ? !credentials.value
      : currentSent.value && !currentCode.value;
  if (ticket.value) return sent.value ? !code.value : !email.value;
  if (sent.value) return !code.value;
  if (canResume.value) return false;
  return (
    !email.value || (hasPassword.value ? !password.value : !credentials.value)
  );
});
let timer: ReturnType<typeof setInterval> | undefined;

function editAddress() {
  sent.value = false;
  code.value = '';
  password.value = '';
  credentials.value = null;
}

function close() {
  clearInterval(timer);
  open.value = false;
  currentCode.value = '';
  currentSent.value = false;
  alternative.value = false;
  ticket.value = '';
  email.value = '';
  sentAddress.value = '';
  remaining.value = 0;
  editAddress();
}
watch(() => userStore.userInfo?.id, close);
onBeforeUnmount(close);

function countdown(seconds: number) {
  clearInterval(timer);
  remaining.value = seconds;
  const until = Date.now() + seconds * 1000;
  timer = setInterval(() => {
    remaining.value = Math.max(0, Math.ceil((until - Date.now()) / 1000));
    if (!remaining.value) clearInterval(timer);
  }, 1000);
}

function switchMethod() {
  if (busy.value) return;
  currentCode.value = '';
  credentials.value = null;
  alternative.value = !alternative.value;
}

async function verifyCurrent(send: boolean) {
  if (busy.value || !open.value || !verifying.value) return;
  const id = userStore.userInfo?.id;
  if (!id) return;
  busy.value = true;
  try {
    if (send) {
      const wait = await sendCurrentEmailCode();
      if (!open.value || userStore.userInfo?.id !== id) return;
      currentSent.value = true;
      countdown(wait);
      return;
    }
    if (!alternative.value && !/^\d{6}$/.test(currentCode.value.trim())) {
      message.error('请输入 6 位原邮箱验证码');
      return;
    }
    const proof = alternative.value
      ? credentials.value
      : { currentCode: currentCode.value.trim() };
    if (!proof) return;
    const verified = await verifyEmailChange(proof);
    if (!open.value || userStore.userInfo?.id !== id) return;
    ticket.value = verified;
    credentials.value = null;
    currentCode.value = '';
    clearInterval(timer);
    remaining.value = 0;
  } catch {
    if (alternative.value) {
      credentials.value = null;
      revision.value++;
    }
  } finally {
    busy.value = false;
  }
}

async function submit() {
  const user = userStore.userInfo;
  if (!user || !open.value || busy.value) return;
  if (verifying.value) {
    await verifyCurrent(!alternative.value && !currentSent.value);
    return;
  }
  const address = email.value.trim();
  if (address.toLowerCase() === props.value?.toLowerCase()) {
    message.error('新邮箱不能与原邮箱相同');
    return;
  }
  if (
    !/^[^\s@]+@[^\s@][^\s.@]*\.[^\s@]+$/.test(address) ||
    address.length > 254
  ) {
    message.error('请输入有效的邮箱地址');
    return;
  }
  if (sent.value && !/^\d{6}$/.test(code.value.trim())) {
    message.error('请输入 6 位邮箱验证码');
    return;
  }
  busy.value = true;
  try {
    if (!sent.value) {
      if (canResume.value) {
        sent.value = true;
        return;
      }
      const proof = ticket.value
        ? { verificationTicket: ticket.value }
        : hasPassword.value
          ? { password: password.value }
          : credentials.value;
      if (!proof || (!ticket.value && hasPassword.value && !password.value))
        return;
      const seconds = await sendEmailBindingCode({ email: address, ...proof });
      if (
        !open.value ||
        !userStore.userInfo ||
        userStore.userInfo.id !== user.id
      )
        return;
      sentAddress.value = address;
      email.value = address;
      password.value = '';
      sent.value = true;
      countdown(seconds);
      return;
    }
    const changing = !!ticket.value;
    await bindEmail({
      email: address,
      code: code.value.trim(),
      ...(changing ? { verificationTicket: ticket.value } : {}),
    });
    if (!open.value || !userStore.userInfo || userStore.userInfo.id !== user.id)
      return;
    userStore.userInfo.email = address;
    emit('update:value', address);
    close();
    message.success(changing ? '邮箱已修改' : '邮箱已绑定');
  } catch {
    // 发码失败时扫码票据可能已消费。验证码输错时保留输入，允许直接重试。
    if (!sent.value && credentials.value) {
      credentials.value = null;
      revision.value++;
    }
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div v-if="value" class="flex w-full items-center gap-2">
    <span class="min-w-0 break-all">{{ masked }}</span>
    <Button
      type="text"
      aria-label="修改邮箱"
      title="修改邮箱"
      :disabled="disabled"
      @click="open = true"
    >
      <template #icon><EditOutlined /></template>
    </Button>
  </div>
  <Button v-else :disabled="disabled" @click="open = true">绑定邮箱</Button>
  <AppModal
    :title="value ? '修改邮箱' : '绑定邮箱'"
    :open="open"
    :width="420"
    :busy="busy"
    :confirm-loading="busy"
    :ok-text="submitLabel"
    :footer="
      verifying && alternative && !userStore.userInfo?.wechatBound
        ? null
        : undefined
    "
    :ok-button-props="{ disabled: submitDisabled }"
    @cancel="close"
    @ok="submit"
  >
    <div v-if="open" class="space-y-4">
      <template v-if="verifying">
        <p class="break-all">原邮箱：{{ masked }}</p>
        <template v-if="!alternative">
          <template v-if="currentSent">
            <Input
              v-model:value="currentCode"
              aria-label="原邮箱验证码"
              placeholder="请输入 6 位原邮箱验证码"
              autocomplete="one-time-code"
              inputmode="numeric"
              :disabled="busy"
            />
            <Button
              type="link"
              :disabled="busy || remaining > 0"
              @click="verifyCurrent(true)"
            >
              {{ remaining ? `重新发送（${remaining}s）` : '重新发送' }}
            </Button>
          </template>
          <p v-else>请先验证原邮箱，再绑定新邮箱。</p>
          <Button type="link" :disabled="busy" @click="switchMethod">
            原邮箱无法使用
          </Button>
        </template>
        <template v-else>
          <WechatVerification
            v-if="userStore.userInfo?.wechatBound"
            :key="revision"
            purpose="change-email"
            :disabled="busy"
            @verified="credentials = $event"
          />
          <template v-else>
            <p>未绑定微信，请通过反馈联系管理员申诉。请勿提交密码或验证码。</p>
            <RouterLink class="text-primary" to="/feedback" @click="close">
              前往反馈
            </RouterLink>
          </template>
          <Button type="link" :disabled="busy" @click="switchMethod">
            返回原邮箱验证
          </Button>
        </template>
      </template>
      <template v-else-if="sent">
        <p class="break-all">验证码已发送至 {{ email }}</p>
        <Input
          v-model:value="code"
          aria-label="邮箱验证码"
          placeholder="请输入 6 位邮箱验证码"
          autocomplete="one-time-code"
          inputmode="numeric"
          :disabled="busy"
        />
        <div class="flex justify-between">
          <Button type="link" :disabled="busy" @click="editAddress">
            {{ value ? '更正地址' : '修改邮箱' }}
          </Button>
          <Button
            type="link"
            :disabled="busy || remaining > 0"
            @click="editAddress"
          >
            {{
              remaining
                ? `重新发送（${remaining}s）`
                : value
                  ? '返回新邮箱填写'
                  : '重新验证身份'
            }}
          </Button>
        </div>
      </template>
      <template v-else>
        <p v-if="value">验证新邮箱后，密码找回和邮件通知将使用新地址。</p>
        <Input
          v-model:value="email"
          :aria-label="value ? '新邮箱' : '邮箱'"
          :placeholder="value ? '请输入新邮箱' : '请输入要绑定的邮箱'"
          autocomplete="email"
          :disabled="busy"
        />
        <Input.Password
          v-if="!value && hasPassword && !canResume"
          v-model:value="password"
          aria-label="登录密码"
          placeholder="请输入登录密码"
          autocomplete="current-password"
          :disabled="busy"
        />
        <WechatVerification
          v-else-if="!value && !canResume"
          :key="revision"
          purpose="email"
          :disabled="busy"
          @verified="credentials = $event"
        />
      </template>
    </div>
  </AppModal>
</template>
