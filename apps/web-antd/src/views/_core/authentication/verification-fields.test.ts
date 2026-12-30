import { expect, it, vi } from 'vitest';

import { verificationFields } from './verification-fields';

vi.mock('@vben/locales', () => ({ $t: (key: string) => key }));

it('注册先检查协议，重置密码只检查邮箱，各用自己的发送接口', async () => {
  const register = vi.fn();
  const reset = vi.fn();
  const send = (
    fields: ReturnType<typeof verificationFields>,
    email: string,
    agreePolicy = false,
  ) => {
    const code = fields[0]!.dependencies!.componentProps as (
      fields: object,
    ) => { handleSendCode: () => Promise<void> };
    return code({ email, agreePolicy }).handleSendCode();
  };
  const fields = verificationFields(register, (agreed) => agreed);
  const email = 'demo@example.com';
  await expect(send(fields, email)).rejects.toThrow('Policy');
  await expect(send(fields, 'bad', true)).rejects.toThrow('Email');
  expect(register).not.toHaveBeenCalled();
  await send(fields, email, true);
  await send(verificationFields(reset), email);
  expect(register).toHaveBeenCalledWith(email);
  expect(reset).toHaveBeenCalledWith(email);
});
