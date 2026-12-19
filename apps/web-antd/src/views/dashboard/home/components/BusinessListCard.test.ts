import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { rememberErrorStatus } from '#/api/request-error';

import BusinessListCard from './BusinessListCard.vue';

vi.mock('@vben/common-ui', () => ({ VbenIcon: { template: '<i />' } }));
vi.mock('ant-design-vue', () => ({
  Dropdown: { template: '<div><slot /><slot name="overlay" /></div>' },
  Menu: { template: '<div><slot /></div>' },
  MenuItem: { template: '<button><slot /></button>' },
}));
vi.mock('./BusinessCardCover.vue', () => ({
  default: { template: '<span />' },
}));
enableAutoUnmount(afterEach);
const row = (id: string) => ({
  id,
  title: `记录 ${id}`,
  subtitle: '在读',
  record: {},
});
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}
function create(fetchPage: ReturnType<typeof vi.fn>) {
  return mount(BusinessListCard, {
    props: { title: '阅读', icon: 'book', fetchPage },
  });
}
function scrollArea(wrapper: ReturnType<typeof create>) {
  const area = wrapper.get('.overflow-y-auto');
  Object.defineProperties(area.element, {
    scrollHeight: { configurable: true, value: 300 },
    clientHeight: { configurable: true, value: 200 },
    scrollTop: { configurable: true, value: 100 },
  });
  return area;
}

