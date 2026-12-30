import type { UserThirdPartyAccountVO } from '#/api/payload';

import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';

import { Popconfirm } from 'ant-design-vue';
import { afterEach, expect, it, vi } from 'vitest';

import UserBind from './user-bind.vue';

const bindings = vi.hoisted(() => ({
  add: vi.fn(),
  delete: vi.fn(),
  list: vi.fn(),
  update: vi.fn(),
  verify: vi.fn(),
}));

vi.mock('#/api/core/user-bind', () => ({
  addUserBindApi: bindings.add,
  deleteUserBindApi: bindings.delete,
  getManagedUserBindListApi: bindings.list,
  updateUserBindApi: bindings.update,
  verifyUserBindApi: bindings.verify,
}));
vi.mock('#/components/app-modal', () => ({
  AppModal: {
    emits: ['ok'],
    props: ['open'],
    template: `<div v-if="open"><button data-test="save" @click="$emit('ok')" /></div>`,
  },
}));
vi.mock('@vben/common-ui', () => ({ VbenIcon: { template: '<i />' } }));

enableAutoUnmount(afterEach);

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

it('保存后保留原列表，响应乱序时不会恢复已删除的绑定', async () => {
  const github = {
    id: '9007199254740993',
    platform: 'github',
    enabled: false,
    platformUsername: '旧账号',
  };
  const leetcode = {
    id: '9007199254740995',
    platform: 'leetcode',
    enabled: true,
    platformUsername: '将解绑的账号',
  };
  const updated = { ...github, platformUsername: '新账号' };
  const beforeDelete = deferred<UserThirdPartyAccountVO[]>();
  const afterDelete = deferred<UserThirdPartyAccountVO[]>();
  bindings.list
    .mockResolvedValueOnce([github, leetcode])
    .mockReturnValueOnce(beforeDelete.promise)
    .mockReturnValueOnce(afterDelete.promise);
  bindings.update.mockResolvedValue(true);
  bindings.delete.mockResolvedValue(true);

  const wrapper = mount(UserBind);
  await flushPromises();
  await wrapper.get('[aria-label="编辑GitHub绑定"]').trigger('click');
  await wrapper.get('[data-test="save"]').trigger('click');
  await flushPromises();

  expect(bindings.update).toHaveBeenCalledWith(
    expect.objectContaining({ id: github.id }),
  );
  expect(wrapper.find('[aria-label="更新账号绑定"]').exists()).toBe(true);
  expect(wrapper.find('[aria-label="加载账号绑定"]').exists()).toBe(false);
  expect(wrapper.text()).toContain('旧账号');
  expect(wrapper.text()).toContain('已停用');
  expect(wrapper.text()).toContain('将解绑的账号');

  wrapper.findAllComponents(Popconfirm)[1]!.vm.$emit('confirm');
  await flushPromises();
  expect(bindings.delete).toHaveBeenCalledWith(leetcode.id);
  expect(wrapper.text()).not.toContain('将解绑的账号');
  expect(bindings.list).toHaveBeenCalledTimes(3);

  afterDelete.resolve([updated]);
  await flushPromises();
  beforeDelete.resolve([updated, leetcode]);
  await flushPromises();
  expect(wrapper.text()).toContain('新账号');
  expect(wrapper.text()).not.toContain('将解绑的账号');
});
