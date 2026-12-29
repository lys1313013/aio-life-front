import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';

import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import ExpenseForm from '#/components/finance-entry/ExpenseFormModal.vue';
import IncomeForm from '#/components/finance-entry/IncomeFormModal.vue';

const mocks = vi.hoisted(() => ({
  options: undefined as any,
  data: {} as any,
  values: {} as any,
  setValues: vi.fn(),
  expenseUpdate: vi.fn(),
  expenseInsert: vi.fn(),
  incomeUpdate: vi.fn(),
  close: vi.fn(),
  expenseDelete: vi.fn(),
  incomeDelete: vi.fn(),
  error: vi.fn(),
  warning: vi.fn(),
}));
vi.mock('#/components/finance-entry/ExpenseTagField.vue', () => ({
  default: {
    name: 'ExpenseTagField',
    props: ['modelValue', 'original', 'opened'],
    emits: ['update:modelValue'],
    template: '<div />',
  },
}));
vi.mock('#/components/finance-entry/ExpenseDeviceModal.vue', () => ({
  default: {
    name: 'ExpenseDeviceModal',
    props: ['expenseId', 'expenseDraft', 'selection'],
    template: '<div />',
  },
}));
vi.mock('#/adapter/form', () => ({
  useAppForm: () => [
    { template: '<div><slot name="expenseTags" /></div>' },
    {
      setValues: mocks.setValues,
      resetForm: vi.fn(),
      validate: async () => ({ valid: true }),
      submitForm: async () => mocks.values,
      getValues: async () => mocks.values,
    },
  ],
}));
vi.mock('#/adapter/modal', () => ({
  useVbenModal: (options: any) => {
    mocks.options = options;
    return [
      { template: '<div><slot /><slot name="prepend-footer" /></div>' },
      {
        getData: () => mocks.data,
        close: mocks.close,
        lock: vi.fn(),
        unlock: vi.fn(),
      },
    ];
  },
}));
vi.mock('#/api/core/expense', () => ({
  updateData: mocks.expenseUpdate,
  deleteData: mocks.expenseDelete,
  insertData: mocks.expenseInsert,
}));
vi.mock('#/api/core/income', () => ({
  update: mocks.incomeUpdate,
  deleteData: mocks.incomeDelete,
  add: vi.fn(),
}));
vi.mock('#/api/core/userDictType', () => ({
  getByDictType: async () => ({ dictDetailList: [] }),
}));
vi.mock('#/components/app-modal', () => ({
  AppModalDelete: {
    name: 'AppModalDelete',
    props: ['action', 'title', 'loading', 'disabled'],
    template:
      '<button data-delete :disabled="disabled || loading" @click="action">删除</button>',
  },
}));
vi.mock('ant-design-vue', () => ({
  Button: { template: '<button><slot /><slot name="icon" /></button>' },
  message: { error: mocks.error, warning: mocks.warning },
  Radio: { Group: { template: '<div />' }, Button: { template: '<div />' } },
}));
enableAutoUnmount(afterEach);
beforeEach(() => vi.clearAllMocks());

it.each(['transactionAmount', 'bookkeepingAmount', 'refundAmount', 'grossAmount'])(
  '%s 超出两位小数时保留表单，改正后再提交',
  async (field) => {
    const income = field === 'grossAmount';
    const original = income
      ? { id: '7', grossAmount: 5 }
      : { id: '7', transactionAmount: 5, bookkeepingAmount: 5 };
    mocks.data = { values: original };
    mocks.values = { ...original, [field]: '1.005' };
    mount(income ? IncomeForm : ExpenseForm);
    mocks.options.onOpenChange(true);
    await flushPromises();
    const update = income ? mocks.incomeUpdate : mocks.expenseUpdate;
    await mocks.options.onConfirm();
    expect(mocks.warning).toHaveBeenCalledWith(expect.stringContaining('两位小数'));
    expect(update).not.toHaveBeenCalled();
    expect(mocks.close).not.toHaveBeenCalled();
    mocks.values[field] = '1.01';
    await mocks.options.onConfirm();
    expect(update).toHaveBeenCalledOnce();
  },
);

