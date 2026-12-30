import type { VbenFormSchema } from '@vben/common-ui';

import { z } from '@vben/common-ui';
import { $t } from '@vben/locales';

import { message } from 'ant-design-vue';

export function verificationFields(
  sendCode: (email: string) => Promise<unknown>,
  policyAccepted?: (agreed: boolean) => boolean,
): VbenFormSchema[] {
  return [
    {
      component: 'VbenPinInput',
      componentProps: {
        codeLength: 6,
        createText: (countdown: number) => {
          const text =
            countdown > 0
              ? $t('authentication.sendText', [countdown])
              : $t('authentication.sendCode');
          return text;
        },
        placeholder: $t('authentication.code'),
      },
      dependencies: {
        triggerFields: policyAccepted ? ['email', 'agreePolicy'] : ['email'],
        componentProps(values) {
          return {
            handleSendCode: async () => {
              if (policyAccepted && !policyAccepted(values.agreePolicy)) {
                message.warning('请先加载并同意隐私政策和服务条款');
                throw new Error('Policy acceptance required');
              }
              const { email } = values;
              if (!email) {
                message.warning($t('authentication.emailTip'));
                throw new Error('Email is required');
              }
              // 简单校验邮箱格式
              if (!/^[^\s@]+@[^\s@][^\s.@]*\.[^\s@]+$/.test(email)) {
                message.warning($t('authentication.emailTip'));
                throw new Error('Email format is invalid');
              }
              await sendCode(email);
              message.success($t('authentication.sendCodeSuccess'));
            },
          };
        },
      },
      fieldName: 'code',
      label: $t('authentication.code'),
      rules: z.string().length(6, {
        message: $t('authentication.codeTip', [6]),
      }),
    },
    {
      component: 'VbenInputPassword',
      componentProps: {
        passwordStrength: true,
        placeholder: $t('authentication.password'),
      },
      fieldName: 'password',
      label: $t('authentication.password'),
      renderComponentContent() {
        return {
          strengthText: () => $t('authentication.passwordStrength'),
        };
      },
      rules: z.string().min(1, { message: $t('authentication.passwordTip') }),
    },
    {
      component: 'VbenInputPassword',
      componentProps: {
        placeholder: $t('authentication.confirmPassword'),
      },
      dependencies: {
        rules(values) {
          const { password } = values;
          return z
            .string({ required_error: $t('authentication.passwordTip') })
            .min(1, { message: $t('authentication.passwordTip') })
            .refine((value) => value === password, {
              message: $t('authentication.confirmPasswordTip'),
            });
        },
        triggerFields: ['password'],
      },
      fieldName: 'confirmPassword',
      label: $t('authentication.confirmPassword'),
    },
  ];
}
