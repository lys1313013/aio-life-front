import type { TimeSlot } from '../types';

import { flushPromises, shallowMount } from '@vue/test-utils';

import { Button, Form, message } from 'ant-design-vue';
import { describe, expect, it, vi } from 'vitest';

import TimeSlotEditForm from './TimeSlotEditForm.vue';
import TimeWheelPicker from './TimeWheelPicker.vue';

vi.mock('#/api/core/time-tracker', () => ({ getRelateTypes: async () => [] }));
vi.mock('#/api/core/exerciseRecord', () => ({
  getExerciseTypes: async () => [],
}));
vi.mock('@vben/icons', () => ({ createIconifyIcon: () => 'span' }));

function mountForm(
  startMinute: number,
  endMinute: number,
  existingSlots: TimeSlot[] = [],
) {
  return shallowMount(TimeSlotEditForm, {
    props: {
      slot: {
        id: 'current',
        date: '2026-09-12',
        categoryId: 'read',
        startMinute,
        endMinute,
      },
      categories: [{ id: 'read', name: '读书', color: '#1890ff' }],
      existingSlots,
    },
    global: {
      renderStubDefaultSlot: true,
      stubs: {
        TimeWheelPicker: false,
        APopover: { template: '<div><slot /></div>' },
        AForm: {
          props: ['model', 'rules', 'disabled'],
          emits: ['finish'],
          methods: { validate: () => Promise.resolve() },
          template: '<form><slot /></form>',
        },
        AInput: { inheritAttrs: false, template: '<div />' },
        AInputNumber: {
          inheritAttrs: false,
          props: ['value'],
          emits: ['update:value'],
          template: '<div />',
        },
      },
    },
  });
}

function getEndTimeValue(wrapper: ReturnType<typeof mountForm>): string {
  return wrapper.findAllComponents(TimeWheelPicker)[1]!.props('value');
}

