import { enableAutoUnmount, mount } from '@vue/test-utils';
import { nextTick, reactive } from 'vue';

import { afterEach, describe, expect, it, vi } from 'vitest';

import ProfilePage from './index.vue';

const query = reactive({ tab: 'basic' });
vi.mock('vue-router', () => ({
  useRoute: () => ({ query }),
}));
const userInfo = reactive({ hasPassword: true, wechatBound: true });
vi.mock('@vben/stores', () => ({ useUserStore: () => ({ userInfo }) }));
vi.mock('@vben/common-ui', () => ({
  Profile: {
    name: 'Profile',
    props: ['modelValue', 'tabs'],
    template: '<div><slot name="content" /></div>',
  },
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
vi.mock('./privacy-setting.vue', () => ({ default: { template: '<div />' } }));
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
  default: { template: '<div />' },
}));
vi.mock('./user-bind.vue', () => ({
  default: { template: '<div>绑定平台账号</div>' },
}));

enableAutoUnmount(afterEach);
afterEach(() => {
  vi.restoreAllMocks();
  query.tab = 'basic';
  userInfo.hasPassword = true;
});

describe('个人中心', () => {
  it('微信无密码账号设密后直接切换到修改密码', async () => {
    query.tab = 'password';
    userInfo.hasPassword = false;
    const wrapper = mount(ProfilePage);
    const profile = wrapper.findComponent({ name: 'Profile' });
    expect(profile.props('tabs')).toContainEqual({
      label: '设置密码',
      value: 'password',
    });
    expect(wrapper.text()).toBe('微信验证');
    userInfo.hasPassword = true;
    await nextTick();
    expect(profile.props('tabs')).toContainEqual({
      label: '修改密码',
      value: 'password',
    });
    expect(wrapper.text()).toBe('旧密码');
  });

  it('当前页面可以切到账号绑定标签', async () => {
    const wrapper = mount(ProfilePage);
    expect(wrapper.text()).toBe('基本设置');
    query.tab = 'bind';
    await nextTick();
    expect(wrapper.text()).toBe('绑定平台账号');
  });

  it('旧大模型配置链接回到基本设置', () => {
    query.tab = 'llm';
    const replace = vi.spyOn(window.history, 'replaceState');
    const wrapper = mount(ProfilePage);

    expect(wrapper.text()).toBe('基本设置');
    expect(wrapper.findComponent({ name: 'Profile' }).props('modelValue')).toBe(
      'basic',
    );
    expect(replace).toHaveBeenCalledWith(
      {},
      '',
      expect.stringContaining('tab=basic'),
    );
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
