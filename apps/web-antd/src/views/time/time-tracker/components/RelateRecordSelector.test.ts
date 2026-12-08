import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';

import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { clearImageCache } from '#/utils/file';

import RelateRecordSelector from './RelateRecordSelector.vue';

const { pageList } = vi.hoisted(() => ({ pageList: vi.fn() }));

vi.mock('#/api/readRecord', () => ({ ReadRecordApi: { pageList } }));
vi.mock('#/api/movie', () => ({ MovieApi: { pageList } }));
vi.mock('#/components/app-modal', () => ({
  AppModal: {
    props: ['open'],
    template: '<div v-if="open"><slot /></div>',
  },
}));
vi.mock('@vben/stores', () => ({
  useAccessStore: () => ({ accessToken: 'fixture-token' }),
}));

enableAutoUnmount(afterEach);
beforeEach(() => vi.stubEnv('VITE_GLOB_API_URL', '/api'));
afterEach(() => {
  clearImageCache();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it.each([
  { relateType: 1, fileId: null },
  { relateType: 2, fileId: '6da4db50-aec4-4ded-b776-0d71567e3584' },
])(
  '候选和已选记录都能加载共享封面，关联类型 $relateType',
  async ({ fileId, relateType }) => {
    const coverImgUrl = '/creative-works/9007199254740993/cover';
    const record = {
      id: '9007199254740994',
      title: '模拟记录',
      status: 'in_progress',
    };
    pageList.mockResolvedValue({
      items: [
        { ...record, coverImgUrl, fileId },
        { id: '9007199254740995', title: '无封面记录', status: 'in_progress' },
      ],
      total: 2,
    });
    const fetchImage = vi.fn((url: string) =>
      Promise.resolve(
        url === `/api${coverImgUrl}`
          ? new Response(new Blob(['cover'], { type: 'image/png' }))
          : new Response(null, { status: 404 }),
      ),
    );
    vi.stubGlobal('fetch', fetchImage);
    vi.stubGlobal(
      'Image',
      class {
        src = '';
        decode() {
          return Promise.resolve();
        }
      },
    );
    const wrapper = mount(RelateRecordSelector, {
      props: { relateType },
      global: { stubs: ['Empty', 'Input', 'Switch', 'Tag'] },
    });

    await wrapper.get('.empty-select button').trigger('click');
    await flushPromises();

    expect(fetchImage.mock.calls.map(([url]) => url)).toEqual(
      fileId
        ? [`/api/file/preview/${fileId}`, `/api${coverImgUrl}`]
        : [`/api${coverImgUrl}`],
    );
    expect(fetchImage).toHaveBeenLastCalledWith(
      `/api${coverImgUrl}`,
      expect.objectContaining({
        headers: { Authorization: 'Bearer fixture-token' },
        redirect: 'error',
      }),
    );
    const candidate = wrapper.get('[aria-label="模拟记录，在看"]');
    const imageUrl = candidate.get('img').attributes('src');
    expect(imageUrl).toMatch(/^blob:/);
    const missing = wrapper.get('[aria-label="无封面记录，在看"]');
    expect(missing.find('img').exists()).toBe(false);
    expect(missing.text()).toContain('无封面记录');

    await candidate.trigger('click');
    await flushPromises();

    expect(wrapper.get('.selected-card img').attributes('src')).toBe(imageUrl);
    expect(wrapper.emitted('update:relateId')).toEqual([[record.id]]);
  },
);
