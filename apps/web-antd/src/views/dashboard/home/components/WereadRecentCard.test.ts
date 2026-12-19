import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { reactive } from 'vue';

import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import WereadRecentCard from './WereadRecentCard.vue';

const mocks = vi.hoisted(() => ({ recent: vi.fn(), push: vi.fn() }));
const access = reactive({
  accessMenus: [{ path: '/record/weread', menuId: '1' }],
  loginExpired: false,
});
const user = reactive({ userInfo: { id: 'user1' } });
const locks = reactive({
  loaded: true,
  locked: false,
  unlockedPaths: new Set<string>(),
  showModal: false,
  pendingTargetPath: null,
});
vi.mock('@vben/stores', () => ({
  useAccessStore: () => access,
  useUserStore: () => user,
}));
vi.mock('vue-router', () => ({ useRouter: () => ({ push: mocks.push }) }));
vi.mock('#/components/app-modal', () => ({
  AppModal: { template: '<div><slot /></div>' },
}));
vi.mock('#/api/core/home-sections', () => ({ getWereadStats: vi.fn() }));
vi.mock('@vben/plugins/echarts', () => ({
  EchartsUI: { template: '<div />' },
  useEcharts: () => ({ renderEcharts: vi.fn() }),
}));
vi.mock('#/api/core/weread', () => ({ getWereadRecent: mocks.recent }));
vi.mock('#/store/menu-visuals', () => ({
  useMenuVisualsStore: () => ({
    load: vi.fn(),
    cardMenu: () => ({ menuId: '1' }),
    visual: () => ({ icon: 'svg:weread' }),
  }),
}));
vi.mock('#/store/secondary-lock', () => ({
  useSecondaryLockStore: () => ({
    get loaded() {
      return locks.loaded;
    },
    get showModal() {
      return locks.showModal;
    },
    get pendingTargetPath() {
      return locks.pendingTargetPath;
    },
    unlockedPaths: locks.unlockedPaths,
    isMenuLocked: () => locks.locked,
    isUnlocked: () => false,
    loadLockedMenus: vi.fn(),
  }),
}));
vi.mock('#/components/BusinessIcon.vue', () => ({
  default: { template: '<i />' },
}));
vi.mock('./BusinessCardCover.vue', () => ({ default: { template: '<i />' } }));
vi.mock('#/views/my-hub/weread/book-link.vue', () => ({
  default: {
    props: ['book'],
    template: '<a :href="book.deepLink"><slot /></a>',
  },
}));
enableAutoUnmount(afterEach);
beforeEach(() => {
  mocks.recent.mockReset();
  mocks.push.mockReset();
  locks.locked = false;
  access.loginExpired = false;
  user.userInfo.id = 'user1';
  mocks.recent.mockResolvedValue({
    connected: true,
    nextCursor: null,
    books: [
      {
        bookId: '9007199254740993',
        title: '模拟书籍',
        author: '作者',
        readUpdateTime: '1791163200',
        progress: 1,
        deepLink: 'https://weread.qq.com/web/reader/test',
      },
    ],
  });
});
it('触底合并分页请求，去重并在末页停止', async () => {
  const first = await mocks.recent();
  mocks.recent.mockClear();
  mocks.recent.mockResolvedValueOnce({ ...first, nextCursor: '200:book6' });
  const wrapper = mount(WereadRecentCard);
  await flushPromises();
  let release!: (value: unknown) => void;
  mocks.recent.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        release = resolve;
      }),
  );
  const list = wrapper.get('[aria-label="最近阅读列表"]');
  await list.trigger('scroll');
  await list.trigger('scroll');
  expect(mocks.recent).toHaveBeenCalledTimes(2);
  expect(mocks.recent).toHaveBeenLastCalledWith('200:book6');
  const pending = list.get('[aria-label="正在加载更多书籍"]');
  expect(pending.findAll('.weread-cover')).toHaveLength(1);
  await pending.trigger('click');
  expect(mocks.recent).toHaveBeenCalledTimes(2);
  release({
    connected: true,
    books: [
      ...first.books,
      { ...first.books[0], bookId: 'new', title: '下一批' },
    ],
    nextCursor: null,
  });
  await flushPromises();
  expect(wrapper.findAll('a')).toHaveLength(2);
  expect(list.find('.weread-skeleton').exists()).toBe(false);
  await list.trigger('scroll');
  expect(mocks.recent).toHaveBeenCalledTimes(2);
});
it('短暂后台保留后续页并忽略后台前的迟到分页', async () => {
  const first = await mocks.recent();
  const listPage = { ...first, nextCursor: 'page-2' };
  mocks.recent.mockClear();
  mocks.recent.mockResolvedValueOnce(listPage).mockResolvedValueOnce({
    ...first,
    books: [{ ...first.books[0], bookId: 'page-2', title: '第二页' }],
    nextCursor: 'page-3',
  });
  const visibility = vi.spyOn(document, 'visibilityState', 'get');
  try {
    visibility.mockReturnValue('visible');
    const wrapper = mount(WereadRecentCard);
    await flushPromises();
    const list = wrapper.get('[aria-label="最近阅读列表"]');
    await list.trigger('scroll');
    await flushPromises();
    expect(wrapper.text()).toContain('第二页');

    let release!: (value: unknown) => void;
    mocks.recent.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          release = resolve;
        }),
    );
    await list.trigger('scroll');
    visibility.mockReturnValue('hidden');
    document.dispatchEvent(new Event('visibilitychange'));
    release({
      ...first,
      books: [{ ...first.books[0], bookId: 'stale', title: '过期第三页' }],
    });
    await flushPromises();

    visibility.mockReturnValue('visible');
    document.dispatchEvent(new Event('visibilitychange'));
    await flushPromises();
    expect(mocks.recent.mock.calls).toEqual([[], ['page-2'], ['page-3']]);
    expect(wrapper.text()).toContain('第二页');
    expect(wrapper.text()).not.toContain('过期第三页');
  } finally {
    visibility.mockRestore();
  }
});

