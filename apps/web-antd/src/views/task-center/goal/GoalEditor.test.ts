import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import GoalEditor from './GoalEditor.vue';

vi.mock('ant-design-vue', () => {
  const field = {
    props: ['value', 'checked'],
    template: '<div><slot /></div>',
  };
  return {
    Button: {
      name: 'TestButton',
      emits: ['click'],
      template: '<button @click="$emit(\'click\')"><slot /></button>',
    },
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
  preview: vi.fn(),
  refresh: vi.fn(async (rows) => rows),
}));
vi.mock('#/api/core/goal', () => ({
  createGoal: api.create,
  updateGoal: api.update,
  deleteGoals: api.delete,
  previewGoalProgress: api.preview,
  refreshGoalRows: api.refresh,
}));
const existing = {
  id: '9007199254740993123',
  title: '季度目标',
  type: 4,
  status: 'in_progress' as const,
  progress: 0,
  targetValue: 24,
  currentValue: 7,
  startDate: '2026-01-12 12:34:56',
  endDate: '2026-08-19 13:20:00',
  description: '保持说明',
  tags: ['阅读', '运动'],
  isPinned: 1 as const,
};
describe('目标复用编辑器', () => {
  it('首页新增默认固定，业务页新增默认不固定，并发出服务端保存结果', async () => {
    const wrapper = mount(GoalEditor);
    wrapper.vm.open(undefined, true);
    await flushPromises();
    const form = wrapper.getComponent({ name: 'TestForm' });
    expect(form.props('model').isPinned).toBe(1);
    form.props('model').title = '首页新目标';
    api.create.mockResolvedValue({ ...existing, title: '首页新目标' });
    await wrapper.get('[data-save]').trigger('click');
    await flushPromises();
    expect(api.create).toHaveBeenCalledWith(
      expect.objectContaining({ title: '首页新目标', isPinned: 1 }),
    );
    expect(wrapper.emitted('saved')?.[0]).toEqual([
      { ...existing, title: '首页新目标' },
    ]);
    wrapper.vm.open();
    await flushPromises();
    expect(form.props('model').isPinned).toBe(0);
  });
  it('只改标题时不覆盖其他端修改的进度、日期和标签，直接展示服务端结果', async () => {
    const wrapper = mount(GoalEditor);
    wrapper.vm.open(existing);
    await flushPromises();
    const form = wrapper.getComponent({ name: 'TestForm' }).props('model');
    form.title = '新目标';
    form.tags = '阅读，运动';
    const latest = { ...existing, title: '新目标', currentValue: 12, tags: [] };
    api.update.mockResolvedValue(latest);
    await wrapper.get('[data-save]').trigger('click');
    await flushPromises();
    expect(api.update).toHaveBeenCalledWith({ id: existing.id, title: '新目标' });
    expect(api.create).not.toHaveBeenCalled();
    expect(wrapper.emitted('saved')).toEqual([[latest]]);
  });
  it('未修改直接关闭，不发请求或上报旧记录', async () => {
    const wrapper = mount(GoalEditor);
    wrapper.vm.open(existing);
    await flushPromises();
    await wrapper.get('[data-save]').trigger('click');
    await flushPromises();
    expect(api.update).not.toHaveBeenCalled();
    expect(wrapper.emitted('saved')).toBeUndefined();
    expect(wrapper.getComponent({ name: 'TestModal' }).props('open')).toBe(
      false,
    );
  });
  it('手动目标清空日期、目标值和标签，保留零进度', async () => {
    const wrapper = mount(GoalEditor);
    wrapper.vm.open(existing);
    await flushPromises();
    const form = wrapper.getComponent({ name: 'TestForm' }).props('model');
    Object.assign(form, {
      startDate: undefined,
      endDate: undefined,
      targetValue: undefined,
      currentValue: 0,
      tags: '',
    });
    api.update.mockResolvedValue(existing);
    await wrapper.get('[data-save]').trigger('click');
    await flushPromises();
    expect(api.update).toHaveBeenCalledWith({
      id: existing.id,
      startDate: null,
      endDate: null,
      targetValue: null,
      currentValue: 0,
      tags: [],
    });
  });
  it('切到查询模式提交查询配置，切回手动不回填快照中的当前值', async () => {
    const wrapper = mount(GoalEditor);
    wrapper.vm.open(existing);
    await flushPromises();
    const form = wrapper.getComponent({ name: 'TestForm' });
    const query = {
      progressMode: 'graphql' as const,
      progressQuery: 'query P { progress { count } }',
      progressValuePath: 'progress.count',
      progressVariables: '{}',
      progressVariableBindings: '{}',
    };
    Object.assign(form.props('model'), query);
    api.update.mockResolvedValue({ ...existing, ...query });
    await wrapper.get('[data-save]').trigger('click');
    await flushPromises();
    expect(api.update).toHaveBeenCalledWith({ id: existing.id, ...query });
    wrapper.vm.open({ ...existing, ...query });
    await flushPromises();
    form.props('model').progressMode = 'manual';
    api.update.mockResolvedValue(existing);
    await wrapper.get('[data-save]').trigger('click');
    await flushPromises();
    expect(api.update).toHaveBeenLastCalledWith({
      id: existing.id,
      progressMode: 'manual',
    });
  });
  it('删除使用字符串ID，成功后关闭并通知父页面', async () => {
    api.delete.mockResolvedValue(undefined);
    const wrapper = mount(GoalEditor);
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
  it('自定义查询预览与保存保留变量和路径，不提交手动当前值', async () => {
    const wrapper = mount(GoalEditor);
    wrapper.vm.open({
      ...existing,
      progressMode: 'graphql',
      progressQuery:
        'query P($start:String!,$end:String!,$category:String!){progress:timeRecordStats(where:{date:{_gte:$start,_lt:$end},category:{id:{_eq:$category}}}){count}}',
      progressVariables: '{"category":"9007199254740993"}',
      progressVariableBindings:
        '{"start":"goal.startDate","end":"goal.endDateExclusive"}',
      progressValuePath: 'progress.count',
      targetOperator: 'gt',
    });
    await flushPromises();
    api.preview.mockResolvedValue({
      currentValue: 25,
      achieved: false,
      progressPercent: 25,
      variables: {},
    });
    await wrapper.getComponent({ name: 'TestButton' }).trigger('click');
    await flushPromises();
    expect(api.preview).toHaveBeenCalledWith(
      expect.objectContaining({
        progressVariables: '{"category":"9007199254740993"}',
        progressVariableBindings:
          '{"start":"goal.startDate","end":"goal.endDateExclusive"}',
        progressValuePath: 'progress.count',
        targetOperator: 'gt',
      }),
    );
    expect(wrapper.get('[role="status"]').text()).toContain('当前值 25');
    expect(wrapper.text()).not.toContain('固定变量 JSON');
    expect(wrapper.text()).not.toContain('日期绑定 JSON');
    wrapper.getComponent({ name: 'TestForm' }).props('model').description =
      '更新说明';
    api.update.mockResolvedValue(existing);
    await wrapper.get('[data-save]').trigger('click');
    await flushPromises();
    expect(api.update).toHaveBeenCalledWith({
      id: existing.id,
      description: '更新说明',
    });
  });
});
