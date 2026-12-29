/* eslint-disable vue/one-component-per-file -- Lightweight controls isolate membership editor behavior. */
import type { MembershipVO } from '#/api/membership';

import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { defineComponent, h } from 'vue';

import dayjs from 'dayjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import MembershipFormModal from './form-modal.vue';

const api = vi.hoisted(() => ({
  create: vi.fn(),
  update: vi.fn(),
  remove: vi.fn(),
  validate: vi.fn(),
  providers: vi.fn(),
  clearValidate: vi.fn(),
}));
vi.mock('#/api/membership', () => ({
  createMembership: api.create,
  updateMembership: api.update,
  deleteMembership: api.remove,
}));
vi.mock('#/api/membership/providers', () => ({
  queryMembershipProviders: api.providers,
  membershipProviderIconUrl: (key: string) =>
    `/api/membership/provider-icons/${key}`,
}));
vi.mock('@vben/icons', () => ({ IconifyIcon: { template: '<i />' } }));
vi.mock('@vben/preferences', () => ({
  usePreferences: () => ({ isMobile: false, isDark: { value: false } }),
}));
vi.mock('#/components/app-modal', () => ({
  AppModal: defineComponent({
    name: 'EditorModal',
    props: { open: Boolean, confirmLoading: Boolean },
    emits: ['ok', 'update:open'],
    setup:
      (_, { slots }) =>
      () =>
        h('section', [slots.default?.(), slots['footer-leading']?.()]),
  }),
  AppModalDelete: defineComponent({
    name: 'EditorDelete',
    props: { action: { type: Function, required: true }, disabled: Boolean },
    setup: (props) => () =>
      h('button', { onClick: props.action, 'data-delete': '' }, '删除'),
  }),
}));
vi.mock('ant-design-vue', () => {
  const control = (name: string) =>
    defineComponent({
      name,
      props: {
        value: { type: null, default: undefined },
        checked: Boolean,
        name: { type: String, default: '' },
        label: { type: String, default: '' },
      },
      emits: ['update:value', 'update:checked', 'change'],
      setup:
        (_, { slots }) =>
        () =>
          h('div', slots.default?.()),
    });
  return {
    Form: defineComponent({
      name: 'EditorForm',
      props: {
        model: { type: Object, required: true },
        rules: { type: Object, required: true },
      },
      setup: (_, { expose, slots }) => {
        expose({ validate: api.validate, clearValidate: api.clearValidate });
        return () => h('form', slots.default?.());
      },
    }),
    FormItem: control('EditorField'),
    Input: control('EditorInput'),
    Button: defineComponent({
      name: 'EditorButton',
      setup:
        (_, { slots, attrs }) =>
        () =>
          h('button', attrs, slots.default?.()),
    }),
    InputNumber: control('EditorNumber'),
    DatePicker: control('EditorDate'),
    Select: control('EditorSelect'),
    SelectOption: control('EditorOption'),
    Switch: control('EditorSwitch'),
    Textarea: control('EditorTextarea'),
    message: { success: vi.fn() },
  };
});
enableAutoUnmount(afterEach);
beforeEach(() => {
  vi.clearAllMocks();
  api.validate.mockResolvedValue(undefined);
  api.providers.mockResolvedValue([]);
});

const existing: MembershipVO = {
  id: '900719925474099399',
  name: '家庭云盘',
  category: 'cloud',
  provider: '家庭服务商',
  providerIconColor: null,
  color: '#722ed1',
  startDate: '2026-01-01',
  expiryDate: '2027-01-01',
  price: 120,
  billingCycle: 'year',
  monthlyAmount: 8,
  autoRenew: 1,
  isPinned: 1,
  remark: '自定义月均金额需要保留',
  status: 'active',
  remainingDays: '89',
};
function render(values?: MembershipVO) {
  return mount(MembershipFormModal, { props: { open: true, values } });
}
function submit(wrapper: ReturnType<typeof render>) {
  wrapper.findComponent({ name: 'EditorModal' }).vm.$emit('ok');
}

