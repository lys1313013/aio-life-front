import { enableAutoUnmount, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import FormModal from './form-modal.vue';

const mocks = vi.hoisted(() => ({
  put: vi.fn(),
  post: vi.fn(),
  close: vi.fn(),
  row: {} as Record<string, string>,
  values: {} as Record<string, string>,
  modal: {} as {
    onConfirm: () => Promise<void>;
    onOpenChange: (open: boolean) => void;
  },
}));

vi.mock('#/api/request', () => ({
  requestClient: { put: mocks.put, post: mocks.post },
}));
vi.mock('ant-design-vue', () => ({ message: { success: vi.fn() } }));
vi.mock('#/adapter/form', () => ({
  z: { string: () => ({ refine: vi.fn() }) },
  useAppForm: () => [
    { template: '<div />' },
    {
      getValues: () => mocks.values,
      resetForm: () => {
        mocks.values = {};
      },
      setValues: (values: object) => Object.assign(mocks.values, values),
      validate: () => ({ valid: true }),
    },
  ],
}));
vi.mock('#/adapter/modal', () => ({
  useVbenModal: (options: typeof mocks.modal) => {
    mocks.modal = options;
    return [
      { template: '<div><slot /></div>' },
      {
        getData: () => ({ values: mocks.row }),
        close: mocks.close,
        lock: vi.fn(),
        unlock: vi.fn(),
      },
    ];
  },
}));

const id = '9007199254740995';
enableAutoUnmount(afterEach);
beforeEach(() => {
  vi.clearAllMocks();
  mocks.row = {
    id,
    username: 'account',
    nickname: '旧昵称',
    role: 'admin',
    email: 'user@example.test',
  };
  mount(FormModal);
  mocks.modal.onOpenChange(true);
});

describe('管理员修改用户', () => {
  it('仅改昵称时保留其他窗口后来修改的角色和登录名', async () => {
    mocks.row.role = 'user';
    mocks.row.username = 'other';
    mocks.values.nickname = '新昵称';
    await mocks.modal.onConfirm();
    expect(mocks.put).toHaveBeenCalledExactlyOnceWith('/user-center', {
      id,
      nickname: '新昵称',
    });
    expect(mocks.post).not.toHaveBeenCalled();
  });

  it('明确修改角色和清除邮箱时提交对应字段', async () => {
    mocks.values.role = 'user';
    mocks.values.email = '  ';
    await mocks.modal.onConfirm();
    expect(mocks.put).toHaveBeenCalledExactlyOnceWith('/user-center', {
      id,
      role: 'user',
      email: null,
    });
  });

  it('未改动时直接关闭并保留新增流程', async () => {
    await mocks.modal.onConfirm();
    expect(mocks.put).not.toHaveBeenCalled();
    expect(mocks.close).toHaveBeenCalledOnce();
    mocks.row = {};
    mocks.modal.onOpenChange(true);
    mocks.values = {
      username: 'created',
      nickname: '新用户',
      password: 'fixture-password',
      role: 'user',
    };
    await mocks.modal.onConfirm();
    expect(mocks.post).toHaveBeenCalledExactlyOnceWith(
      '/user-center',
      mocks.values,
    );
  });
});
