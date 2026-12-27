import { reactive } from 'vue';

import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import PasswordModal from './PasswordModal.vue';

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  encrypt: vi.fn(),
}));
const store = reactive({ epoch: 0, masterKey: {}, checkTimeout: () => false });
vi.mock('#/store/password-vault', () => ({
  usePasswordVaultStore: () => store,
}));
vi.mock('#/api/core/password-manager', () => ({
  getPasswordApi: mocks.get,
  getCategoriesApi: async () => [],
  createPasswordApi: mocks.create,
  updatePasswordApi: mocks.update,
}));
vi.mock('#/utils/crypto', () => ({
  decryptText: async (value: string) => value.slice(7),
  encryptText: mocks.encrypt,
  generateSalt: () => 'mock-salt',
}));
vi.mock('#/components/app-modal', () => ({
  AppModal: {
    props: ['open'],
    emits: ['ok'],
    template:
      '<div v-if="open"><slot/><button data-submit @click="$emit(\'ok\')"/></div>',
  },
}));
vi.mock('#/components/MaskedPasswordInput.vue', () => ({
  default: {
    props: ['value'],
    emits: ['update:value'],
    template:
      '<input data-secret :value="value" @input="$emit(\'update:value\', $event.target.value)"/>',
  },
}));
vi.mock('ant-design-vue', () => {
  const wrapper = { template: '<div><slot/></div>' };
  const field = {
    props: ['value'],
    emits: ['update:value'],
    template:
      '<input :value="value" @input="$emit(\'update:value\', $event.target.value)"/>',
  };
  return {
    AutoComplete: field,
    Button: wrapper,
    Form: wrapper,
    FormItem: wrapper,
    Input: { ...field, TextArea: field },
    Spin: wrapper,
    Switch: { template: '<div />' },
    message: { error: vi.fn(), warning: vi.fn() },
  };
});

const row = {
  id: '9223372036854775807',
  title: 'fixture',
  username: 'name',
  salt: 'fixture-salt',
  password: 'cipher:secret',
  remark: 'cipher:note',
  favorite: true,
};
enableAutoUnmount(afterEach);
beforeEach(() => {
  vi.resetAllMocks();
  mocks.get.mockResolvedValue(row);
  mocks.encrypt.mockImplementation(async (value: string) => 'new:' + value);
});

async function editor(id?: string) {
  const wrapper = mount(PasswordModal);
  await wrapper.vm.openModal(id);
  return {
    wrapper,
    submit: async () => {
      await wrapper.get('[data-submit]').trigger('click');
      await flushPromises();
    },
  };
}

it('只改标题不加密、不提交密文、原账号或收藏，未修改不请求', async () => {
  const first = await editor(row.id);
  await first.submit();
  expect(mocks.update).not.toHaveBeenCalled();
  const { wrapper, submit } = await editor(row.id);
  await wrapper.get('[placeholder="如：GitHub"]').setValue('updated');
  await submit();
  expect(mocks.update).toHaveBeenCalledExactlyOnceWith(row.id, {
    title: 'updated',
  });
  expect(mocks.encrypt).not.toHaveBeenCalled();
});

it('更换密码并清空备注携带原密文，冲突保留输入，重试复用同一请求', async () => {
  const { wrapper, submit } = await editor(row.id);
  await wrapper.get('[data-secret]').setValue('changed');
  await wrapper.get('[placeholder="可选备注信息"]').setValue('');
  mocks.update.mockRejectedValueOnce(new Error('冲突'));
  await submit();
  expect(wrapper.get<HTMLInputElement>('[data-secret]').element.value).toBe(
    'changed',
  );
  await submit();
  const patch = {
    password: 'new:changed',
    previousPassword: row.password,
    previousRemark: row.remark,
    remark: null,
    salt: row.salt,
  };
  expect(mocks.update.mock.calls).toEqual([
    [row.id, patch],
    [row.id, patch],
  ]);
  expect(mocks.encrypt).toHaveBeenCalledTimes(1);
});

it('新增备注显式发送原空值，清空账号，省略未动密码', async () => {
  mocks.get.mockResolvedValueOnce({ ...row, remark: undefined });
  const { wrapper, submit } = await editor(row.id);
  await wrapper.get('[placeholder="请输入账号"]').setValue('');
  await wrapper.get('[placeholder="可选备注信息"]').setValue('added');
  await submit();
  expect(mocks.update).toHaveBeenCalledExactlyOnceWith(row.id, {
    username: null,
    previousRemark: null,
    remark: 'new:added',
    salt: row.salt,
  });
});

it('锁定后丢弃迟到的加密结果，关闭编辑弹窗', async () => {
  const { wrapper, submit } = await editor(row.id);
  let finish!: (value: string) => void;
  mocks.encrypt.mockReturnValueOnce(
    new Promise<string>((done) => {
      finish = done;
    }),
  );
  await wrapper.get('[data-secret]').setValue('changed');
  await submit();
  store.epoch++;
  finish('late');
  await flushPromises();
  expect(wrapper.find('[data-secret]').exists()).toBe(false);
  expect(mocks.update).not.toHaveBeenCalled();
});

it('新增丢失回执时重发原密文，不携带编辑条件', async () => {
  const { wrapper, submit } = await editor();
  await wrapper.get('[placeholder="如：GitHub"]').setValue('new');
  await wrapper.get('[data-secret]').setValue('secret');
  mocks.create.mockRejectedValueOnce(new Error('offline'));
  await submit();
  await submit();
  const data = {
    title: 'new',
    username: null,
    website: null,
    category: '其他',
    favorite: false,
    password: 'new:secret',
    remark: null,
    salt: 'mock-salt',
  };
  expect(mocks.create.mock.calls).toEqual([[data], [data]]);
  expect(mocks.encrypt).toHaveBeenCalledTimes(1);
});
