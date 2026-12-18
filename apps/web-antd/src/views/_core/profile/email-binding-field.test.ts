import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { reactive } from 'vue';

import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import EmailBindingField from './email-binding-field.vue';

const api = vi.hoisted(() => ({
  bindEmail: vi.fn(),
  createWechatEmailChallenge: vi.fn(),
  getWechatWebStatus: vi.fn(),
  revokeWechatWebLogin: vi.fn(),
  sendEmailBindingCode: vi.fn(),
  sendCurrentEmailCode: vi.fn(),
  verifyEmailChange: vi.fn(),
}));
const userInfo = reactive({
  id: '9007199254740993',
  email: '',
  hasPassword: false,
  wechatBound: false,
});
vi.mock('@vben/stores', () => ({ useUserStore: () => ({ userInfo }) }));
vi.mock('@ant-design/icons-vue', () => ({
  EditOutlined: { template: '<i />' },
}));
vi.mock('#/api/core/wechat-web', () => api);
vi.mock('#/api/core/user', () => api);
vi.mock('#/components/app-modal', () => ({
  AppModal: {
    props: ['open', 'okText', 'okButtonProps'],
    emits: ['ok', 'cancel'],
    template: `<div v-if="open"><slot/><button id="ok" :disabled="okButtonProps.disabled" @click="$emit('ok')">{{okText}}</button></div>`,
  },
}));
vi.mock('ant-design-vue', () => {
  const input = {
    props: ['value'],
    emits: ['update:value'],
    template: `<input :value="value" @input="$emit('update:value', $event.target.value)" />`,
  };
  return {
    Button: { template: '<button><slot /></button>' },
    Input: { ...input, Password: input },
    message: { error: vi.fn(), success: vi.fn() },
  };
});

const credentials = { scene: 'a'.repeat(32), browserSecret: 'b'.repeat(64) };
const global = { stubs: { RouterLink: { template: '<a><slot /></a>' } } };
const email = 'test@example.com';
enableAutoUnmount(afterEach);
beforeEach(() => {
  vi.useFakeTimers();
  vi.resetAllMocks();
  userInfo.hasPassword = false;
  userInfo.wechatBound = false;
  api.sendCurrentEmailCode.mockResolvedValue(180);
  api.verifyEmailChange.mockResolvedValue('c'.repeat(32));
  userInfo.email = '';
  api.sendEmailBindingCode.mockResolvedValue(180);
  api.createWechatEmailChallenge.mockResolvedValue({
    ...credentials,
    qrCode: 'fixture',
    expiresIn: 300,
  });
  api.getWechatWebStatus.mockResolvedValue({ status: 'CONFIRMED' });
});
afterEach(() => {
  vi.useRealTimers();
});

async function open() {
  const wrapper = mount(EmailBindingField, { global });
  await wrapper.get('button').trigger('click');
  await wrapper.get('[aria-label="邮箱"]').setValue(email);
  return wrapper;
}

it('无密码时专用微信扫码确认才能发码，输错后重试保留前导零', async () => {
  const wrapper = await open();
  expect(wrapper.find('[aria-label="登录密码"]').exists()).toBe(false);
  await wrapper.get('.space-y-2 button').trigger('click');
  await flushPromises();
  expect(api.createWechatEmailChallenge).toHaveBeenCalledOnce();
  expect(wrapper.get('#ok').attributes('disabled')).toBeDefined();
  await vi.advanceTimersByTimeAsync(1500);
  await wrapper.get('#ok').trigger('click');
  await flushPromises();
  expect(api.sendEmailBindingCode).toHaveBeenCalledExactlyOnceWith({
    email,
    ...credentials,
  });
  api.bindEmail.mockRejectedValueOnce(new Error('验证码错误'));
  await wrapper.get('[aria-label="邮箱验证码"]').setValue('111111');
  await wrapper.get('#ok').trigger('click');
  await flushPromises();
  expect(userInfo.email).toBe('');
  await wrapper.get('[aria-label="邮箱验证码"]').setValue('001234');
  await wrapper.get('#ok').trigger('click');
  await flushPromises();
  expect(api.bindEmail).toHaveBeenLastCalledWith({ email, code: '001234' });
  expect(userInfo.email).toBe(email);
  expect(wrapper.emitted('update:value')).toEqual([[email]]);
  expect(userInfo.hasPassword).toBe(false);
});