describe('业务首页卡片请求与滚动', () => {
  it('首次错误可重试，成功空列表隐藏；失败不能当空数据', async () => {
    const fetchPage = vi
      .fn()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue({ items: [], hasMore: false });
    const wrapper = create(fetchPage);
    await flushPromises();
    expect(wrapper.find('section').exists()).toBe(true);
    await wrapper.get('[aria-label="阅读加载失败，重试"]').trigger('click');
    await flushPromises();
    expect(fetchPage.mock.calls.map((call) => call[0])).toEqual([1, 1]);
    expect(wrapper.find('section').exists()).toBe(false);
  });

  it('触底分页去重，失败保留记录并重试原页，空页停止', async () => {
    const pending = deferred<{
      hasMore: boolean;
      items: ReturnType<typeof row>[];
    }>();
    const fetchPage = vi
      .fn()
      .mockReturnValueOnce(pending.promise)
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce({ items: [row('1'), row('2')], hasMore: true })
      .mockResolvedValue({ items: [], hasMore: true });
    const wrapper = create(fetchPage);
    const area = scrollArea(wrapper);
    pending.resolve({ items: [row('1')], hasMore: true });
    await flushPromises();
    await area.trigger('scroll');
    await area.trigger('scroll');
    await flushPromises();
    expect(fetchPage.mock.calls.map((call) => call[0])).toEqual([1, 2]);
    expect(wrapper.text()).toContain('记录 1');
    await wrapper.get('[aria-label="阅读加载失败，重试"]').trigger('click');
    await flushPromises();
    expect(fetchPage.mock.calls.map((call) => call[0])).toEqual([1, 2, 2]);
    expect(wrapper.findAll('.line-clamp-2')).toHaveLength(2);
    await area.trigger('scroll');
    await flushPromises();
    await area.trigger('scroll');
    expect(fetchPage.mock.calls.map((call) => call[0])).toEqual([1, 2, 2, 3]);
  });

  it('短暂切到后台后保留已经加载的后续页', async () => {
    const fetchPage = vi
      .fn()
      .mockResolvedValueOnce({ items: [row('1')], hasMore: true })
      .mockResolvedValueOnce({ items: [row('2')], hasMore: false });
    const wrapper = create(fetchPage);
    const area = scrollArea(wrapper);
    await flushPromises();
    await area.trigger('scroll');
    await flushPromises();

    const visibility = vi.spyOn(document, 'visibilityState', 'get');
    try {
      visibility.mockReturnValue('hidden');
      document.dispatchEvent(new Event('visibilitychange'));
      visibility.mockReturnValue('visible');
      document.dispatchEvent(new Event('visibilitychange'));
      await flushPromises();

      expect(fetchPage.mock.calls.map(([page]) => page)).toEqual([1, 2]);
      expect(wrapper.text()).toContain('记录 1');
      expect(wrapper.text()).toContain('记录 2');
    } finally {
      visibility.mockRestore();
    }
  });

  it('刷新后的旧请求不得覆盖新内容；锁定清除内容且不继续请求', async () => {
    const stale = deferred<{
      hasMore: boolean;
      items: ReturnType<typeof row>[];
    }>();
    const fetchPage = vi
      .fn()
      .mockReturnValueOnce(stale.promise)
      .mockResolvedValue({ items: [row('new')], hasMore: false });
    const wrapper = create(fetchPage);
    await wrapper.vm.reload();
    stale.resolve({ items: [row('old')], hasMore: false });
    await flushPromises();
    expect(wrapper.text()).toContain('记录 new');
    expect(wrapper.text()).not.toContain('记录 old');
    await wrapper.setProps({ locked: true });
    expect(wrapper.text()).not.toContain('记录 new');
    await wrapper.vm.reload();
    expect(fetchPage).toHaveBeenCalledTimes(2);
    await wrapper.setProps({ locked: false });
    await flushPromises();
    expect(fetchPage).toHaveBeenCalledTimes(3);
  });

  it('刷新失败保留旧数据，内容编辑与新增动作各自触发', async () => {
    const fetchPage = vi
      .fn()
      .mockResolvedValueOnce({ items: [row('1')], hasMore: false })
      .mockRejectedValueOnce(new Error('offline'));
    const wrapper = create(fetchPage);
    await flushPromises();
    await wrapper.get('.line-clamp-2').trigger('click');
    expect(wrapper.emitted('edit')?.[0]).toEqual([row('1')]);
    await wrapper.get('[aria-label="新增阅读"]').trigger('click');
    expect(wrapper.emitted('add')).toHaveLength(1);
    await wrapper.get('[aria-label="刷新阅读"]').trigger('click');
    await flushPromises();
    expect(wrapper.text()).toContain('记录 1');
    expect(wrapper.find('[aria-label="阅读加载失败，重试"]').exists()).toBe(
      true,
    );
    expect(wrapper.get('section').attributes('style')).toContain(
      'max-height: 280px',
    );
  });
  it('顶部空白刷新去重；标题和新增不会刷新卡片', async () => {
    const pending = deferred<{
      hasMore: boolean;
      items: ReturnType<typeof row>[];
    }>();
    const fetchPage = vi
      .fn()
      .mockResolvedValueOnce({ items: [row('1')], hasMore: false })
      .mockReturnValueOnce(pending.promise);
    const wrapper = create(fetchPage);
    await flushPromises();
    await wrapper.get('header button:not([aria-label])').trigger('click');
    await wrapper.get('[aria-label="新增阅读"]').trigger('click');
    expect(wrapper.emitted('navigate')).toHaveLength(1);
    expect(wrapper.emitted('add')).toHaveLength(1);
    expect(fetchPage).toHaveBeenCalledTimes(1);
    const refresh = wrapper.get('[aria-label="刷新阅读"]');
    expect(refresh.text()).toBe('');
    expect(refresh.find('i, svg').exists()).toBe(false);
    await refresh.trigger('click');
    await refresh.trigger('click');
    expect(refresh.attributes('disabled')).toBeDefined();
    expect(wrapper.text()).toContain('记录 1');
    expect(fetchPage).toHaveBeenCalledTimes(2);
    pending.resolve({ items: [row('2')], hasMore: false });
    await flushPromises();
    expect(refresh.attributes('disabled')).toBeUndefined();
    expect(wrapper.text()).toContain('记录 2');
  });
  it('排序中的刷新以新查询为准，旧排序响应不能覆盖新内容', async () => {
    const mutation = deferred<void>();
    const fetchPage = vi
      .fn()
      .mockResolvedValueOnce({ items: [row('1'), row('2')], hasMore: false })
      .mockResolvedValue({ items: [row('3')], hasMore: false });
    const reorder = vi.fn().mockReturnValue(mutation.promise);
    const wrapper = mount(BusinessListCard, {
      props: {
        title: '目标',
        icon: 'target',
        dragOrder: true,
        fetchPage,
        reorder,
        unpin: vi.fn(),
      },
    });
    await flushPromises();
    expect(wrapper.find('[aria-label="记录 1操作"]').exists()).toBe(false);
    await wrapper
      .get('[aria-label="编辑记录 1"]')
      .trigger('keydown', { key: 'ArrowDown', altKey: true });
    expect(reorder).toHaveBeenCalledWith(['2', '1']);
    await wrapper.vm.reload();
    mutation.resolve();
    await flushPromises();
    expect(wrapper.text()).toContain('记录 3');
    expect(wrapper.text()).not.toContain('记录 1');
  });
  it('服务端二级锁拒绝立即清除已有内容，通知父组件保持锁态', async () => {
    const fetchPage = vi
      .fn()
      .mockResolvedValueOnce({ items: [row('private')], hasMore: false })
      .mockRejectedValue({ code: 2001, data: { menuPath: '/record' } });
    const wrapper = create(fetchPage);
    await flushPromises();
    await wrapper.vm.reload();
    expect(wrapper.text()).not.toContain('记录 private');
    expect(wrapper.emitted('access-denied')).toEqual([['/record']]);
  });
  it('续页被拒后清空旧记录，从第一页重试', async () => {
    const failure = { code: 100_400, data: null };
    rememberErrorStatus(failure, 403);
    const fetchPage = vi
      .fn()
      .mockResolvedValueOnce({ items: [row('private')], hasMore: true })
      .mockRejectedValueOnce(failure)
      .mockResolvedValueOnce({ items: [row('new')], hasMore: false });
    const wrapper = create(fetchPage);
    const area = scrollArea(wrapper);
    await flushPromises();
    await area.trigger('scroll');
    await flushPromises();
    expect(wrapper.text()).not.toContain('记录 private');
    expect(wrapper.emitted('access-denied')).toBeUndefined();
    await wrapper.get('[aria-label="阅读加载失败，重试"]').trigger('click');
    await flushPromises();
    expect(fetchPage.mock.calls.map(([page]) => page)).toEqual([1, 2, 1]);
    expect(wrapper.text()).toContain('记录 new');
  });
  it('紧凑列表保留全部记录，点条目编辑且触底继续分页', async () => {
    const rows = ['1', '2', '3', '4'].map((id) => ({
      ...row(id),
      media: true,
    }));
    const fetchPage = vi
      .fn()
      .mockResolvedValueOnce({ items: rows, hasMore: true })
      .mockResolvedValue({
        items: [{ ...row('5'), media: true }],
        hasMore: false,
      });
    const wrapper = mount(BusinessListCard, {
      props: { title: '阅读', icon: 'book', media: true, fetchPage },
    });
    const area = scrollArea(wrapper);
    await flushPromises();
    expect(wrapper.findAll('button[aria-label^="编辑"]')).toHaveLength(4);
    await wrapper.get('[aria-label="编辑记录 2"]').trigger('click');
    expect(wrapper.emitted('edit')?.[0]).toEqual([rows[1]]);
    await area.trigger('scroll');
    await flushPromises();
    expect(fetchPage.mock.calls.map((call) => call[0])).toEqual([1, 2]);
    expect(wrapper.findAll('button[aria-label^="编辑"]')).toHaveLength(5);
  });
  it('首屏使用骨架，刷新保留内容且不追加占位，分页只在底部占位', async () => {
    type Page = { hasMore: boolean; items: ReturnType<typeof row>[] };
    const initial = deferred<Page>();
    const refresh = deferred<Page>();
    const more = deferred<Page>();
    const fetchPage = vi
      .fn()
      .mockReturnValueOnce(initial.promise)
      .mockReturnValueOnce(refresh.promise)
      .mockReturnValueOnce(more.promise);
    const wrapper = create(fetchPage);
    const area = scrollArea(wrapper);
    await flushPromises();
    expect(wrapper.find('[role="status"][aria-label="加载中"]').exists()).toBe(
      true,
    );
    expect(wrapper.find('.card-header-progress').exists()).toBe(false);
    expect(wrapper.find('.animate-spin').exists()).toBe(false);
    initial.resolve({ items: [row('1')], hasMore: true });
    await flushPromises();
    await wrapper.get('[aria-label="刷新阅读"]').trigger('click');
    expect(wrapper.text()).toContain('记录 1');
    expect(wrapper.find('[aria-label="正在刷新"]').exists()).toBe(true);
    expect(wrapper.find('[aria-label="加载中"]').exists()).toBe(false);
    expect(wrapper.find('[aria-label="加载更多"]').exists()).toBe(false);
    refresh.resolve({ items: [row('2')], hasMore: true });
    await flushPromises();
    expect(wrapper.find('[aria-label="正在刷新"]').exists()).toBe(false);
    await area.trigger('scroll');
    expect(wrapper.text()).toContain('记录 2');
    expect(wrapper.find('[aria-label="加载更多"]').exists()).toBe(true);
    expect(wrapper.find('[aria-label="正在刷新"]').exists()).toBe(false);
    more.resolve({ items: [row('3')], hasMore: false });
    await flushPromises();
    expect(wrapper.find('[aria-label="加载更多"]').exists()).toBe(false);
    expect(wrapper.text()).toContain('记录 3');
  });
});

