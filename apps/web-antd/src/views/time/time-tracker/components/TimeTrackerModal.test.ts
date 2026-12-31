import { flushPromises, mount } from '@vue/test-utils';

import { DatePicker } from 'ant-design-vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useMediaTimeChanges } from '#/composables/useMediaTimeChanges';

import TimeSlotEditForm from './TimeSlotEditForm.vue';
import TimeTrackerModal from './TimeTrackerModal.vue';

const mocks = vi.hoisted(() => ({
  listCategories: vi.fn(),
  save: vi.fn(),
  update: vi.fn(),
  recommendNext: vi.fn(),
  query: vi.fn(),
  getById: vi.fn(),
  info: vi.fn(),
  error: vi.fn(),
  loading: vi.fn(),
  hideLoading: vi.fn(),
}));

vi.mock('#/api/core/time-tracker', () => ({
  recommendNext: mocks.recommendNext,
  query: mocks.query,
  getById: mocks.getById,
  deleteData: vi.fn(),
  save: mocks.save,
  update: mocks.update,
}));

vi.mock('#/api/core/time-tracker-category', () => ({
  listCategories: mocks.listCategories,
}));

vi.mock('ant-design-vue', () => ({
  message: { info: mocks.info, open: mocks.loading, error: mocks.error },
  DatePicker: {
    props: ['value', 'disabled'],
    emits: ['change'],
    template: '<input data-test="date" :value="value" :disabled="disabled" />',
  },
  Modal: {
    props: ['open'],
    template: '<div v-if="open" data-test="modal"><slot /></div>',
  },
  Button: { template: '<button><slot /></button>' },
  Popconfirm: { template: '<div><slot /></div>' },
  Spin: { template: '<div><slot /></div>' },
}));

vi.mock('./TimeSlotEditForm.vue', () => ({
  default: {
    props: ['slot', 'categories', 'existingSlots'],
    template: '<div data-test="editor" />',
  },
}));

function recommendation(startMinute: number, endMinute: number) {
  return {
    id: '',
    date: '2026-09-12',
    categoryId: 'read',
    startMinute,
    endMinute,
  };
}

