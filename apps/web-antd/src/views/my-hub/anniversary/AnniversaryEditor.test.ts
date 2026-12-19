import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import AnniversaryEditor from './AnniversaryEditor.vue';

vi.mock('@vben/common-ui', () => ({
  VbenIcon: { props: ['icon'], template: '<i :data-icon="icon" />' },
}));
vi.mock('ant-design-vue', () => {
  const field = {
    props: ['value', 'checked'],
    template: '<div><slot /></div>',
  };
  return {
    DatePicker: field,
    FormItem: field,
    Input: { ...field, TextArea: field },
    InputNumber: field,
    Select: field,
    SelectOption: field,
    Switch: field,
    message: { success: vi.fn() },
    Form: {
      name: 'TestForm',
      props: ['model'],
      methods: { validate: async () => {} },
      template: '<form><slot /></form>',
    },
  };
});
vi.mock('#/components/app-modal', () => ({
  AppModal: {
    name: 'TestModal',
    props: ['open', 'confirmLoading'],
    emits: ['ok'],
    template:
      '<div><slot /><slot name="footer-leading" /><button data-save @click="$emit(\'ok\')">save</button></div>',
  },
  AppModalFooter: {
    emits: ['confirm'],
    template:
      '<div><slot name="leading" /><button data-footer-save @click="$emit(\'confirm\')">save</button></div>',
  },
  AppModalDelete: {
    props: ['action'],
    template: '<button data-delete @click="action()">delete</button>',
  },
}));
enableAutoUnmount(afterEach);
beforeEach(() => {
  vi.clearAllMocks();
});
const api = vi.hoisted(() => ({
  create: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
}));
vi.mock('#/api/my-hub/anniversary', () => ({
  createAnniversaryRecord: api.create,
  updateAnniversaryRecord: api.update,
  deleteAnniversaryRecords: api.delete,
}));
const existing = {
  id: '9007199254740993999',
  title: '过去的倒数日',
  targetDate: '2025-01-02',
  type: 'countdown' as const,
  remark: '保持备注',
  icon: '🎂',
  color: 'from-cyan-400 to-blue-500',
  isPinned: 1 as const,
};
describe('纪念日复用编辑器', () => {
  it('首页新增默认固定，业务页新增默认不固定，并传递保存结果', async () => {
    const wrapper = mount(AnniversaryEditor);
    wrapper.vm.open(undefined, true);
    await flushPromises();
    const form = wrapper.getComponent({ name: 'TestForm' });
    expect(form.props('model').isPinned).toBe(1);
    form.props('model').title = '新纪念日';
    api.create.mockResolvedValue({ ...existing, title: '新纪念日' });
    await wrapper.get('[data-footer-save]').trigger('click');
    await flushPromises();
    expect(api.create).toHaveBeenCalledWith(
      expect.objectContaining({ title: '新纪念日', isPinned: 1, icon: '🎁' }),
    );
    expect(wrapper.emitted('saved')?.[0]).toEqual([
      { ...existing, title: '新纪念日' },
    ]);
    wrapper.vm.open();
    await flushPromises();
    expect(form.props('model').isPinned).toBe(0);
  });
  it('展示十个快捷图标，新增默认选中礼物，改选后只保存对应字符', async () => {
    const wrapper = mount(AnniversaryEditor);
    wrapper.vm.open();
    await flushPromises();
    const choices = wrapper.findAll('button[aria-pressed]');
    expect(choices.map((button) => button.attributes('aria-label'))).toEqual([
      '礼物',
      '生日',
      '爱心',
      '婚姻',
      '家',
      '成长',
      '飞机',
      '钥匙',
      '奖杯',
      '星光',
    ]);
    expect(wrapper.get('[aria-label="礼物"]').attributes('aria-pressed')).toBe(
      'true',
    );
    await wrapper.get('[aria-label="婚姻"]').trigger('click');
    expect(wrapper.get('[data-icon]').attributes('data-icon')).toBe(
      'ph:intersect-duotone',
    );
    await wrapper.get('[data-footer-save]').trigger('click');
    await flushPromises();
    expect(api.create).toHaveBeenCalledWith(
      expect.objectContaining({ icon: '💍' }),
    );
  });
  it('非快捷项的礼花正常回显，编辑保存不改变原图标', async () => {
    const wrapper = mount(AnniversaryEditor);
    const record = { ...existing, icon: '🎉' };
    api.update.mockResolvedValue(record);
    wrapper.vm.open(record);
    await flushPromises();
    expect(wrapper.findAll('[data-icon="ph:confetti-duotone"]')).toHaveLength(
      1,
    );
    expect(wrapper.find('button[aria-pressed="true"]').exists()).toBe(false);
    expect(wrapper.findAll('button[aria-pressed]')).toHaveLength(10);
    await wrapper.get('[data-footer-save]').trigger('click');
    await flushPromises();
    expect(api.update).toHaveBeenCalledWith(record);
  });
  it('打开图库、返回和选择扩展图标都保留草稿，按保存后才写入', async () => {
    const wrapper = mount(AnniversaryEditor);
    wrapper.vm.open(existing);
    await flushPromises();
    const model = wrapper.getComponent({ name: 'TestForm' }).props('model');
    model.title = '毕业两周年';
    const openLibrary = () =>
      wrapper
        .findAll('button')
        .find((button) => button.text().includes('全部图标'))!
        .trigger('click');
    await openLibrary();
    expect(wrapper.findAll('.picker-grid button')).toHaveLength(60);
    await wrapper.get('[aria-label="返回编辑"]').trigger('click');
    expect(model.icon).toBe(existing.icon);
    await openLibrary();
    await wrapper.get('[aria-label="纪念日"]').trigger('click');
    expect(wrapper.get('[data-icon]').attributes('data-icon')).toBe(
      'ph:calendar-heart-duotone',
    );
    expect(api.update).not.toHaveBeenCalled();
    const updated = { ...existing, title: '毕业两周年', icon: '💟' };
    api.update.mockResolvedValue(updated);
    await wrapper.get('[data-footer-save]').trigger('click');
    await flushPromises();
    expect(api.update).toHaveBeenCalledWith(updated);
  });
  it('已有记录保存保留日期、原类型、备注、图标、主题与固定状态', async () => {
    const wrapper = mount(AnniversaryEditor);
    wrapper.vm.open(existing);
    await flushPromises();
    api.update.mockResolvedValue(existing);
    await wrapper.get('[data-footer-save]').trigger('click');
    await flushPromises();
    expect(api.update).toHaveBeenCalledWith(existing);
    expect(api.create).not.toHaveBeenCalled();
    expect(wrapper.emitted('saved')).toEqual([[existing]]);
  });
  it('删除使用字符串ID，成功后关闭并通知父页面', async () => {
    api.delete.mockResolvedValue(undefined);
    const wrapper = mount(AnniversaryEditor);
    wrapper.vm.open(existing);
    await flushPromises();
    await wrapper.get('[data-delete]').trigger('click');
    await flushPromises();
    expect(api.delete).toHaveBeenCalledWith([existing.id]);
    expect(wrapper.emitted('deleted')).toEqual([[existing.id]]);
    expect(wrapper.getComponent({ name: 'TestModal' }).props('open')).toBe(
      false,
    );
  });
});
