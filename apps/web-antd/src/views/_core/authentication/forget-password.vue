<script lang="ts" setup>
import type { VbenFormSchema } from '@vben/common-ui';
import type { Recordable } from '@vben/types';

import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';

import { AuthenticationForgetPassword, z } from '@vben/common-ui';
import { $t } from '@vben/locales';

import { message } from 'ant-design-vue';

import { resetPasswordApi, sendResetPasswordCodeApi } from '#/api/core/auth';

import { verificationFields } from './verification-fields';

defineOptions({ name: 'ForgetPassword' });

const loading = ref(false);
const router = useRouter();

const formSchema = computed((): VbenFormSchema[] => {
  return [
    {
      component: 'VbenInput',
      componentProps: {
        placeholder: $t('authentication.email'),
      },
      fieldName: 'email',
      label: $t('authentication.email'),
      rules: z
        .string()
        .min(1, { message: $t('authentication.emailTip') })
        .email($t('authentication.emailValidErrorTip')),
    },
    ...verificationFields(sendResetPasswordCodeApi),
  ];
});

async function handleSubmit(value: Recordable<any>) {
  try {
    loading.value = true;
    await resetPasswordApi(value);
    message.success('密码重置成功，请重新登录');
    router.push('/auth/login');
  } catch {
    // console.error('reset password error:', error);
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <AuthenticationForgetPassword
    :form-schema="formSchema"
    :loading="loading"
    sub-title="请输入邮箱、验证码和新密码以重置密码"
    submit-button-text="重置密码"
    @submit="handleSubmit"
  />
</template>