it.each(['income', 'expense'] as const)(
  '%s 清空备注时省略未显示的税额与交易信息',
  async (kind) => {
    const amountField = kind === 'income' ? 'grossAmount' : 'bookkeepingAmount';
    const original = {
      id: '9223372036854775807',
      [amountField]: 26,
      ...(kind === 'income' ? { taxAmount: 120 } : { transactionAmount: 99 }),
      remark: '已有备注',
      transactionId: 'original-order',
      counterpartyAcct: 'original-account',
      expenseDate: '2026-09-28',
      expenseTime: '18:32:49',
      incomeDate: '2026-09-28',
    };
    mocks.data = { values: original };
    mocks.values = { ...original, [amountField]: '0', remark: '' };
    mount(kind === 'income' ? IncomeForm : ExpenseForm);
    mocks.options.onOpenChange(true);
    await flushPromises();
    await mocks.options.onConfirm();
    const update = kind === 'income' ? mocks.incomeUpdate : mocks.expenseUpdate;
    const payload =
      kind === 'income' ? update.mock.calls[0]![1] : update.mock.calls[0]![0];
    expect(payload).toMatchObject({ [amountField]: '0', remark: null });
    expect(payload).not.toHaveProperty('taxAmount');
    expect(payload).not.toHaveProperty('transactionId');
    expect(payload).not.toHaveProperty('counterpartyAcct');
    if (kind === 'income') {
      expect(update.mock.calls[0]![0]).toBe(original.id);
      expect(payload).not.toHaveProperty('id');
    } else {
      expect(payload.id).toBe(original.id);
      expect(payload).not.toHaveProperty('transactionAmount');
      expect({ ...original, ...payload }).toMatchObject({ transactionAmount: 99 });
      expect(payload).not.toHaveProperty('expenseDate');
      expect(payload).not.toHaveProperty('expenseTime');
    }
    expect(mocks.close).toHaveBeenCalledOnce();
  },
);

it.each([
  { deviceId: '9223372036854775806', newDevice: null, deviceName: '已有耳机' },
  {
    deviceId: null,
    newDevice: { name: '新耳机', purchasePrice: 100 },
    deviceName: '新耳机',
  },
])(
  '新增支出暂存设备，保存失败可重试且连续录入清空关联 $deviceName',
  async (selection) => {
    mocks.data = { values: {} };
    mocks.values = {
      bookkeepingAmount: '100',
      expenseDate: '2026-11-02',
      transactionAmount: '100',
      payTypeId: '9223372036854775805',
      remark: '买耳机',
    };
    const wrapper = mount(ExpenseForm);
    mocks.options.onOpenChange(true);
    await flushPromises();
    await wrapper.get('[aria-label="关联设备"]').trigger('click');
    await flushPromises();
    const picker = wrapper.getComponent({ name: 'ExpenseDeviceModal' });
    expect(picker.props('expenseId')).toBeUndefined();
    expect(picker.props('expenseDraft')).toMatchObject(mocks.values);
    picker.vm.$emit('staged', selection);
    picker.vm.$emit('close');
    await flushPromises();
    expect(mocks.expenseInsert).not.toHaveBeenCalled();
    mocks.expenseInsert
      .mockRejectedValueOnce(new Error('模拟保存失败'))
      .mockResolvedValue(true);
    await expect(mocks.options.onConfirm()).rejects.toThrow('模拟保存失败');
    expect(mocks.close).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain(selection.deviceName);
    await wrapper.get('.cursor-pointer').trigger('click');
    await mocks.options.onConfirm();
    await flushPromises();
    expect(mocks.expenseInsert).toHaveBeenLastCalledWith({
      ...mocks.values,
      deviceId: selection.deviceId,
      newDevice: selection.newDevice,
    });
    expect(wrapper.text()).not.toContain(selection.deviceName);
    await mocks.options.onConfirm();
    expect(mocks.expenseInsert).toHaveBeenLastCalledWith({
      ...mocks.values,
      deviceId: undefined,
      newDevice: undefined,
    });
  },
);