it('按卡片宽度切换单排与两排，并在横向滚动接近末端时分页', async () => {
  const first = await mocks.recent();
  mocks.recent.mockClear();
  mocks.recent.mockResolvedValueOnce({
    ...first,
    books: Array.from({ length: 4 }, (_, index) => ({
      ...first.books[0],
      bookId: String(index + 1),
    })),
    nextCursor: 'next',
  });
  const wrapper = mount(WereadRecentCard);
  await flushPromises();
  let cardWidth = 410;
  vi.spyOn(
    wrapper.get('section').element,
    'getBoundingClientRect',
  ).mockImplementation(() => ({ width: cardWidth }) as DOMRect);
  window.dispatchEvent(new Event('resize'));
  await flushPromises();
  expect(wrapper.findAll('.weread-column')).toHaveLength(2);
  const list = wrapper.get('[aria-label="最近阅读列表"]');
  const element = list.element as HTMLElement;
  Object.defineProperties(element, {
    clientWidth: { configurable: true, value: 200 },
    scrollWidth: { configurable: true, value: 500 },
    scrollLeft: { configurable: true, value: 270, writable: true },
  });
  mocks.recent.mockResolvedValueOnce({
    connected: true,
    books: [],
    nextCursor: null,
  });
  await list.trigger('scroll');
  await flushPromises();
  expect(mocks.recent).toHaveBeenLastCalledWith('next');
  cardWidth = 390;
  window.dispatchEvent(new Event('resize'));
  await flushPromises();
  expect(wrapper.findAll('.weread-column')).toHaveLength(4);
});
it('续页要求二级锁时清空书架，只在对应菜单解锁后重读首页', async () => {
  const first = await mocks.recent();
  mocks.recent.mockClear();
  mocks.recent
    .mockResolvedValueOnce({ ...first, nextCursor: 'next' })
    .mockRejectedValueOnce({ code: 2001, data: { menuPath: '/record' } });
  const wrapper = mount(WereadRecentCard);
  await flushPromises();
  await wrapper.get('[aria-label="最近阅读列表"]').trigger('scroll');
  await flushPromises();
  expect(wrapper.text()).not.toContain('模拟书籍');
  expect(wrapper.text()).toContain('解锁');
  locks.unlockedPaths.add('/other');
  await flushPromises();
  expect(mocks.recent).toHaveBeenCalledTimes(2);
  locks.unlockedPaths.add('/record');
  await flushPromises();
  expect(mocks.recent).toHaveBeenLastCalledWith();
  expect(wrapper.text()).toContain('模拟书籍');
  locks.unlockedPaths.clear();
});
it('分页失败保留数据和游标，底部重试恢复', async () => {
  const first = await mocks.recent();
  mocks.recent.mockClear();
  mocks.recent.mockResolvedValueOnce({ ...first, nextCursor: '200:book6' });
  const wrapper = mount(WereadRecentCard);
  await flushPromises();
  mocks.recent.mockRejectedValueOnce(new Error('failed'));
  await wrapper.get('[aria-label="最近阅读列表"]').trigger('scroll');
  await flushPromises();
  expect(wrapper.text()).toContain('模拟书籍');
  await wrapper.get('[aria-label="最近阅读列表"]').trigger('scroll');
  expect(mocks.recent).toHaveBeenCalledTimes(2);
  mocks.recent.mockResolvedValueOnce({
    connected: true,
    books: [],
    nextCursor: '200:book6',
  });
  await wrapper.get('[aria-label="重试加载更多书籍"]').trigger('click');
  await flushPromises();
  expect(mocks.recent).toHaveBeenLastCalledWith('200:book6');
  expect(wrapper.find('[aria-label="重试加载更多书籍"]').exists()).toBe(false);
  await wrapper.get('[aria-label="最近阅读列表"]').trigger('scroll');
  expect(mocks.recent).toHaveBeenCalledTimes(3);
});
it('刷新期间分页旧响应不能覆盖新列表', async () => {
  const first = await mocks.recent();
  mocks.recent.mockClear();
  mocks.recent.mockResolvedValueOnce({ ...first, nextCursor: '200:book6' });
  const wrapper = mount(WereadRecentCard);
  await flushPromises();
  let release!: (value: unknown) => void;
  mocks.recent.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        release = resolve;
      }),
  );
  await wrapper.get('[aria-label="最近阅读列表"]').trigger('scroll');
  mocks.recent.mockResolvedValueOnce({ ...first, nextCursor: null });
  await wrapper.get('[aria-label="刷新微信读书"]').trigger('click');
  await flushPromises();
  release({
    connected: true,
    books: [{ ...first.books[0], bookId: 'old', title: '过期分页' }],
    nextCursor: null,
  });
  await flushPromises();
  expect(wrapper.text()).not.toContain('过期分页');
  expect(wrapper.text()).toContain('模拟书籍');
});
it('书籍和标题点击不刷新，空白刷新合并请求且保留内容', async () => {
  const wrapper = mount(WereadRecentCard);
  await flushPromises();
  expect(wrapper.text()).toContain('1%');
  await wrapper.get('a').trigger('click');
  await wrapper.get('[aria-label="查看微信读书"]').trigger('click');
  expect(mocks.push).toHaveBeenCalledWith('/record/weread');
  expect(mocks.recent).toHaveBeenCalledTimes(1);
  let release!: (value: unknown) => void;
  mocks.recent.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        release = resolve;
      }),
  );
  await wrapper.get('[aria-label="刷新微信读书"]').trigger('click');
  await wrapper.get('[aria-label="刷新微信读书"]').trigger('click');
  await flushPromises();
  expect(mocks.recent).toHaveBeenCalledTimes(2);
  expect(wrapper.text()).toContain('模拟书籍');
  expect(wrapper.find('[aria-label="正在加载最近阅读"]').exists()).toBe(false);
  release({ connected: true, books: [] });
  await flushPromises();
  expect(wrapper.text()).toContain('暂无最近阅读');
});
it('失败保留已有书籍，空白处重试恢复', async () => {
  const wrapper = mount(WereadRecentCard);
  await flushPromises();
  mocks.recent.mockRejectedValueOnce(new Error('failed'));
  await wrapper.get('[aria-label="刷新微信读书"]').trigger('click');
  await flushPromises();
  expect(wrapper.text()).toContain('模拟书籍');
  expect(wrapper.text()).toContain('刷新失败');
  await wrapper.get('[aria-label="刷新微信读书"]').trigger('click');
  await flushPromises();
  expect(wrapper.text()).not.toContain('刷新失败');
});
it('菜单锁关闭展示数据并拒绝后台读取，未绑定隐藏卡片', async () => {
  const wrapper = mount(WereadRecentCard);
  await flushPromises();
  locks.locked = true;
  await flushPromises();
  expect(wrapper.text()).toContain('解锁');
  expect(wrapper.text()).not.toContain('模拟书籍');
  expect(mocks.recent).toHaveBeenCalledTimes(1);
  mocks.recent.mockResolvedValue({ connected: false, books: [] });
  locks.locked = false;
  await flushPromises();
  expect(wrapper.find('section').exists()).toBe(false);
});
it('账号变化使旧请求失效且不显示上个账号的数据', async () => {
  let release!: (value: unknown) => void;
  mocks.recent.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        release = resolve;
      }),
  );
  const wrapper = mount(WereadRecentCard);
  await flushPromises();
  user.userInfo.id = 'user2';
  await flushPromises();
  release({
    connected: true,
    books: [
      {
        bookId: 'old',
        title: '上个账号的书',
        readUpdateTime: '1',
        progress: 42,
      },
    ],
  });
  await flushPromises();
  expect(wrapper.text()).not.toContain('上个账号的书');
  expect(wrapper.text()).toContain('模拟书籍');
});
