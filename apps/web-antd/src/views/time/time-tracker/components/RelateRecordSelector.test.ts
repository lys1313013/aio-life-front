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

it('短页可续载，失败只重试原页，去重并在空页停止', async () => {
  const first = {
    id: '9007199254740993',
    title: '旧书',
    status: 'in_progress',
  };
  const second = { ...first, id: '9007199254740994', title: '新书' };
  pageList
    .mockReset()
    .mockResolvedValueOnce({ items: [first], total: null })
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce({ items: [first, second, second], total: null })
    .mockResolvedValueOnce({ items: [], total: null });
  const wrapper = mount(RelateRecordSelector, {
    props: { relateType: 1 },
    global: { stubs: ['Empty', 'Input', 'Switch', 'Tag'] },
  });
  await wrapper.get('.empty-select button').trigger('click');
  await flushPromises();
  const grid = wrapper.get('.record-grid');
  await grid.trigger('scroll');
  await flushPromises();
  expect(wrapper.findAll('.record-card')).toHaveLength(1);
  await grid.trigger('scroll');
  expect(pageList).toHaveBeenCalledTimes(2);
  await wrapper.get('[role="alert"] button').trigger('click');
  await flushPromises();
  expect(wrapper.findAll('.record-card')).toHaveLength(2);
  await grid.trigger('scroll');
  await flushPromises();
  await grid.trigger('scroll');
  expect(pageList.mock.calls.map(([arg]) => arg.page)).toEqual([1, 2, 2, 3]);
  expect(wrapper.find('[aria-label="已加载全部"]').exists()).toBe(true);
});

it('新搜索在防抖期间就作废旧页，首屏失败重试保持搜索条件', async () => {
  let finish!: (value: unknown) => void;
  pageList
    .mockReset()
    .mockReturnValueOnce(
      new Promise((resolve) => {
        finish = resolve;
      }),
    )
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce({ items: [], total: 0 });
  const wrapper = mount(RelateRecordSelector, {
    props: { relateType: 2 },
    global: { stubs: ['Empty', 'Switch', 'Tag'] },
  });
  await wrapper.get('.empty-select button').trigger('click');
  vi.useFakeTimers();
  try {
    await wrapper.get('input').setValue('新条件');
    finish({ items: [{ id: '1', title: '旧电影' }], total: 1 });
    await vi.advanceTimersByTimeAsync(0);
    expect(wrapper.find('.record-card').exists()).toBe(false);
    expect(wrapper.find('[aria-label="正在加载关联记录"]').exists()).toBe(true);
    await vi.advanceTimersByTimeAsync(350);
    await wrapper.get('[role="alert"] button').trigger('click');
    await vi.advanceTimersByTimeAsync(0);
    expect(pageList.mock.calls.map(([arg]) => [arg.page, arg.title])).toEqual([
      [1, undefined],
      [1, '新条件'],
      [1, '新条件'],
    ]);
    expect(wrapper.find('[role="alert"]').exists()).toBe(false);
  } finally {
    vi.useRealTimers();
  }
});