describe('新增时迹前检查当天剩余时间', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.query.mockResolvedValue([]);
    mocks.listCategories.mockResolvedValue([]);
    mocks.loading.mockReturnValue(mocks.hideLoading);
    mocks.getById.mockResolvedValue({});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('挂载不查询分类，打开时复用当前页面的分类快照', async () => {
    const categoryOptions = [{ id: 'read', name: '阅读', color: '#445566' }];
    const wrapper = mount(TimeTrackerModal, { props: { categoryOptions } });
    await flushPromises();
    expect(mocks.listCategories).not.toHaveBeenCalled();
    const slot = { ...recommendation(30, 59), id: '9007199254740993' };
    await wrapper.vm.open(slot, slot.date, [slot]);
    await flushPromises();
    expect(mocks.listCategories).not.toHaveBeenCalled();
    expect(wrapper.getComponent(TimeSlotEditForm).props('categories')).toEqual(
      categoryOptions,
    );
    wrapper.unmount();
  });

  it('满日仅提示，等待检查结果时也不创建编辑弹窗', async () => {
    const result = {
      recommend: null,
      records: [{ startMinute: 0, endMinute: 1439 }],
    };
    let resolve!: (value: typeof result) => void;
    mocks.recommendNext.mockReturnValue(
      new Promise((done) => {
        resolve = done;
      }),
    );
    const wrapper = mount(TimeTrackerModal);

    const opening = wrapper.vm.open(undefined, '2026-09-12');
    await wrapper.vm.$nextTick();
    expect(wrapper.find('[data-test="modal"]').exists()).toBe(false);
    expect(wrapper.findComponent(TimeSlotEditForm).exists()).toBe(false);
    expect(mocks.loading).toHaveBeenCalled();

    await wrapper.vm.open(undefined, '2026-09-12');
    expect(mocks.recommendNext).toHaveBeenCalledTimes(1);
    resolve(result);
    await opening;
    await wrapper.vm.$nextTick();
    expect(mocks.info).toHaveBeenCalledWith(
      expect.objectContaining({ content: '该天已录入完毕' }),
    );
    expect(mocks.hideLoading).toHaveBeenCalled();
    expect(mocks.query).not.toHaveBeenCalled();
    expect(wrapper.findComponent(TimeSlotEditForm).exists()).toBe(false);
    expect(wrapper.find('[data-test="modal"]').exists()).toBe(false);
    wrapper.unmount();
  });

  it.each([1439, 719])('只剩第 %i 分钟时仍允许新增', async (minute) => {
    mocks.recommendNext.mockResolvedValue({
      recommend: recommendation(minute, minute),
      records: [],
    });
    const wrapper = mount(TimeTrackerModal);
    await wrapper.vm.open(undefined, '2026-09-12');
    await wrapper.vm.$nextTick();
    expect(mocks.recommendNext).toHaveBeenCalledWith({ date: '2026-09-12' });
    expect(wrapper.find('[data-test="modal"]').exists()).toBe(true);
    expect(wrapper.findComponent(TimeSlotEditForm).props('slot')).toMatchObject(
      { startMinute: minute, endMinute: minute },
    );
    expect(mocks.info).not.toHaveBeenCalled();
    wrapper.unmount();
  });

  it('公共分类按 preset 标记区分，长 ID 保留为字符串', async () => {
    const presets = [true, false, false];
    mocks.listCategories.mockResolvedValue(
      presets.map((preset, index) => ({
        id: `922337203685477580${index}`,
        preset,
        name: `分类 ${index}`,
        color: '#123456',
        isTrackTime: 1,
        isEnabled: 1,
      })),
    );
    mocks.recommendNext.mockResolvedValue({
      recommend: recommendation(540, 569),
      records: [],
    });
    const wrapper = mount(TimeTrackerModal);
    await wrapper.vm.open(undefined, '2026-09-12', []);
    await flushPromises();
    expect(
      wrapper.findComponent(TimeSlotEditForm).props('categories'),
    ).toMatchObject([
      { id: '9223372036854775800', categoryType: 'public' },
      { id: '9223372036854775801', categoryType: 'private' },
      { id: '9223372036854775802', categoryType: 'private' },
    ]);
    wrapper.unmount();
  });

  it('普通空闲区间检查完成后打开预填的新增表单', async () => {
    mocks.recommendNext.mockResolvedValue({
      recommend: recommendation(540, 569),
      records: [],
    });
    const wrapper = mount(TimeTrackerModal);
    await wrapper.vm.open(undefined, '2026-09-12', []);
    await wrapper.vm.$nextTick();
    expect(wrapper.findComponent(TimeSlotEditForm).props('slot')).toMatchObject(
      { startMinute: 540, endMinute: 569 },
    );
    expect(mocks.query).not.toHaveBeenCalled();
    wrapper.unmount();
  });

  it('检查失败保持弹窗关闭，并允许再次点击重试', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mocks.recommendNext.mockRejectedValueOnce(new Error('network'));
    const wrapper = mount(TimeTrackerModal);
    await wrapper.vm.open(undefined, '2026-09-12');
    expect(wrapper.findComponent(TimeSlotEditForm).exists()).toBe(false);
    expect(mocks.hideLoading).toHaveBeenCalled();
    expect(mocks.info).not.toHaveBeenCalled();

    mocks.recommendNext.mockResolvedValue({
      recommend: recommendation(0, 29),
      records: [],
    });
    await wrapper.vm.open(undefined, '2026-09-12');
    await wrapper.vm.$nextTick();
    expect(wrapper.findComponent(TimeSlotEditForm).exists()).toBe(true);
    wrapper.unmount();
  });

  it('全天已满仍可编辑已有记录', async () => {
    const record = { ...recommendation(0, 1439), id: 'existing' };
    const wrapper = mount(TimeTrackerModal);
    await wrapper.vm.open(record, undefined, [record]);
    await wrapper.vm.$nextTick();
    expect(wrapper.findComponent(TimeSlotEditForm).props('slot')).toMatchObject(
      record,
    );
    expect(mocks.recommendNext).not.toHaveBeenCalled();
    expect(mocks.info).not.toHaveBeenCalled();
    wrapper.unmount();
  });
});