describe('会员共享编辑器', () => {
  it('未选分类时选择平台自动带入分类，切换到其他分类清除关联', async () => {
    const provider = {
      id: '900719925474099401',
      name: '腾讯视频',
      code: 'tencent_video',
      category: 'video',
      iconKey: 'tencent-video',
      sortOrder: 0,
      isEnabled: 1,
    };
    api.providers.mockResolvedValue([provider]);
    api.update.mockResolvedValue(existing);
    const wrapper = render({ ...existing, category: undefined });
    await flushPromises();
    const selector = wrapper.findAllComponents({ name: 'EditorSelect' })[1]!;
    selector.vm.$emit('update:value', provider.id);
    selector.vm.$emit('change', provider.id);
    await flushPromises();
    const model = wrapper.findComponent({ name: 'EditorForm' }).props('model');
    expect(model).toMatchObject({
      providerId: provider.id,
      provider: provider.name,
      category: 'video',
    });
    const categorySelector = wrapper.findAllComponents({
      name: 'EditorSelect',
    })[0]!;
    categorySelector.vm.$emit('update:value', 'study');
    categorySelector.vm.$emit('change', 'study');
    submit(wrapper);
    await flushPromises();
    expect(api.update).toHaveBeenCalledWith({
      id: existing.id,
      category: 'study',
      provider: null,
    });
  });

  it('选择平台补充名称，切换跟随自动名称且保留手动名称', async () => {
    const opencode = {
      id: '195034',
      name: 'OpenCode Go',
      code: 'opencode_go',
      category: 'AI',
      iconKey: 'opencode_go',
      sortOrder: 340,
      isEnabled: 1,
    };
    const claude = {
      ...opencode,
      id: '195021',
      name: 'Claude',
      code: 'claude',
      iconKey: 'claude',
    };
    api.providers.mockResolvedValue([opencode, claude]);
    const wrapper = render();
    await flushPromises();
    const selector = wrapper.findAllComponents({ name: 'EditorSelect' })[1]!;
    const model = wrapper.findComponent({ name: 'EditorForm' }).props('model');
    const choose = async (id: string) => {
      selector.vm.$emit('update:value', id);
      selector.vm.$emit('change', id);
      await flushPromises();
    };
    await choose(opencode.id);
    expect(model.name).toBe('OpenCode Go');
    expect(model.category).toBe('AI');
    await choose(claude.id);
    expect(model.name).toBe('Claude');
    wrapper
      .findAllComponents({ name: 'EditorInput' })[0]!
      .vm.$emit('update:value', '我的编程套餐');
    await choose(opencode.id);
    expect(model.name).toBe('我的编程套餐');
    const category = wrapper.findAllComponents({ name: 'EditorSelect' })[0]!;
    category.vm.$emit('update:value', 'music');
    category.vm.$emit('change', 'music');
    await flushPromises();
    expect(model.name).toBe('我的编程套餐');
    expect(model.providerId).toBeUndefined();
  });

  it('选择AI分类只显示AI平台，切换分类保留自定义文本且空分类显示全部', async () => {
    const ai = {
      id: '900719925474099403',
      name: 'Claude',
      code: 'claude',
      category: 'AI',
      iconKey: null,
      sortOrder: 1,
      isEnabled: 1,
    };
    const video = {
      ...ai,
      id: '900719925474099404',
      name: '腾讯视频',
      code: 'tencent_video',
      category: 'video',
    };
    api.providers.mockResolvedValue([ai, video]);
    const wrapper = render({ ...existing, category: 'AI' });
    await flushPromises();
    const optionIds = () =>
      wrapper
        .findAllComponents({ name: 'EditorOption' })
        .map((option) => option.props('value'));
    expect(optionIds()).toContain(ai.id);
    expect(optionIds()).not.toContain(video.id);
    const categorySelector = wrapper.findAllComponents({
      name: 'EditorSelect',
    })[0]!;
    categorySelector.vm.$emit('update:value', 'video');
    categorySelector.vm.$emit('change', 'video');
    await flushPromises();
    expect(optionIds()).toContain(video.id);
    expect(optionIds()).not.toContain(ai.id);
    expect(
      wrapper.findComponent({ name: 'EditorForm' }).props('model').provider,
    ).toBe(existing.provider);
    categorySelector.vm.$emit('update:value', undefined);
    categorySelector.vm.$emit('change', undefined);
    await flushPromises();
    expect(optionIds()).toEqual(expect.arrayContaining([ai.id, video.id]));
  });

  it('已停用的平台保留关联，清空后按自定义平台保存', async () => {
    const record = {
      ...existing,
      providerId: '900719925474099402',
      providerName: '已停用平台',
    };
    api.update.mockResolvedValue(record);
    const wrapper = render(record);
    await flushPromises();
    const option = wrapper
      .findAllComponents({ name: 'EditorOption' })
      .find((item) => item.props('value') === record.providerId)!;
    expect(option.attributes('disabled')).toBeDefined();
    wrapper.findComponent({ name: 'EditorForm' }).props('model').remark = '修改';
    submit(wrapper);
    await flushPromises();
    expect(api.update).toHaveBeenLastCalledWith({ id: record.id, remark: '修改' });
    const reopened = render(record);
    await flushPromises();
    const selector = reopened.findAllComponents({ name: 'EditorSelect' })[1]!;
    selector.vm.$emit('update:value', undefined);
    selector.vm.$emit('change', undefined);
    await flushPromises();
    submit(reopened);
    await flushPromises();
    expect(api.update).toHaveBeenLastCalledWith({
      id: record.id,
      providerId: null,
    });
  });

  it('平台加载失败显示重试，重试成功恢复选项', async () => {
    api.providers
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce([]);
    const wrapper = render(existing);
    await flushPromises();
    expect(wrapper.get('[role="alert"]').text()).toContain('平台加载失败');
    await wrapper.get('[role="alert"] button').trigger('click');
    await flushPromises();
    expect(api.providers).toHaveBeenCalledTimes(2);
    expect(wrapper.find('[role="alert"]').exists()).toBe(false);
  });

  it('从首页新增默认固定，编辑时可单独取消固定并保留续费设置', async () => {
    const wrapper = mount(MembershipFormModal, {
      props: { open: true, defaultPinned: true },
    });
    await flushPromises();
    const pin = () =>
      wrapper
        .findAllComponents({ name: 'EditorField' })
        .find((item) => item.props('name') === 'isPinned')!
        .getComponent({ name: 'EditorSwitch' });
    expect(pin().props('checked')).toBe(true);
    await wrapper.setProps({ open: false });
    await wrapper.setProps({ open: true, values: existing });
    await flushPromises();
    api.update.mockResolvedValue({ ...existing, isPinned: 0 });
    pin().vm.$emit('update:checked', false);
    submit(wrapper);
    await flushPromises();
    expect(api.update).toHaveBeenCalledWith({ id: existing.id, isPinned: 0 });
  });

  it('编辑时清除日期和金额等可选字段，零值仍按数字提交', async () => {
    const wrapper = render(existing);
    await flushPromises();
    const model = wrapper.findComponent({ name: 'EditorForm' }).props('model');
    Object.assign(model, {
      startDate: undefined,
      price: undefined,
      monthlyAmount: 0,
      provider: '',
      remark: '',
    });
    submit(wrapper);
    await flushPromises();
    expect(api.update).toHaveBeenCalledWith(
      expect.objectContaining({
        startDate: null,
        price: null,
        monthlyAmount: 0,
        provider: null,
        remark: null,
      }),
    );
  });

  it('未修改时直接关闭，不提交旧数据', async () => {
    const wrapper = render(existing);
    await flushPromises();
    submit(wrapper);
    await flushPromises();
    expect(api.update).not.toHaveBeenCalled();
    expect(wrapper.emitted('saved')).toBeUndefined();
    expect(wrapper.emitted('update:open')).toEqual([[false]]);
  });

  it('完整回填后仅提交改动的备注，保留其他端更新并发出服务端结果', async () => {
    const latest = {
      ...existing,
      price: 200,
      providerId: '900719925474099401',
      expiryDate: '2027-02-01',
    };
    const saved = { ...latest, remark: '修改备注', remainingDays: '88' };
    api.update.mockResolvedValue(saved);
    const wrapper = render(existing);
    await flushPromises();
    const model = wrapper.findComponent({ name: 'EditorForm' }).props('model');
    expect(model).toMatchObject({
      id: existing.id,
      name: existing.name,
      category: existing.category,
      provider: existing.provider,
      color: existing.color,
      price: 120,
      billingCycle: 'year',
      monthlyAmount: 8,
      autoRenew: true,
      isPinned: true,
      remark: existing.remark,
    });
    expect(model.startDate.format('YYYY-MM-DD')).toBe(existing.startDate);
    expect(model.expiryDate.format('YYYY-MM-DD')).toBe(existing.expiryDate);
    expect(
      wrapper
        .findAllComponents({ name: 'EditorField' })
        .map((field) => field.props('name')),
    ).toEqual([
      'name',
      'category',
      'providerId',
      'provider',
      'startDate',
      'expiryDate',
      'price',
      'billingCycle',
      'monthlyAmount',
      'color',
      'autoRenew',
      'isPinned',
      'remark',
    ]);
    await wrapper.setProps({ values: latest });
    model.remark = saved.remark;
    submit(wrapper);
    await flushPromises();
    expect(api.update).toHaveBeenCalledExactlyOnceWith({
      id: existing.id,
      remark: saved.remark,
    });
    expect(api.create).not.toHaveBeenCalled();
    expect(wrapper.emitted('saved')).toEqual([[saved]]);
    expect(wrapper.emitted('update:open')).toEqual([[false]]);
  });

  it('年付改为终生只清空到期日、月均和自动续费，保留价格和固定状态', async () => {
    const wrapper = render(existing);
    await flushPromises();
    const fields = () => wrapper.findAllComponents({ name: 'EditorField' });
    const field = fields().find(
      (item) => item.props('name') === 'billingCycle',
    )!;
    expect(field.text()).toContain('终生');
    const selector = field.getComponent({ name: 'EditorSelect' });
    selector.vm.$emit('update:value', 'lifetime');
    selector.vm.$emit('change', 'lifetime');
    await flushPromises();
    const visible = fields().map((item) => item.props('name'));
    for (const key of ['expiryDate', 'monthlyAmount', 'autoRenew']) {
      expect(visible).not.toContain(key);
    }
    expect(visible).toContain('isPinned');
    submit(wrapper);
    await flushPromises();
    expect(api.update).toHaveBeenCalledExactlyOnceWith({
      id: existing.id,
      billingCycle: 'lifetime',
      expiryDate: null,
      monthlyAmount: 0,
      autoRenew: 0,
    });
  });

  it.each([
    ['two_months', '两月', 2.01, 1.01],
    ['two_years', '两年', 100, 4.17],
    ['three_years', '三年', 100, 2.78],
    ['five_years', '五年', 100, 1.67],
  ] as const)(
    '选择 %s 后按周期折算并提交月均',
    async (billingCycle, label, price, monthlyAmount) => {
      const wrapper = render({ ...existing, price });
      await flushPromises();
      const field = wrapper
        .findAllComponents({ name: 'EditorField' })
        .find((item) => item.props('name') === 'billingCycle')!;
      const option = field
        .findAllComponents({ name: 'EditorOption' })
        .find((item) => item.props('value') === billingCycle);
      expect(option?.text()).toBe(label);
      const selector = field.getComponent({ name: 'EditorSelect' });
      selector.vm.$emit('update:value', billingCycle);
      selector.vm.$emit('change', billingCycle);
      submit(wrapper);
      await flushPromises();
      expect(api.update).toHaveBeenCalledWith({
        id: existing.id,
        billingCycle,
        monthlyAmount,
      });
    },
  );

  it('重新打开新增时清除旧记录，日期快捷操作和月均计算仍有效', async () => {
    const wrapper = render(existing);
    await wrapper.setProps({ open: false });
    await wrapper.setProps({ open: true, values: undefined });
    await flushPromises();
    expect(
      wrapper.findComponent({ name: 'EditorForm' }).props('model'),
    ).toMatchObject({
      name: '',
      billingCycle: 'month',
      autoRenew: false,
      isPinned: false,
    });
    expect(wrapper.findComponent({ name: 'EditorDelete' }).exists()).toBe(
      false,
    );
    wrapper
      .findAllComponents({ name: 'EditorInput' })[0]!
      .vm.$emit('update:value', '新会员');
    wrapper
      .findAllComponents({ name: 'EditorDate' })[0]!
      .vm.$emit('update:value', dayjs('2026-03-01'));
    await wrapper
      .findAll('button')
      .find((button) => button.text() === '1年')!
      .trigger('click');
    const price = wrapper.findAllComponents({ name: 'EditorNumber' })[0]!;
    price.vm.$emit('update:value', 120);
    wrapper
      .findAllComponents({ name: 'EditorSelect' })[2]!
      .vm.$emit('update:value', 'year');
    price.vm.$emit('change', 120);
    const saved = { ...existing, id: '900719925474099400', name: '新会员' };
    api.create.mockResolvedValue(saved);
    submit(wrapper);
    await flushPromises();
    expect(api.create).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        id: undefined,
        name: '新会员',
        category: 'AI',
        startDate: '2026-03-01',
        expiryDate: '2027-03-01',
        price: 120,
        billingCycle: 'year',
        monthlyAmount: 10,
        autoRenew: 0,
        isPinned: 0,
      }),
    );
    expect(api.update).not.toHaveBeenCalled();
    expect(wrapper.emitted('saved')).toEqual([[saved]]);
    expect(api.clearValidate).toHaveBeenCalledTimes(2);
  });

  it('保存请求未结束时不重复提交，失败保留弹窗与编辑内容', async () => {
    let reject!: (error: Error) => void;
    api.update.mockReturnValue(
      new Promise((_, fail) => {
        reject = fail;
      }),
    );
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const wrapper = render(existing);
    wrapper.findComponent({ name: 'EditorForm' }).props('model').remark = '修改';
    submit(wrapper);
    submit(wrapper);
    await flushPromises();
    expect(api.update).toHaveBeenCalledTimes(1);
    expect(
      wrapper.findComponent({ name: 'EditorModal' }).props('confirmLoading'),
    ).toBe(true);
    reject(new Error('offline'));
    await flushPromises();
    expect(wrapper.emitted('saved')).toBeUndefined();
    expect(wrapper.emitted('update:open')).toBeUndefined();
    expect(
      wrapper.findComponent({ name: 'EditorForm' }).props('model').name,
    ).toBe(existing.name);
    expect(
      wrapper.findComponent({ name: 'EditorModal' }).props('confirmLoading'),
    ).toBe(false);
    log.mockRestore();
  });

  it('删除使用字符串 ID 并发出删除事件、关闭弹窗', async () => {
    api.remove.mockResolvedValue(undefined);
    const wrapper = render(existing);
    await wrapper.get('[data-delete]').trigger('click');
    await flushPromises();
    expect(api.remove).toHaveBeenCalledExactlyOnceWith(existing.id);
    expect(wrapper.emitted('deleted')).toEqual([[existing.id]]);
    expect(wrapper.emitted('saved')).toBeUndefined();
    expect(wrapper.emitted('update:open')).toEqual([[false]]);
  });
});