it('已有密码原样验证，修改后返回同一邮箱不重复发码', async () => {
  userInfo.hasPassword = true;
  const wrapper = await open();
  await wrapper.get('[aria-label="登录密码"]').setValue(' fixture ');
  await wrapper.get('#ok').trigger('click');
  await flushPromises();
  expect(api.sendEmailBindingCode).toHaveBeenCalledExactlyOnceWith({
    email,
    password: ' fixture ',
  });
  await wrapper.get('button[type="link"]').trigger('click');
  expect(wrapper.get('#ok').text()).toBe('返回验证码输入');
  await wrapper.get('#ok').trigger('click');
  expect(wrapper.find('[aria-label="邮箱验证码"]').exists()).toBe(true);
  expect(api.sendEmailBindingCode).toHaveBeenCalledOnce();
  expect(api.createWechatEmailChallenge).not.toHaveBeenCalled();
});

async function change() {
  userInfo.email = email;
  userInfo.hasPassword = true;
  const wrapper = mount(EmailBindingField, {
    props: { value: email },
    global,
  });
  expect(wrapper.text()).toContain('te***@example.com');
  await wrapper.get('[aria-label="修改邮箱"]').trigger('click');
  expect(wrapper.find('[aria-label="登录密码"]').exists()).toBe(false);
  return wrapper;
}

it('原邮箱验证后发新邮箱验证码，失败可重试，保存前保留旧邮箱', async () => {
  const wrapper = await change();
  await wrapper.get('#ok').trigger('click');
  await flushPromises();
  expect(api.sendCurrentEmailCode).toHaveBeenCalledOnce();
  const current = wrapper.get('[aria-label="原邮箱验证码"]');
  api.verifyEmailChange.mockRejectedValueOnce(new Error('验证码错误'));
  await current.setValue('000000');
  await wrapper.get('#ok').trigger('click');
  await flushPromises();
  expect(wrapper.find('[aria-label="新邮箱"]').exists()).toBe(false);
  await current.setValue('001234');
  await wrapper.get('#ok').trigger('click');
  await flushPromises();
  expect(api.verifyEmailChange).toHaveBeenLastCalledWith({
    currentCode: '001234',
  });
  const next = wrapper.get('[aria-label="新邮箱"]');
  await next.setValue(email.toUpperCase());
  await wrapper.get('#ok').trigger('click');
  expect(api.sendEmailBindingCode).not.toHaveBeenCalled();
  const replacement = {
    email: 'next@example.com',
    verificationTicket: 'c'.repeat(32),
  };
  await next.setValue(replacement.email);
  await wrapper.get('#ok').trigger('click');
  await flushPromises();
  expect(api.sendEmailBindingCode).toHaveBeenCalledExactlyOnceWith(replacement);
  expect(userInfo.email).toBe(email);
  await wrapper.get('[aria-label="邮箱验证码"]').setValue('007654');
  await wrapper.get('#ok').trigger('click');
  await flushPromises();
  expect(api.bindEmail).toHaveBeenCalledExactlyOnceWith({
    ...replacement,
    code: '007654',
  });
  expect(userInfo.email).toBe(replacement.email);
  expect(wrapper.emitted('update:value')).toEqual([[replacement.email]]);
});

it('原邮箱不可用时微信扫码确认换绑，不得用密码代替', async () => {
  userInfo.wechatBound = true;
  const wrapper = await change();
  await wrapper.get('button[type="link"]').trigger('click');
  await wrapper.get('.space-y-2 button').trigger('click');
  await flushPromises();
  expect(wrapper.get('img').attributes('alt')).toContain('换绑邮箱');
  expect(wrapper.get('#ok').attributes('disabled')).toBeDefined();
  await vi.advanceTimersByTimeAsync(1500);
  await wrapper.get('#ok').trigger('click');
  await flushPromises();
  expect(api.verifyEmailChange).toHaveBeenCalledExactlyOnceWith(credentials);
  expect(api.sendCurrentEmailCode).not.toHaveBeenCalled();
  expect(wrapper.find('[aria-label="新邮箱"]').exists()).toBe(true);
});

it('无微信且原邮箱不可用时引导申诉，不开放密码换绑', async () => {
  const wrapper = await change();
  await wrapper.get('button[type="link"]').trigger('click');
  expect(wrapper.text()).toContain('联系管理员申诉');
  expect(wrapper.get('a').attributes('to')).toBe('/feedback');
  expect(wrapper.find('input').exists()).toBe(false);
  expect(api.verifyEmailChange).not.toHaveBeenCalled();
});
