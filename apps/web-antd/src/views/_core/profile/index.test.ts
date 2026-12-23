import { enableAutoUnmount, mount } from '@vue/test-utils';
import { nextTick, reactive } from 'vue';

import { afterEach, describe, expect, it, vi } from 'vitest';

import ProfilePage from './index.vue';

const query = reactive({ tab: 'basic' });
const replace = vi.fn((location: { query: { tab: string } }) => {
  Object.assign(query, location.query);
});
vi.mock('vue-router', () => ({
  RouterLink: {
    props: ['to'],
    template: '<a :href="to"><slot /></a>',
  },
  useRoute: () => ({ path: '/profile', query }),
  useRouter: () => ({ replace }),
}));
const userInfo = reactive({ hasPassword: true, wechatBound: true });
vi.mock('@vben/stores', () => ({ useUserStore: () => ({ userInfo }) }));
vi.mock('@vben/common-ui', () => ({
  Profile: {
    name: 'Profile',
    props: ['modelValue', 'tabs'],
    template:
      '<div><slot name="actions" /><main><slot name="content" /></main></div>',
  },
}));
vi.mock('./useProfileBadges', () => ({
  useProfileBadges: () => ({}),
}));
vi.mock('#/views/my-hub/achievement/BadgeArt.vue', () => ({
  default: { template: '<div />' },
}));
vi.mock('./data-export/index.vue', () => ({
  default: { template: '<div>个人数据导出</div>' },
}));
vi.mock('./base-setting.vue', () => ({
  default: { template: '<div>基本设置</div>' },
}));
vi.mock('./category-management-setting.vue', () => ({
  default: { template: '<div />' },
}));
vi.mock('./privacy-setting.vue', () => ({
  default: { template: '<div><slot name="account-settings" /></div>' },
}));
vi.mock('./cbti-setting.vue', () => ({ default: { template: '<div />' } }));
vi.mock('./mbti-setting.vue', () => ({ default: { template: '<div />' } }));
vi.mock('./home-card-setting.vue', () => ({
  default: { template: '<div>首页卡片设置</div>' },
}));
vi.mock('./menu-display-setting.vue', () => ({
  default: { template: '<div />' },
}));
vi.mock('./notification-setting.vue', () => ({
  default: { template: '<div />' },
}));
vi.mock('./initial-password-setting.vue', () => ({
  default: { template: '<div>微信验证</div>' },
}));
vi.mock('./password-setting.vue', () => ({
  default: { template: '<div>旧密码</div>' },
}));
vi.mock('./secondary-password-setting.vue', () => ({
  default: { template: '<div><h3>菜单锁</h3></div>' },
}));
vi.mock('./user-bind.vue', () => ({
  default: { template: '<div>绑定平台账号</div>' },
}));

enableAutoUnmount(afterEach);
afterEach(() => {
  vi.restoreAllMocks();
  replace.mockClear();
  query.tab = 'basic';
  userInfo.hasPassword = true;
});

describe('个人中心', () => {
  it('默认展示 AI 接入，API Key 管理位于账号与安全下的菜单锁之后', async () => {
    const wrapper = mount(ProfilePage);
    const nav = wrapper.get('nav[aria-label="个人账号"]');
    expect(nav.get('a').text()).toBe('AI 接入');
    expect(nav.get('a').attributes('href')).toBe('/mcp/tools');
    expect(wrapper.text()).not.toContain('API Key 管理');
    await nav.get('button').trigger('click');
    expect(query.tab).toBe('privacy');
    const security = wrapper.get('nav[aria-label="账号与安全"]');
    expect(security.findAll('button, a').map((item) => item.text())).toEqual([
      '账号绑定',
      '修改密码',
      '菜单锁',
      'API Key 管理',
    ]);
    expect(security.get('a').attributes('href')).toBe('/mcp/api-keys');
    await security
      .findAll('button')
      .find((item) => item.text() === '菜单锁')!
      .trigger('click');
    expect(query.tab).toBe('secondary-password');
    expect(wrapper.get('main h3').text()).toBe('菜单锁');
    expect(wrapper.find('main h2').exists()).toBe(false);
    await wrapper.get('button[aria-label="返回账号与安全"]').trigger('click');
    expect(query.tab).toBe('privacy');
  });

  it('微信无密码账号设密后直接切换到修改密码', async () => {
    query.tab = 'password';
    userInfo.hasPassword = false;
    const wrapper = mount(ProfilePage);
    expect(wrapper.get('main h2').text()).toBe('设置密码');
    expect(wrapper.get('main').text()).toContain('微信验证');
    userInfo.hasPassword = true;
    await nextTick();
    expect(wrapper.get('main h2').text()).toBe('修改密码');
    expect(wrapper.get('main').text()).toContain('旧密码');
    expect(wrapper.get('main').text()).not.toContain('微信验证');
  });

  it('当前页面可以通过原链接切到账号绑定', async () => {
    const wrapper = mount(ProfilePage);
    expect(wrapper.get('main').text()).toBe('基本设置');
    query.tab = 'bind';
    await nextTick();
    expect(wrapper.get('main h2').text()).toBe('账号绑定');
    expect(wrapper.get('main').text()).toContain('绑定平台账号');
  });

  it('旧大模型配置链接回到基本设置', () => {
    query.tab = 'llm';
    const wrapper = mount(ProfilePage);

    expect(wrapper.get('main').text()).toBe('基本设置');
    expect(wrapper.findComponent({ name: 'Profile' }).props('modelValue')).toBe(
      'basic',
    );
    expect(replace).toHaveBeenCalledWith({ query: { tab: 'basic' } });
  });

  it('个人中心不再提供 API Key 和身体档案标签', () => {
    query.tab = 'basic';
    const wrapper = mount(ProfilePage);
    expect(
      wrapper.findComponent({ name: 'Profile' }).props('tabs'),
    ).not.toEqual(
      expect.arrayContaining([expect.objectContaining({ value: 'api-key' })]),
    );
    expect(
      wrapper.findComponent({ name: 'Profile' }).props('tabs'),
    ).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ value: 'body-profile' }),
      ]),
    );
  });
});