describe('时迹服务端 ID', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.query.mockResolvedValue([]);
    mocks.listCategories.mockResolvedValue([]);
    mocks.loading.mockReturnValue(mocks.hideLoading);
  });

  it('新增不发送临时 ID，成功事件使用后端返回的 ID', async () => {
    mocks.recommendNext.mockResolvedValue({
      recommend: recommendation(540, 569),
    });
    mocks.save.mockResolvedValue('2099999999999999999');
    const wrapper = mount(TimeTrackerModal);
    await wrapper.vm.open(undefined, '2026-09-12', []);
    const editor = wrapper.findComponent(TimeSlotEditForm);
    expect(editor.props('slot').id).toBe('');
    editor.vm.$emit('save', {
      ...recommendation(540, 569),
      id: 'client-id',
      title: '',
    });
    await flushPromises();
    expect(mocks.save.mock.calls.at(-1)?.[0]).not.toHaveProperty('id');
    expect(wrapper.emitted('success')?.[0]?.[0]).toMatchObject({
      action: 'add',
      slot: { id: '2099999999999999999' },
    });
    wrapper.unmount();
  });
  it('保存时再次核对当天，保留草稿并同步另一端新增的占用分钟', async () => {
    const record = { ...recommendation(540, 569), id: 'current' };
    const other = { ...recommendation(569, 600), id: 'other' };
    mocks.getById.mockResolvedValue(record);
    mocks.query.mockResolvedValue([record, other]);
    const wrapper = mount(TimeTrackerModal);
    await wrapper.vm.open(record, undefined, [record]);
    const editor = wrapper.findComponent(TimeSlotEditForm);
    editor.vm.$emit('save', { ...record, title: '保留' });
    await flushPromises();
    expect(mocks.update).not.toHaveBeenCalled();
    expect(editor.props('existingSlots')).toEqual([record, other]);
    expect(mocks.error).toHaveBeenCalledWith('时间与已有记录重叠，请重新选择');
    wrapper.unmount();
  });
  it.each([
    [1, 'reading'],
    [2, 'movie'],
  ] as const)(
    '解除关联 %s 显式清空两个字段，未修改的运动明细不重发',
    async (relateType, key) => {
      const onMediaChange = vi.fn();
      const stop = useMediaTimeChanges().on(onMediaChange);
      const record = {
        ...recommendation(540, 569),
        id: 'current',
        relateId: '123',
        relateType,
        exerciseVersion: 'initial',
        exercises: [{ id: '456', exerciseTypeId: '789', exerciseCount: 12 }],
      };
      mocks.getById.mockResolvedValue(record);
      const wrapper = mount(TimeTrackerModal);
      await wrapper.vm.open(record, undefined, [record]);
      wrapper.findComponent(TimeSlotEditForm).vm.$emit('save', {
        ...record,
        relateId: undefined,
        relateType: undefined,
      });
      await flushPromises();
      expect(onMediaChange.mock.calls.map(([kind]) => kind)).toEqual([key]);
      stop();
      const request = mocks.update.mock.calls.at(-1)?.[0];
      expect(request).toMatchObject({ relateId: null, relateType: null });
      expect(request).not.toHaveProperty('exercises');
      expect(request).not.toHaveProperty('exerciseVersion');
      wrapper.unmount();
    },
  );
  it('清空明细只带打开时的详情版本，冲突保留弹窗且不得自动重试', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const record = { ...recommendation(540, 569), id: 'current' };
    mocks.getById.mockResolvedValue({
      ...record,
      exerciseVersion: 'opened',
      exercises: [{ id: '456', exerciseTypeId: '789', exerciseCount: 12 }],
    });
    mocks.query.mockResolvedValue([{ ...record, exerciseVersion: 'newer' }]);
    mocks.update.mockRejectedValueOnce(new Error('运动明细已变更'));
    const wrapper = mount(TimeTrackerModal);
    await wrapper.vm.open(record, undefined, [record]);
    const editor = wrapper.findComponent(TimeSlotEditForm);
    editor.vm.$emit('save', { ...record, exercises: [] });
    await flushPromises();
    expect(mocks.update).toHaveBeenCalledExactlyOnceWith({
      id: record.id,
      exerciseVersion: 'opened',
      exercises: [],
    });
    expect(wrapper.emitted('success')).toBeUndefined();
    expect(wrapper.findComponent(TimeSlotEditForm).vm).toBe(editor.vm);
    expect(mocks.getById).toHaveBeenCalledTimes(1);
    wrapper.unmount();
    log.mockRestore();
  });
  it.each([
    ['只改标题', '原备注', { title: '新标题' }],
    ['同时清空备注', '', { title: '新标题', description: null }],
  ] as const)(
    '编辑时迹%s时仅提交变化的字段',
    async (_, description, changes) => {
      const record = { ...recommendation(540, 569), id: '9007199254740993' };
      mocks.getById.mockResolvedValue({ ...record, description: '原备注' });
      mocks.update.mockResolvedValueOnce(undefined);
      const wrapper = mount(TimeTrackerModal);
      await wrapper.vm.open(record, record.date, [record]);
      wrapper.getComponent(TimeSlotEditForm).vm.$emit('save', {
        ...record,
        title: '新标题',
        description,
      });
      await flushPromises();
      expect(mocks.update).toHaveBeenCalledExactlyOnceWith({
        id: record.id,
        ...changes,
      });
      wrapper.unmount();
    },
  );
  it('编辑保留历史 ID，保存失败不发出成功事件', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const record = { ...recommendation(540, 569), id: 'legacy-id' };
    mocks.getById.mockResolvedValue(record);
    mocks.update.mockRejectedValueOnce(new Error('network'));
    const wrapper = mount(TimeTrackerModal);
    await wrapper.vm.open(record, undefined, [record]);
    wrapper
      .findComponent(TimeSlotEditForm)
      .vm.$emit('save', { ...record, title: '' });
    await flushPromises();
    expect(mocks.update.mock.calls.at(-1)?.[0].id).toBe('legacy-id');
    expect(wrapper.emitted('success')).toBeUndefined();
    expect(wrapper.find('[data-test="modal"]').exists()).toBe(true);
    wrapper.unmount();
    vi.restoreAllMocks();
  });
});

