import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { reactive } from 'vue';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import InitialPasswordSetting from './initial-password-setting.vue';

const api = vi.hoisted(() => ({
  createWechatPasswordChallenge: vi.fn(),
  getUserInfoApi: vi.fn(),
  getWechatWebStatus: vi.fn(),
  initializeWechatPassword: vi.fn(),
  revokeWechatWebLogin: vi.fn(),
}));
const userInfo = reactive({
  id: '9007199254740993',
  accountUsername: 'u_fixture',
  hasPassword: false,
});
vi.mock('@vben/stores', () => ({ useUserStore: () => ({ userInfo }) }));
vi.mock('#/api/core/wechat-web', () => api);
vi.mock('#/api/core/user', () => api);
vi.mock('ant-design-vue', () => ({
  Button: {
    props: ['disabled', 'htmlType'],
    template:
      '<button :disabled="disabled" :type="htmlType || \'button\'"><slot /></button>',
  },
  Input: {
    Password: {
      props: ['value'],
      emits: ['update:value'],
      template:
        '<input :value="value" @input="$emit(\'update:value\', $event.target.value)" />',
    },
  },
  message: { success: vi.fn() },
}));

const credentials = { scene: 'a'.repeat(32), browserSecret: 'b'.repeat(64) };
enableAutoUnmount(afterEach);
beforeEach(() => {
  vi.useFakeTimers();
  vi.resetAllMocks();
  userInfo.hasPassword = false;
  api.createWechatPasswordChallenge.mockResolvedValue({
    ...credentials,
    qrCode: 'data:image/png;base64,fixture',
    expiresIn: 300,
  });
  api.getWechatWebStatus.mockResolvedValue({ status: 'CONFIRMED' });
  api.getUserInfoApi.mockResolvedValue({ ...userInfo });
});
afterEach(() => {
  vi.useRealTimers();
});

async function open() {
  const wrapper = mount(InitialPasswordSetting);
  expect(wrapper.text()).toContain('u_fixture');
  expect(wrapper.findAll('input')).toHaveLength(2);
  await wrapper.get('#initial-password').setValue(' initial ');
  await wrapper.get('#confirm-initial-password').setValue(' initial ');
  await wrapper.get('button[type="button"]').trigger('click');
  await flushPromises();
  expect(api.createWechatPasswordChallenge).toHaveBeenCalledOnce();
  await vi.advanceTimersByTimeAsync(1500);
  return wrapper;
}

describe('微信首次设置密码', () => {
  it('仅扫码不可提交，确认后只提交一次性密钥与原样密码', async () => {
    api.getWechatWebStatus.mockResolvedValueOnce({ status: 'SCANNED' });
    const wrapper = await open();
    await wrapper.get('form').trigger('submit');
    expect(api.initializeWechatPassword).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1500);
    await wrapper.get('form').trigger('submit');
    await flushPromises();
    expect(api.initializeWechatPassword).toHaveBeenCalledExactlyOnceWith({
      ...credentials,
      newPassword: ' initial ',
    });
    expect(userInfo.hasPassword).toBe(true);
  });

  it('短密码、超过字节限制和两次输入不一致时均不消费凭据', async () => {
    const wrapper = await open();
    for (const password of ['1234567', '密'.repeat(25), 'different']) {
      await wrapper.get('#initial-password').setValue(password);
      await wrapper.get('form').trigger('submit');
      expect(wrapper.get('[role="alert"]').text()).toMatch(/至少|字节|不一致/);
    }
    expect(api.initializeWechatPassword).not.toHaveBeenCalled();
  });

  it('确认超时后不允许保存，离开时撤销', async () => {
    const wrapper = await open();
    await vi.advanceTimersByTimeAsync(300_000);
    await wrapper.get('form').trigger('submit');
    expect(api.initializeWechatPassword).not.toHaveBeenCalled();
    wrapper.unmount();
    expect(api.revokeWechatWebLogin).toHaveBeenCalledOnce();
  });

  it('写入失败保留输入，重试前要求重新扫码', async () => {
    api.initializeWechatPassword.mockRejectedValueOnce(new Error('失效'));
    const wrapper = await open();
    await wrapper.get('form').trigger('submit');
    await flushPromises();
    expect(
      wrapper.get<HTMLInputElement>('#initial-password').element.value,
    ).toBe(' initial ');
    await wrapper.get('form').trigger('submit');
    expect(api.initializeWechatPassword).toHaveBeenCalledOnce();
    expect(userInfo.hasPassword).toBe(false);
  });

  it('其他端已完成设密时重新读取状态', async () => {
    api.createWechatPasswordChallenge.mockRejectedValueOnce(
      new Error('已设置'),
    );
    api.getUserInfoApi.mockResolvedValue({ ...userInfo, hasPassword: true });
    await open();
    expect(userInfo.hasPassword).toBe(true);
    expect(api.getWechatWebStatus).not.toHaveBeenCalled();
  });
});