it.each(['expense', 'income'] as const)(
  '%s 删除失败保留编辑器，重试成功关闭并通知明细与列表刷新',
  async (kind) => {
    const id = '9223372036854775807';
    mocks.data = {
      values: {
        id,
        [kind === 'income' ? 'grossAmount' : 'bookkeepingAmount']: 26,
        remark: '原始备注',
      },
    };
    const wrapper = mount(kind === 'income' ? IncomeForm : ExpenseForm);
    mocks.options.onOpenChange(true);
    await flushPromises();
    const button = wrapper.getComponent({ name: 'AppModalDelete' });
    expect(button.props('title')).toBe('确认删除？');
    const remove = kind === 'income' ? mocks.incomeDelete : mocks.expenseDelete;
    remove
      .mockRejectedValueOnce(new Error('模拟删除失败'))
      .mockResolvedValueOnce(true);
    await wrapper.get('[data-delete]').trigger('click');
    await flushPromises();
    expect(remove).toHaveBeenCalledWith(kind === 'income' ? id : { id });
    expect(mocks.close).not.toHaveBeenCalled();
    expect(wrapper.emitted('deleted')).toBeUndefined();
    expect(wrapper.emitted('tableReload')).toBeUndefined();
    await wrapper.get('[data-delete]').trigger('click');
    await flushPromises();
    expect(mocks.close).toHaveBeenCalledOnce();
    expect(wrapper.emitted('deleted')).toEqual([[id]]);
    expect(wrapper.emitted('tableReload')).toHaveLength(1);
  },
);
it.each(['expense', 'income'] as const)(
  '%s 删除进行中阻止重复删除、保存与关闭，false 不算成功',
  async (kind) => {
    mocks.data = { values: { id: '9223372036854775807' } };
    const wrapper = mount(kind === 'income' ? IncomeForm : ExpenseForm);
    mocks.options.onOpenChange(true);
    await flushPromises();
    const remove = kind === 'income' ? mocks.incomeDelete : mocks.expenseDelete;
    let release!: (value: boolean) => void;
    remove.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          release = resolve;
        }),
    );
    const action = wrapper
      .getComponent({ name: 'AppModalDelete' })
      .props('action');
    const pending = action();
    await action();
    await mocks.options.onConfirm();
    mocks.options.onCancel();
    expect(remove).toHaveBeenCalledOnce();
    expect(mocks.close).not.toHaveBeenCalled();
    expect(mocks.expenseUpdate).not.toHaveBeenCalled();
    expect(mocks.incomeUpdate).not.toHaveBeenCalled();
    release(false);
    await pending;
    expect(mocks.error).toHaveBeenCalledWith('记录未删除，请重试');
    expect(mocks.close).not.toHaveBeenCalled();
  },
);
it.each(['expense', 'income'] as const)(
  '%s 新增弹窗不显示删除',
  async (kind) => {
    mocks.data = { values: {} };
    const wrapper = mount(kind === 'income' ? IncomeForm : ExpenseForm);
    mocks.options.onOpenChange(true);
    await flushPromises();
    expect(wrapper.find('[data-delete]').exists()).toBe(false);
  },
);