describe('时迹编辑器的闭区间输入', () => {
  it('开始与结束选择器使用当前表单和相邻记录计算禁选范围', async () => {
    const wrapper = mountForm(600, 659, [
      {
        id: 'previous',
        date: '2026-09-12',
        categoryId: 'read',
        startMinute: 540,
        endMinute: 599,
      },
      {
        id: 'next',
        date: '2026-09-12',
        categoryId: 'read',
        startMinute: 680,
        endMinute: 700,
      },
    ]);
    const [start, end] = wrapper.findAllComponents(TimeWheelPicker);
    expect(start!.props('ranges')).toEqual([
      { min: 0, max: 539 },
      { min: 600, max: 679 },
      { min: 701, max: 1439 },
    ]);
    expect([end!.props('min'), end!.props('max')]).toEqual([600, 679]);
    end!.vm.$emit('update:value', '11:10');
    await wrapper.vm.$nextTick();
    expect(end!.props('value')).toBe('11:10');
    start!.vm.$emit('update:value', '12:00');
    await wrapper.vm.$nextTick();
    expect(end!.props('value')).toBe('13:10');
    expect([end!.props('min'), end!.props('max')]).toEqual([720, 1439]);
    wrapper.unmount();
  });

  it('手输跨段不受中间值影响，已占用分钟不能提交', async () => {
    const wrapper = mountForm(0, 659, [
      {
        id: 'other',
        date: '2026-09-12',
        startMinute: 660,
        endMinute: 720,
        categoryId: 'read',
      },
    ]);
    const start = wrapper.get('input[aria-label="开始时间"]');
    await start.trigger('focus');
    for (const value of ['1', '13', '130', '1300']) await start.setValue(value);
    await start.trigger('blur');
    expect(getEndTimeValue(wrapper)).toBe('23:59');
    await start.setValue('12:00');
    expect(start.attributes('aria-invalid')).toBe('true');
    expect(wrapper.get('[aria-label="记录时长"]').text()).toBe('—');
    wrapper.unmount();
  });

  it('直接手输立即更新闭区间时长，保存使用输入框的当前值', async () => {
    const wrapper = mountForm(540, 540);
    expect(wrapper.get('[aria-label="记录时长"]').text()).toBe('1分');
    const start = wrapper.get('input[aria-label="开始时间"]');
    const end = wrapper.get('input[aria-label="结束时间"]');
    await end.setValue('10:00');
    expect(wrapper.get('[aria-label="记录时长"]').text()).toBe('1小时1分');
    await start.setValue('9:30');
    expect(wrapper.get('[aria-label="记录时长"]').text()).toBe('31分');
    await end.setValue('09:');
    expect(wrapper.get('[aria-label="记录时长"]').text()).toBe('—');
    await end.setValue('0959');
    expect(wrapper.get('[aria-label="记录时长"]').text()).toBe('30分');
    expect(wrapper.emitted('save')).toBeUndefined();
    wrapper.findComponent(Form).vm.$emit('finish');
    await flushPromises();
    expect(wrapper.emitted('save')).toEqual([
      [
        expect.objectContaining({
          id: 'current',
          categoryId: 'read',
          startMinute: 570,
          endMinute: 599,
        }),
      ],
    ]);
    wrapper.unmount();
  });

  it('同一条时迹从日列表切到完整详情后，提交保留详情备注', async () => {
    const wrapper = mountForm(540, 569);
    const slot = { ...wrapper.props('slot'), description: '模拟详情备注' };
    await wrapper.setProps({ slot });
    await wrapper.setProps({ slot: { ...slot, title: '只改标题' } });
    wrapper.getComponent(Form).vm.$emit('finish');
    await flushPromises();
    expect(wrapper.emitted('save')).toEqual([
      [
        expect.objectContaining({
          title: '只改标题',
          description: '模拟详情备注',
        }),
      ],
    ]);
    wrapper.unmount();
  });

  it('切换日期时重置手动修改的时间，即使两天推荐时间相同', async () => {
    const wrapper = mountForm(540, 569);
    wrapper
      .findAllComponents(TimeWheelPicker)[1]!
      .vm.$emit('update:value', '11:00');
    await wrapper.vm.$nextTick();
    expect(getEndTimeValue(wrapper)).toBe('11:00');
    await wrapper.setProps({
      slot: { ...wrapper.props('slot'), date: '2026-09-13' },
    });
    expect(getEndTimeValue(wrapper)).toBe('09:29');
    wrapper.unmount();
  });

  it('23:59 的记录保持 1 分钟，校验允许开始等于结束', async () => {
    const wrapper = mountForm(1439, 1439);
    expect(getEndTimeValue(wrapper)).toBe('23:59');
    expect(wrapper.get('[aria-label="记录时长"]').text()).toBe('1分');
    const rules = wrapper.findComponent(Form).props('rules')?.endMinute;
    const rule = Array.isArray(rules)
      ? rules.find((item) => item.validator)
      : rules;
    if (!rule?.validator) throw new Error('缺少结束时间校验');
    await expect(
      rule.validator(rule, undefined, () => {}),
    ).resolves.toBeUndefined();
    wrapper.unmount();
  });

  it('结束早于开始时阻止保存', async () => {
    const wrapper = mountForm(600, 599);
    const rules = wrapper.findComponent(Form).props('rules')?.endMinute;
    const rule = Array.isArray(rules)
      ? rules.find((item) => item.validator)
      : rules;
    if (!rule?.validator) throw new Error('缺少结束时间校验');
    await expect(rule.validator(rule, undefined, () => {})).rejects.toThrow(
      '可选范围 10:00–23:59',
    );
    wrapper.unmount();
  });

  it('保存中禁用编辑和提交', async () => {
    const wrapper = mountForm(540, 569);
    await wrapper.setProps({ busy: true });
    expect(wrapper.findComponent(Form).props('disabled')).toBe(true);
    expect(
      wrapper.get('[aria-label="选择分类"]').attributes('disabled'),
    ).toBeDefined();
    wrapper.findComponent(Button).vm.$emit('click');
    await wrapper.vm.$nextTick();
    expect(wrapper.emitted('save')).toBeUndefined();
    wrapper.unmount();
  });
});

describe('二级运动分类', () => {
  it('保留已有明细并拒绝把缺少类型的行当成删除', async () => {
    const wrapper = mountForm(540, 569);
    const warning = vi.spyOn(message, 'error').mockImplementation(vi.fn());
    try {
      const slot = wrapper.props('slot');
      const item = { id: '9223372036854775001', exerciseTypeId: '' };
      await wrapper.setProps({ slot: { ...slot, exercises: [item] } });
      wrapper.findComponent(Form).vm.$emit('finish');
      await flushPromises();
      expect(warning).toHaveBeenCalledWith('请补全运动类型或删除对应明细');
      expect(wrapper.emitted('save')).toBeUndefined();

      const exercises = [{ ...item, exerciseTypeId: '9223372036854775002' }];
      await wrapper.setProps({ slot: { ...slot, exercises } });
      wrapper.findComponent(Form).vm.$emit('finish');
      await flushPromises();
      expect(wrapper.emitted('save')).toEqual([
        [
          expect.objectContaining({
            exercises: [{ ...exercises[0], exerciseCount: 0 }],
          }),
        ],
      ]);
    } finally {
      warning.mockRestore();
      wrapper.unmount();
    }
  });

  it('选择跑步子分类时保留运动明细录入', async () => {
    const wrapper = mountForm(540, 569);
    await wrapper.setProps({
      slot: {
        id: 'current',
        date: '2026-09-12',
        categoryId: 'running',
        startMinute: 540,
        endMinute: 569,
      },
      categories: [
        { id: 'sports', name: '运动', color: '#52c41a', parentId: null },
        { id: 'running', name: '跑步', color: '#52c41a', parentId: 'sports' },
      ],
    });
    expect(wrapper.text()).toContain('运动明细');
    expect(wrapper.get('.category-name-small').text()).toBe('跑步');
    wrapper.unmount();
  });
});