describe('阅读双排书架', () => {
  it.each([true, false])(
    '隐藏空分组且仅保留封面，仍可通过可访问名称编辑：%s',
    async (inProgress) => {
      const wrapper = mount(BusinessListCard, {
        props: {
          title: '阅读',
          icon: 'book',
          media: true,
          readingShelves: true,
          fetchPage: vi.fn().mockResolvedValue({
            items: [{ ...row('1'), inProgress }],
            hasMore: false,
          }),
        },
      });
      await flushPromises();
      expect(
        wrapper
          .find(`section[aria-label="${inProgress ? '在读' : '想读'}"]`)
          .exists(),
      ).toBe(true);
      expect(
        wrapper
          .find(`section[aria-label="${inProgress ? '想读' : '在读'}"]`)
          .exists(),
      ).toBe(false);
      expect(wrapper.text()).not.toContain('记录 1');
      expect(wrapper.text()).not.toContain('暂无');
      await wrapper.get('[aria-label="编辑记录 1"]').trigger('click');
      expect(wrapper.emitted('edit')?.[0]?.[0]).toMatchObject({ id: '1' });
    },
  );

  it('按状态分排，横向触边去重加载，失败保留书籍并重试原页', async () => {
    const first = deferred<{
      hasMore: boolean;
      items: (ReturnType<typeof row> & { inProgress: boolean })[];
    }>();
    const fetchPage = vi
      .fn()
      .mockReturnValueOnce(first.promise)
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue({
        items: [{ ...row('3'), inProgress: false }],
        hasMore: false,
      });
    const wrapper = mount(BusinessListCard, {
      props: {
        title: '阅读',
        icon: 'book',
        media: true,
        readingShelves: true,
        fetchPage,
      },
    });
    await flushPromises();
    let shelf = wrapper.get('.reading-shelf');
    expect(
      wrapper.findAll('[role="status"][aria-label="加载中"]'),
    ).toHaveLength(1);
    expect(shelf.attributes('tabindex')).toBeUndefined();
    expect(wrapper.find('[aria-label="在读书籍"]').exists()).toBe(false);
    expect(wrapper.find('[aria-label="想读书籍"]').exists()).toBe(false);
    Object.defineProperties(shelf.element, {
      scrollWidth: { configurable: true, value: 600 },
      clientWidth: { configurable: true, value: 300 },
      scrollLeft: { configurable: true, value: 300 },
    });
    first.resolve({
      items: [
        { ...row('1'), inProgress: true },
        { ...row('2'), inProgress: false },
      ],
      hasMore: true,
    });
    await flushPromises();
    expect(
      wrapper
        .get('[aria-label="在读书籍"]')
        .find('[aria-label="编辑记录 1"]')
        .exists(),
    ).toBe(true);
    shelf = wrapper.get('[aria-label="想读书籍"]');
    Object.defineProperties(shelf.element, {
      scrollWidth: { configurable: true, value: 600 },
      clientWidth: { configurable: true, value: 300 },
      scrollLeft: { configurable: true, value: 300 },
    });
    expect(shelf.find('[aria-label="编辑记录 2"]').exists()).toBe(true);
    expect(shelf.find('[aria-label="编辑记录 1"]').exists()).toBe(false);
    expect(fetchPage).toHaveBeenCalledTimes(1);
    await shelf.trigger('scroll');
    await shelf.trigger('scroll');
    await flushPromises();
    expect(fetchPage.mock.calls.map((call) => call[0])).toEqual([1, 2]);
    shelf = wrapper.get('[aria-label="想读书籍"]');
    Object.defineProperties(shelf.element, {
      scrollWidth: { configurable: true, value: 600 },
      clientWidth: { configurable: true, value: 300 },
      scrollLeft: { configurable: true, value: 300 },
    });
    expect(shelf.find('[aria-label="编辑记录 2"]').exists()).toBe(true);
    await wrapper.get('[aria-label="阅读加载失败，重试"]').trigger('click');
    await flushPromises();
    expect(fetchPage.mock.calls.map((call) => call[0])).toEqual([1, 2, 2]);
    expect(shelf.find('[aria-label="编辑记录 3"]').exists()).toBe(true);
    await shelf.trigger('scroll');
    expect(fetchPage).toHaveBeenCalledTimes(3);
    await wrapper.get('[aria-label="编辑记录 3"]').trigger('click');
    expect(wrapper.emitted('edit')?.[0]?.[0]).toMatchObject({ id: '3' });
  });
});
