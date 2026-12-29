import { flushPromises, shallowMount } from '@vue/test-utils';
import { reactive } from 'vue';

import { afterEach, expect, it, vi } from 'vitest';

import Page from './index.vue';

const route = reactive({ path: '/household', query: { edit: '' } });
const getItem = vi.fn();
const replace = vi.fn();
const current = { id: '9007199254740993123', name: '毛巾', status: 0 };
const older = { id: '9007199254740993122', name: '牙刷', status: 1 };
vi.mock('vue-router', () => ({
  onBeforeRouteLeave: vi.fn(),
  onBeforeRouteUpdate: vi.fn(),
  useRoute: () => route,
  useRouter: () => ({ replace }),
}));
vi.mock('@vben/stores', () => ({ getTabKey: vi.fn() }));
vi.mock('#/api/request', () => ({ requestClient: {} }));
vi.mock('#/api/core/common', () => ({}));
vi.mock('#/api/core/household', () => ({
  getItem: (id: string) => getItem(id),
  listItems: async () => ({ items: [current], total: 30 }),
}));
vi.mock('#/api/core/userDictType', () => ({
  getByDictType: async () => ({ dictDetailList: [] }),
}));
vi.mock('#/components/AuthImage.vue', () => ({ default: {} }));
vi.mock('#/components/global-float-btn/index.vue', () => ({ default: {} }));
vi.mock('#/components/ImageUpload.vue', () => ({ default: {} }));

async function openLink(id: string) {
  route.query.edit = id;
  const wrapper = shallowMount(Page, {
    global: {
      renderStubDefaultSlot: true,
      stubs: {
        ItemOrderButton: { template: '<div />' },
        AInput: { props: ['value'], template: '<input :value="value" />' },
        AInputNumber: { template: '<div />' },
        AInputSearch: { template: '<div />' },
        APopconfirm: { template: '<div />' },
        ASelect: { template: '<div />' },
        ATreeSelect: { template: '<div />' },
      },
    },
  });
  await flushPromises();
  return wrapper;
}

afterEach(() => {
  vi.resetAllMocks();
});

it('从插件直达当前页以外的记录，保留完整字符串编号', async () => {
  getItem.mockResolvedValueOnce(older);
  const wrapper = await openLink(older.id);
  try {
    expect(getItem).toHaveBeenCalledWith(older.id);
    expect(
      wrapper.get<HTMLInputElement>('section[aria-label="编辑"] input').element
        .value,
    ).toBe(older.name);
    expect(replace).not.toHaveBeenCalled();
  } finally {
    wrapper.unmount();
  }
});

it('切回当前页的用品时，旧请求完成不会替换新表单', async () => {
  let resolve!: (row: typeof older) => void;
  getItem.mockReturnValueOnce(
    new Promise((done) => {
      resolve = done;
    }),
  );
  const wrapper = await openLink(older.id);
  try {
    expect(wrapper.find('[aria-label="正在加载生活用品"]').exists()).toBe(true);
    route.query.edit = current.id;
    await flushPromises();
    resolve(older);
    await flushPromises();
    expect(getItem).toHaveBeenCalledTimes(1);
    expect(
      wrapper.get<HTMLInputElement>('section[aria-label="编辑"] input').element
        .value,
    ).toBe(current.name);
  } finally {
    wrapper.unmount();
  }
});

it('已删除或无权读取的旧记录返回列表，不生成空白新增表单', async () => {
  getItem.mockRejectedValueOnce(new Error('生活用品不存在或无权操作'));
  const wrapper = await openLink(older.id);
  try {
    expect(replace).toHaveBeenCalledWith({ path: '/household' });
    expect(wrapper.find('section[aria-label="新增"]').exists()).toBe(false);
    expect(wrapper.find('section[aria-label="编辑"]').exists()).toBe(false);
  } finally {
    wrapper.unmount();
  }
});
