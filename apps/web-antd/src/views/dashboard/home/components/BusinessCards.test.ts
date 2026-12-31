import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';

import { useEventBus } from '@vueuse/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useMediaTimeChanges } from '#/composables/useMediaTimeChanges';

import BusinessCards from './BusinessCards.vue';
import BusinessListCard from './BusinessListCard.vue';

const mocks = vi.hoisted(() => ({
  goals: vi.fn(),
  memberships: vi.fn(),
  readPage: vi.fn(),
  moviePage: vi.fn(),
  readUpdate: vi.fn(),
  movieUpdate: vi.fn(),
}));
vi.mock('#/store/menu-visuals', () => {
  const values: Record<
    string,
    { icon: string; iconColor?: string; menuId: string }
  > = {
    'section.goal': { menuId: '5', icon: 'mdi:target' },
    'section.membership': { menuId: '4', icon: 'ant-design:gift-outlined' },
    'section.reading': {
      menuId: '2',
      icon: 'mdi:book-open-page-variant-outline',
      iconColor: '#5c91ab',
    },
    'section.movie': { menuId: '3', icon: 'svg:watch-display-play' },
  };
  return {
    useMenuVisualsStore: () => ({
      load: vi.fn(),
      cardMenu: (key: string) => values[key],
      visual: (key: string) =>
        values[key] || { icon: 'lucide:layout-dashboard' },
    }),
  };
});
vi.mock('@vben/stores', () => ({
  useAccessStore: () => ({
    accessMenus: [
      { path: '/task/goal', menuId: '5', icon: 'mdi:target' },
      { path: '/membership', menuId: '4', icon: 'ant-design:gift-outlined' },
      {
        path: '/record',
        menuId: '1',
        children: [
          {
            path: '/record/read',
            menuId: '2',
            icon: 'mdi:book-open-page-variant-outline',
            iconColor: '#5c91ab',
          },
          {
            path: '/record/movie',
            menuId: '3',
            icon: 'svg:watch-display-play',
          },
        ],
      },
    ],
    loginExpired: false,
  }),
  useUserStore: () => ({ userInfo: { id: '9007199254740993' } }),
}));
vi.mock('#/store/secondary-lock', () => ({
  useSecondaryLockStore: () => ({
    loaded: true,
    isMenuLocked: () => false,
    isUnlocked: () => false,
    unlockedPaths: new Set(),
    loadLockedMenus: vi.fn(),
    triggerUnlock: vi.fn(),
  }),
}));
vi.mock('vue-router', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@vben/common-ui', () => ({ VbenIcon: { template: '<i />' } }));
vi.mock('@vben/icons', () => ({ IconifyIcon: { template: '<i />' } }));
vi.mock('@vben/preferences', () => ({
  usePreferences: () => ({ isDark: { value: false } }),
}));
vi.mock('#/api/membership/providers', () => ({
  membershipProviderIconUrl: (key: string, dark = false) =>
    `/api/membership/provider-icons/${key}${dark ? '?dark=true' : ''}`,
}));
vi.mock('#/api/rankings', () => ({ retryWorkCover: vi.fn() }));
vi.mock('ant-design-vue', () => {
  const wrapper = { template: '<div><slot /></div>' };
  return {
    Dropdown: wrapper,
    Menu: wrapper,
    MenuItem: wrapper,
    Button: wrapper,
    Input: wrapper,
    Tooltip: wrapper,
    Upload: wrapper,
    message: { success: vi.fn() },
  };
});
vi.mock('#/components/app-modal', () => ({
  AppModal: { props: ['open'], template: '<div v-if="open"><slot /></div>' },
  AppModalDelete: { template: '<div />' },
  AppModalFooter: {
    emits: ['confirm', 'cancel'],
    template: '<button data-save @click="$emit(\'confirm\')">保存</button>',
  },
}));
vi.mock('#/adapter/form', async () => {
  const { reactive, defineComponent, h } = await import('vue');
  return {
    useAppForm: () => {
      const values = reactive<Record<string, unknown>>({});
      return [
        defineComponent({
          setup: () => () =>
            h(
              'select',
              {
                'aria-label': '状态',
                value: values.status,
                onChange: (event: Event) => {
                  values.status = (event.target as HTMLSelectElement).value;
                },
              },
              ['not_started', 'in_progress', 'completed'].map((value) =>
                h('option', { value }, value),
              ),
            ),
        }),
        {
          setValues: (row: Record<string, unknown>) =>
            Object.assign(values, row),
          resetForm: vi.fn(),
          validate: async () => ({ valid: true }),
          getValues: async () => ({ ...values }),
        },
      ];
    },
  };
});
vi.mock('#/utils/file', () => ({ fetchAuthImageUrl: vi.fn() }));
vi.mock('./BusinessCardCover.vue', () => ({
  default: { template: '<span />' },
}));
vi.mock('#/api/core/goal', async () => ({
  ...(await import('#/api/core/goal-progress')),
  getGoalList: mocks.goals,
  setGoalPinned: vi.fn(),
  updateGoalPinnedOrder: vi.fn(),
}));
vi.mock('#/api/my-hub/anniversary', () => ({
  getAnniversaryRecords: async () => [],
  setAnniversaryPinned: vi.fn(),
  updateAnniversaryPinnedOrder: vi.fn(),
}));
vi.mock('#/api/membership', () => ({ queryMemberships: mocks.memberships }));
vi.mock('#/api/readRecord', () => ({
  ReadRecordApi: {
    pageList: mocks.readPage,
    update: mocks.readUpdate,
    save: vi.fn(),
    remove: vi.fn(),
  },
}));
vi.mock('#/api/movie', () => ({
  MovieApi: {
    pageList: mocks.moviePage,
    update: mocks.movieUpdate,
    save: vi.fn(),
    remove: vi.fn(),
  },
}));
enableAutoUnmount(afterEach);

const read = {
  id: '9007199254740994',
  title: '首页阅读',
  type: 1,
  status: 'in_progress',
  author: '作者',
  url: '',
  currentProgress: 30,
  totalProgress: 100,
  remark: '原有书评',
};
const movie = {
  id: '9007199254740995',
  title: '首页观影',
  type: 2,
  status: 'in_progress',
  director: '导演',
  url: '',
  currentProgress: 3,
  totalProgress: 10,
  remark: '原有短评',
};
beforeEach(() => {
  vi.clearAllMocks();
  mocks.goals.mockResolvedValue([]);
  mocks.memberships.mockResolvedValue([]);
  mocks.readPage.mockResolvedValue({ items: [read], total: 1 });
  mocks.moviePage.mockResolvedValue({ items: [movie], total: 1 });
  mocks.readUpdate.mockImplementation(async () => {
    mocks.readPage.mockResolvedValue({
      items: [{ ...read, status: 'completed' }],
      total: 1,
    });
  });
  mocks.movieUpdate.mockImplementation(async () => {
    mocks.moviePage.mockResolvedValue({
      items: [{ ...movie, status: 'completed' }],
      total: 1,
    });
  });
});
describe('首页复用阅读观影编辑器闭环', () => {
  it.each([
    ['阅读', '首页阅读', mocks.readPage, mocks.readUpdate, read],
    ['观影', '首页观影', mocks.moviePage, mocks.movieUpdate, movie],
  ] as const)(
    '%s 在首页修改为完成，只提交状态并按卡片范围刷新',
    async (label, title, page, update, record) => {
      const wrapper = mount(BusinessCards);
      await flushPromises();
      expect(page).toHaveBeenCalledExactlyOnceWith({
        statuses: ['in_progress', 'not_started', 'completed'],
        ...(label === '阅读' ? { homeOrder: true } : { inProgressFirst: true }),
        page: 1,
        pageSize: 20,
      });
      await wrapper.get(`[aria-label="编辑${title}"]`).trigger('click');
      await vi.waitFor(() =>
        expect(wrapper.find('select[aria-label="状态"]').exists()).toBe(true),
      );
      await wrapper.get('select[aria-label="状态"]').setValue('completed');
      await wrapper.get('[data-save]').trigger('click');
      await flushPromises();
      expect(update).toHaveBeenCalledWith({
        id: record.id,
        status: 'completed',
      });
      expect(page).toHaveBeenCalledTimes(2);
      expect(
        wrapper
          .find(`section[aria-label="${label}"] [aria-label="编辑${title}"]`)
          .exists(),
      ).toBe(true);
      const remaining = label === '阅读' ? '观影' : '阅读';
      expect(wrapper.find(`section[aria-label="${remaining}"]`).exists()).toBe(
        true,
      );
    },
  );
});

describe('首页卡片显示规则', () => {
  it('固定周期目标展示本期进度与截止日，数据源下架不伪造零进度', async () => {
    const saved = {
      id: '9007199254740993123',
      isPinned: 1,
      title: '模拟周期',
      status: 'in_progress',
      targetValue: 3,
      currentValue: 2,
      progressMode: 'view',
      periodEnd: '2026-12-27',
      endDate: '2027-02-02 23:59:59',
      cycleRule: { mode: 'days', conditions: [{ value: 50 }] },
    };
    mocks.goals.mockResolvedValue([saved]);
    const wrapper = mount(BusinessCards, { props: { only: 'goal' } });
    await flushPromises();
    expect(wrapper.text()).toContain('2 / 3 天');
    expect(
      wrapper.get('[role="progressbar"]').attributes('aria-valuenow'),
    ).toBe('67');
    expect(wrapper.find('[aria-label="截止 2026-12-27"]').exists()).toBe(true);
    mocks.goals.mockResolvedValue([
      { ...saved, currentValue: undefined, progressError: '数据源已下架' },
    ]);
    const failed = mount(BusinessCards, { props: { only: 'goal' } });
    await flushPromises();
    expect(failed.text()).toContain('数据源已下架');
    expect(failed.find('[role="progressbar"]').exists()).toBe(false);
  });

  it('目标以百分比展示量化进度，保留状态、截止日期和编辑操作', async () => {
    const goal = {
      id: '9007199254740995',
      title: '俯卧撑一次性50个',
      isPinned: 1,
      status: 'in_progress',
      currentValue: 31,
      targetValue: 50,
      endDate: '2026-12-31T00:00:00',
    };
    mocks.goals.mockResolvedValue([goal]);
    const wrapper = mount(BusinessCards, { props: { only: 'goal' } });
    await flushPromises();
    expect(mocks.goals).toHaveBeenCalledWith({ isPinned: 1 });
    expect(
      wrapper.get('[role="progressbar"]').attributes('aria-valuenow'),
    ).toBe('62');
    expect(wrapper.text()).toContain('62%');
    expect(wrapper.text()).not.toContain('31 / 50');
    expect(wrapper.text()).toContain('进行中');
    expect(wrapper.get('[aria-label="截止 2026-12-31"]').text()).toContain(
      '2026-12-31',
    );
    const card = wrapper.getComponent(BusinessListCard);
    await card.get('[aria-label="编辑俯卧撑一次性50个"]').trigger('click');
    expect(card.emitted('edit')?.[0]?.[0]).toMatchObject({ record: goal });
    expect(card.find('[aria-label="俯卧撑一次性50个操作"]').exists()).toBe(
      false,
    );
  });

  it.each([
    { currentValue: 0, targetValue: 50, status: 'in_progress', expected: 0 },
    { currentValue: 80, targetValue: 50, status: 'in_progress', expected: 100 },
    { currentValue: -1, targetValue: 50, status: 'in_progress', expected: 0 },
    { targetValue: 0, status: 'in_progress', expected: 0 },
    { status: 'completed', expected: 100 },
  ])(
    '目标边界进度 $expected%：$status / $currentValue / $targetValue',
    async ({ expected, ...goal }) => {
      mocks.goals.mockResolvedValue([
        { id: '1', title: '目标', isPinned: 1, ...goal },
      ]);
      const wrapper = mount(BusinessCards, { props: { only: 'goal' } });
      await flushPromises();
      expect(
        wrapper.get('[role="progressbar"]').attributes('aria-valuenow'),
      ).toBe(String(expected));
    },
  );

  it('复用各自菜单图标与颜色，阅读和观影均隐藏状态和进度', async () => {
    const wrapper = mount(BusinessCards);
    await flushPromises();
    const cards = wrapper.findAllComponents(BusinessListCard);
    expect(
      cards.find((card) => card.props('title') === '阅读')?.props(),
    ).toMatchObject({
      icon: 'mdi:book-open-page-variant-outline',
      iconColor: '#5c91ab',
    });
    expect(
      cards.find((card) => card.props('title') === '观影')?.props('icon'),
    ).toBe('svg:watch-display-play');
    expect(
      cards.find((card) => card.props('title') === '会员')?.props('icon'),
    ).toBe('ant-design:gift-outlined');
    expect(
      cards.find((card) => card.props('title') === '阅读')?.props('media'),
    ).toBe('reading');
    expect(
      cards.find((card) => card.props('title') === '观影')?.props('media'),
    ).toBe('movie');
    expect(
      cards.find((card) => card.props('title') === '会员')?.props('media'),
    ).toBeUndefined();
    expect(wrapper.text()).not.toContain('在读');
    expect(wrapper.text()).not.toContain('在看');
    expect(wrapper.text()).not.toContain('30 / 100');
    expect(wrapper.text()).not.toContain('3 / 10');
  });
  it.each([
    [undefined, 1, 2, 1],
    [undefined, 2, 1, 2],
    [2, undefined, 1, 2],
    [2, 2, 1, 2],
    [1, 2, 2, 2],
    [undefined, undefined, 1, 1],
  ] as const)(
    '时迹关联从 %s 变为 %s 只刷新受影响的卡片一次',
    async (previous, current, books, movies) => {
      mount(BusinessCards);
      await flushPromises();
      useMediaTimeChanges().notify(previous, current);
      await flushPromises();
      expect(mocks.readPage).toHaveBeenCalledTimes(books);
      expect(mocks.moviePage).toHaveBeenCalledTimes(movies);
    },
  );
  it('列表首次固定订阅后只刷新原本隐藏的会员卡片', async () => {
    const wrapper = mount(BusinessCards);
    await flushPromises();
    expect(wrapper.find('section[aria-label="会员"]').exists()).toBe(false);
    const goalReads = mocks.goals.mock.calls.length;
    mocks.memberships.mockResolvedValue([
      {
        id: '9007199254740993',
        name: '固定订阅',
        isPinned: 1,
        status: 'active',
        expiryDate: '2099-01-01',
      },
    ]);
    useEventBus('membership-list-changed').emit();
    await flushPromises();
    expect(wrapper.text()).toContain('固定订阅');
    expect(mocks.goals).toHaveBeenCalledTimes(goalReads);
  });

  it('固定的即将续费订阅按服务端剩余天数提示，省略重复的自动续费图标', async () => {
    mocks.memberships.mockResolvedValue(
      ['0', '4'].map((remainingDays) => ({
        id: `900719925474099${remainingDays}`,
        name: `续费订阅${remainingDays}`,
        isPinned: 1,
        status: 'renewing',
        autoRenew: 1,
        expiryDate: remainingDays === '0' ? '2026-12-31' : '2027-01-04',
        remainingDays,
      })),
    );
    const wrapper = mount(BusinessCards);
    await flushPromises();
    expect(wrapper.get('[aria-label="编辑续费订阅0"]').text()).toContain(
      '今日续费',
    );
    const row = wrapper.get('[aria-label="编辑续费订阅4"]');
    expect(row.text()).toContain('2027-01-04 预计续费');
    expect(row.text()).toContain('4 天后续费');
    expect(row.find('[aria-label="自动续费"]').exists()).toBe(false);
  });

  it('终生订阅固定到首页后只显示有效期，不显示倒计时', async () => {
    mocks.memberships.mockResolvedValue([
      {
        id: '9007199254740994',
        name: '买断会员',
        isPinned: 1,
        status: 'active',
        billingCycle: 'lifetime',
        expiryDate: null,
        remainingDays: null,
      },
      {
        id: '9007199254740993',
        name: '年付会员',
        isPinned: 1,
        status: 'active',
        billingCycle: 'year',
        expiryDate: '2099-01-01',
      },
    ]);
    const wrapper = mount(BusinessCards);
    await flushPromises();
    const card = wrapper.get('[aria-label="编辑买断会员"]');
    expect(card.text()).toContain('终生有效');
    expect(card.text()).not.toMatch(/到期|天|NaN/);
    expect(wrapper.text().indexOf('年付会员')).toBeLessThan(
      wrapper.text().indexOf('买断会员'),
    );
  });

  it('已固定的过期订阅仍显示过期天数，取消全部固定后隐藏卡片', async () => {
    const expired = {
      id: '1',
      name: '已过期会员',
      isPinned: 1,
      expiryDate: '2000-01-01',
      status: 'expired',
    };
    mocks.memberships.mockResolvedValue([
      expired,
      {
        id: '2',
        name: '有效会员',
        isPinned: 1,
        expiryDate: '2099-01-01',
        status: 'active',
        category: 'AI',
        providerIconKey: 'chatgpt',
      },
    ]);
    const wrapper = mount(BusinessCards);
    await flushPromises();
    expect(wrapper.text()).toContain('有效会员');
    expect(wrapper.get('[aria-label="编辑已过期会员"]').text()).toMatch(
      /已过期 \d+ 天/,
    );
    expect(
      wrapper.get('[aria-label="编辑有效会员"] img').attributes('src'),
    ).toBe('/api/membership/provider-icons/chatgpt');
    mocks.memberships.mockResolvedValue([
      { ...expired, isPinned: 0 },
      { id: '2', isPinned: 0, status: 'active', expiryDate: '2099-01-01' },
    ]);
    await wrapper.get('[aria-label="刷新会员"]').trigger('click');
    await flushPromises();
    expect(wrapper.find('section[aria-label="会员"]').exists()).toBe(false);
  });
});