it('保留未改动的标签，显式移除最后一项才提交空数组', async () => {
  const tag = { id: '9007199254741093', name: '出差', isEnabled: 0 };
  mocks.data = { values: { id: '9', tags: [tag], bookkeepingAmount: 26 } };
  mocks.values = { id: '9', bookkeepingAmount: '26' };
  const wrapper = mount(ExpenseForm);
  mocks.options.onOpenChange(true);
  await flushPromises();
  const picker = wrapper.findComponent({ name: 'ExpenseTagField' });
  expect(picker.props('modelValue')).toEqual([tag.id]);
  await mocks.options.onConfirm();
  expect(mocks.expenseUpdate.mock.calls[0]![0]).not.toHaveProperty('tagIds');
  picker.vm.$emit('update:modelValue', []);
  await flushPromises();
  await mocks.options.onConfirm();
  expect(mocks.expenseUpdate.mock.calls[1]![0]).toMatchObject({ id: '9', tagIds: [] });
  expect(mocks.expenseUpdate.mock.calls[1]![0]).not.toHaveProperty('bookkeepingAmount');
});

it('支出支付方式未变时省略，改选后保留字符串 ID', async () => {
  const previous = { id: '9', bookkeepingAmount: '26', payTypeId: '9007199254741001' };
  mocks.data = { values: previous };
  mocks.values = { ...previous, remark: '只改备注' };
  mount(ExpenseForm);
  mocks.options.onOpenChange(true);
  await flushPromises();
  await mocks.options.onConfirm();
  expect(mocks.expenseUpdate.mock.calls[0]![0]).not.toHaveProperty('payTypeId');
  mocks.options.onOpenChange(true);
  await flushPromises();
  mocks.values.payTypeId = '9007199254741002';
  await mocks.options.onConfirm();
  expect(mocks.expenseUpdate.mock.calls[1]![0].payTypeId).toBe('9007199254741002');
});

it('手记默认只记今天，连续录入保留日期且清除上一笔时刻', async () => {
  mocks.data = { values: {} };
  const wrapper = mount(ExpenseForm);
  mocks.options.onOpenChange(true);
  await flushPromises();
  expect(mocks.setValues).toHaveBeenCalledWith({
    expenseDate: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
    expenseTime: null,
  });
  mocks.values = {
    expenseTypeId: '1', payTypeId: '2', bookkeepingAmount: '10',
    expenseDate: '2026-11-01', expenseTime: null,
  };
  await wrapper.get('.cursor-pointer').trigger('click');
  await mocks.options.onConfirm();
  const created = mocks.expenseInsert.mock.calls[0]![0];
  expect(created.expenseDate).toBe('2026-11-01');
  expect(created).not.toHaveProperty('expenseTime');
  mocks.values.expenseTime = '00:00:00';
  await mocks.options.onConfirm();
  expect(mocks.expenseInsert.mock.calls[1]![0].expenseTime).toBe('00:00:00');
  const reset = mocks.setValues.mock.lastCall![0];
  expect(reset.expenseTime).toBeNull();
  expect(reset).not.toHaveProperty('expenseDate');
});

it('支出修改日期保留原秒数，清除时间只传 null，零点单独写入', async () => {
  const original = {
    id: '9007199254741002', expenseTypeId: '1', payTypeId: '2', bookkeepingAmount: 10,
    expenseDate: '2026-10-01', expenseTime: '06:42:37',
  };
  mocks.data = { values: original };
  mount(ExpenseForm);
  mocks.options.onOpenChange(true);
  await flushPromises();
  mocks.values = { ...original, expenseDate: '2026-10-02' };
  await mocks.options.onConfirm();
  expect(mocks.expenseUpdate.mock.calls[0]![0]).not.toHaveProperty('expenseTime');
  expect(mocks.expenseUpdate.mock.calls[0]![0].expenseDate).toBe('2026-10-02');
  mocks.values = { ...original, expenseTime: null };
  await mocks.options.onConfirm();
  expect(mocks.expenseUpdate.mock.calls[1]![0]).toEqual({
    id: original.id, expenseTime: null,
  });
  mocks.values.expenseTime = '00:00:00';
  await mocks.options.onConfirm();
  expect(mocks.expenseUpdate.mock.calls[2]![0].expenseTime).toBe('00:00:00');
});