describe('录入日期选择', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.query.mockResolvedValue([]);
    mocks.listCategories.mockResolvedValue([]);
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 8, 22, 9));
    mocks.loading.mockReturnValue(mocks.hideLoading);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  const dayResult = (date: string, endMinute?: number) => ({
    recommend: { ...recommendation(600, 629), date },
    records: endMinute === undefined ? [] : [{ startMinute: 0, endMinute }],
  });

  it('首页新增只查询今天并使用今天的日期', async () => {
    mocks.recommendNext.mockResolvedValue(dayResult('2026-09-22'));
    const wrapper = mount(TimeTrackerModal);
    await wrapper.vm.open();
    expect(mocks.recommendNext).toHaveBeenCalledExactlyOnceWith({
      date: '2026-09-22',
    });
    expect(wrapper.findComponent(TimeSlotEditForm).props('slot').date).toBe(
      '2026-09-22',
    );
    wrapper.unmount();
  });

  it.each(['2026-09-21', '2026-09-22', '2026-08-31'])(
    '指定日期 %s 时只查询并录入该日期',
    async (date) => {
      mocks.recommendNext.mockResolvedValue(dayResult(date));
      const wrapper = mount(TimeTrackerModal);
      await wrapper.vm.open(undefined, date);
      expect(mocks.recommendNext).toHaveBeenCalledExactlyOnceWith({ date });
      expect(wrapper.findComponent(TimeSlotEditForm).props('slot').date).toBe(
        date,
      );
      wrapper.unmount();
    },
  );

  it('切换日期后使用新日期的推荐、冲突记录和保存日期', async () => {
    mocks.recommendNext
      .mockResolvedValueOnce(dayResult('2026-09-22'))
      .mockResolvedValueOnce({
        recommend: { ...recommendation(120, 149), date: '2026-09-20' },
        records: [{ startMinute: 0, endMinute: 119 }],
      });
    mocks.save.mockResolvedValue('saved-id');
    const wrapper = mount(TimeTrackerModal);
    await wrapper.vm.open(undefined, '2026-09-22');
    wrapper.findComponent(DatePicker).vm.$emit('change', '2026-09-20');
    await flushPromises();
    const editor = wrapper.findComponent(TimeSlotEditForm);
    expect(editor.props('slot')).toMatchObject({
      date: '2026-09-20',
      startMinute: 120,
      endMinute: 149,
    });
    editor.vm.$emit('save', { ...recommendation(60, 89), title: '冲突' });
    await flushPromises();
    expect(mocks.save).not.toHaveBeenCalled();
    expect(mocks.error).toHaveBeenCalledWith('时间段无效或重叠');
    editor.vm.$emit('save', { ...recommendation(120, 149), title: '阅读' });
    await flushPromises();
    expect(mocks.save).toHaveBeenCalledWith(
      expect.objectContaining({ date: '2026-09-20', title: '阅读' }),
    );
    wrapper.unmount();
  });

  it.each(['full', 'error'])('切换到 %s 日期时保留原表单', async (state) => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mocks.recommendNext.mockResolvedValueOnce(dayResult('2026-09-22'));
    const wrapper = mount(TimeTrackerModal);
    await wrapper.vm.open(undefined, '2026-09-22');
    if (state === 'full')
      mocks.recommendNext.mockResolvedValueOnce({
        recommend: null,
        records: [],
      });
    else mocks.recommendNext.mockRejectedValueOnce(new Error('network'));
    wrapper.findComponent(DatePicker).vm.$emit('change', '2026-09-20');
    await flushPromises();
    expect(wrapper.findComponent(DatePicker).props('value')).toBe('2026-09-22');
    expect(wrapper.findComponent(TimeSlotEditForm).props('slot').date).toBe(
      '2026-09-22',
    );
    expect(wrapper.findComponent(DatePicker).props('disabled')).toBe(false);
    wrapper.unmount();
  });
});
