import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import MovieForm from './movie/form-drawer.vue';
import ReadForm from './read-record/form-drawer.vue';

const mocks = vi.hoisted(() => ({
  image: vi.fn(),
  parseDouban: vi.fn(),
  update: vi.fn(),
}));

vi.mock('#/api/movie', () => ({ MovieApi: mocks }));
vi.mock('#/api/readRecord', () => ({ ReadRecordApi: mocks }));
vi.mock('#/api/rankings', () => ({ retryWorkCover: vi.fn() }));
vi.mock('#/utils/file', () => ({ fetchAuthImageUrl: mocks.image }));
vi.mock('@vben/icons', () => ({ IconifyIcon: { template: '<i />' } }));
vi.mock('#/adapter/form', () => ({
  useAppForm() {
    const fields = {};
    return [
      { template: '<div />' },
      {
        setValues: (values: object) => Object.assign(fields, values),
        getValues: () => ({ ...fields }),
        validate: () => ({ valid: true }),
      },
    ];
  },
}));
vi.mock('#/components/app-modal', () => ({
  AppModalDelete: { template: '<div />' },
  AppModalFooter: {
    template: '<button data-save @click="$emit(\'confirm\')">保存</button>',
  },
}));
vi.mock('ant-design-vue', () => ({
  Button: { template: '<button data-parse><slot /></button>' },
  Input: { template: '<input />' },
  message: { success: vi.fn() },
  Tooltip: { template: '<div />' },
  Upload: { template: '<div><slot /></div>' },
}));

const remove = '[aria-label="移除自定义封面"]';
const shared = '/creative-works/123/cover';
const custom = '6256d79c-07ba-499c-82f6-000000000001';
const values = { id: '9007199254740993', url: 'https://example.com/item' };

beforeEach(() => {
  vi.clearAllMocks();
  mocks.image.mockImplementation(async (file, fallback) => file || fallback);
});

describe.each([
  ['阅读', ReadForm],
  ['观影', MovieForm],
] as const)('%s 编辑封面', (_, component) => {
  it.each([null, shared])('无自定义封面时不提供移除操作，保存不回写 %s', async (coverImgUrl) => {
    const wrapper = mount(component, { props: { values: { ...values, coverImgUrl } } });
    await flushPromises();
    expect(wrapper.find(remove).exists()).toBe(false);
    await wrapper.get('[data-save]').trigger('click');
    await flushPromises();
    expect(mocks.update).toHaveBeenCalledWith({ id: values.id });
    wrapper.unmount();
  });

  it('移除后保留作品预览，再次解析不会重新绑定旧附件', async () => {
    const original = { ...values, fileId: custom, coverImgUrl: shared };
    mocks.parseDouban.mockResolvedValueOnce(original);
    const wrapper = mount(component, { props: { values: original } });
    await flushPromises();
    expect(wrapper.get('img').attributes('src')).toBe(custom);
    await wrapper.get(remove).trigger('click');
    await flushPromises();
    expect(mocks.update).not.toHaveBeenCalled();
    expect(wrapper.get('img').attributes('src')).toBe(shared);
    await wrapper.get('[data-parse]').trigger('click');
    await flushPromises();
    expect(mocks.parseDouban).toHaveBeenCalledWith(values.url);
    expect(wrapper.find(remove).exists()).toBe(false);
    await wrapper.get('[data-save]').trigger('click');
    await flushPromises();
    expect(mocks.update).toHaveBeenCalledWith({ id: values.id, fileId: null });
    wrapper.unmount();
  });

  it('移除不依赖加载成功，晚到的预览不会恢复已移除的图片', async () => {
    let resolve!: (url: string) => void;
    mocks.image.mockImplementationOnce(() => new Promise<string>((done) => {
      resolve = done;
    }));
    const wrapper = mount(component, {
      props: { values: { ...values, fileId: custom } },
    });
    await flushPromises();
    await wrapper.get(remove).trigger('click');
    resolve(custom);
    await flushPromises();
    expect(wrapper.find('img').exists()).toBe(false);
    expect(wrapper.find(remove).exists()).toBe(false);
    wrapper.unmount();
  });
});
