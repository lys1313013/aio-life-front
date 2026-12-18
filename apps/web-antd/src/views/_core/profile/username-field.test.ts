import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { reactive } from 'vue';

import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import UsernameField from './username-field.vue';

const api = vi.hoisted(() => ({
  changeUsername: vi.fn(),
  getUsernameStatus: vi.fn(),
}));
const original = {
  id: '9007199254740993',
  accountUsername: 'u_fixture',
  nickname: '原昵称',
};
const userInfo = reactive({ ...original });
const status = {
  accountUsername: original.accountUsername,
  year: 2026,
  remainingChanges: 2,
};
vi.mock('@vben/stores', () => ({ useUserStore: () => ({ userInfo }) }));
vi.mock('#/api/core/user', () => api);
vi.mock('@ant-design/icons-vue', () => ({
  EditOutlined: { template: '<i />' },
}));
vi.mock('#/components/app-modal', () => ({
  AppModal: {
    props: ['open', 'okText', 'okButtonProps', 'footer'],
    emits: ['ok', 'cancel'],
    template: `<div v-if="open"><slot/><button v-if="footer !== false" id="ok" :disabled="okButtonProps.disabled" @click="$emit('ok')">{{okText}}</button></div>`,
  },
}));
vi.mock('ant-design-vue', () => ({
  Button: { template: '<button><slot /></button>' },
  Input: {
    props: ['value'],
    emits: ['update:value'],
    template: `<input :value="value" @input="$emit('update:value', $event.target.value)" />`,
  },
  message: { success: vi.fn() },
}));

enableAutoUnmount(afterEach);
beforeEach(() => {
  vi.resetAllMocks();
  Object.assign(userInfo, original);
  api.getUsernameStatus.mockResolvedValue(status);
});

async function open() {
  const wrapper = mount(UsernameField, {
    props: { value: original.accountUsername },
  });
  await wrapper.get('button').trigger('click');
  await flushPromises();
  return wrapper;
}

it('账号忽略大小写判重，失败保留草稿，成功只更新登录账号', async () => {
  const wrapper = await open();
  expect(wrapper.text()).toContain('今年还可修改 2 次');
  const input = wrapper.get('input');
  await input.setValue('U_FIXTURE');
  await wrapper.get('#ok').trigger('click');
  expect(api.changeUsername).not.toHaveBeenCalled();
  expect(wrapper.get('[role=alert]').text()).toContain('不能与当前账号相同');
  api.changeUsername.mockRejectedValueOnce(new Error('已占用'));
  await input.setValue('taken');
  await wrapper.get('#ok').trigger('click');
  await flushPromises();
  expect(input.element.value).toBe('taken');
  expect(userInfo).toEqual(original);
  api.changeUsername.mockResolvedValue({
    ...status,
    accountUsername: 'updated',
    remainingChanges: 1,
  });
  await input.setValue(' updated ');
  await wrapper.get('#ok').trigger('click');
  await flushPromises();
  expect(api.changeUsername).toHaveBeenLastCalledWith({
    currentUsername: original.accountUsername,
    newUsername: 'updated',
  });
  expect(userInfo).toEqual({ ...original, accountUsername: 'updated' });
  expect(wrapper.emitted('update:value')?.at(-1)).toEqual(['updated']);
});

it('用完次数后显示下一年恢复日期，重新打开读取最新状态', async () => {
  api.getUsernameStatus.mockResolvedValueOnce({
    ...status,
    remainingChanges: 0,
  });
  const wrapper = await open();
  expect(wrapper.text()).toContain('2027 年 1 月 1 日');
  expect(wrapper.find('input').exists()).toBe(false);
  expect(wrapper.find('#ok').exists()).toBe(false);
  await wrapper.get('div div button[type="primary"]').trigger('click');
  await wrapper.get('button').trigger('click');
  await flushPromises();
  expect(wrapper.text()).toContain('今年还可修改 2 次');
});

it('提交期间切换用户，旧响应不能覆盖新会话', async () => {
  const wrapper = await open();
  let finish!: (data: typeof status) => void;
  api.changeUsername.mockReturnValue(
    new Promise<typeof status>((resolve) => {
      finish = resolve;
    }),
  );
  await wrapper.get('input').setValue('updated');
  await wrapper.get('#ok').trigger('click');
  Object.assign(userInfo, { id: '2', accountUsername: 'second' });
  finish({
    ...status,
    accountUsername: 'updated',
    remainingChanges: 1,
  });
  await flushPromises();
  expect(userInfo.accountUsername).toBe('second');
  expect(wrapper.find('input').exists()).toBe(false);
});
