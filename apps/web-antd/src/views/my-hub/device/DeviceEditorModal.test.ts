import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';

import dayjs from 'dayjs';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import DeviceEditorModal from './DeviceEditorModal.vue';

const api = vi.hoisted(() => ({ add: vi.fn(), update: vi.fn() }));
vi.mock('#/api/core/device', () => ({
  ...api,
  deleteData: vi.fn(),
  getDevice: vi.fn(),
  uploadImage: vi.fn(),
}));
vi.mock('#/api/core/common', () => ({
  getByDictType: async () => ({ dictDetailList: [] }),
}));
vi.mock('#/api/core/userDictType', () => ({
  getByDictType: async () => ({ dictDetailList: [] }),
}));
vi.mock('#/components/app-modal', () => ({
  AppModal: { name: 'AppModal', template: '<div><slot /></div>' },
  AppModalDelete: { template: '<div />' },
}));
vi.mock('#/components/ImageUpload.vue', () => ({
  default: { template: '<div />' },
}));

enableAutoUnmount(afterEach);
beforeEach(() => vi.clearAllMocks());

const record = {
  id: '9223372036854775807',
  name: '设备',
  rating: 3,
  isPinned: 1,
  purchasePrice: '100.00',
  purchaseDate: '2026-01-01',
  endDate: '2026-02-01',
  fileId: 'b3863ef5-d24e-4120-964e-9cc49f01c879',
  dailyCost: 3.23,
};

async function openEditor(existing?: typeof record) {
  const wrapper = mount(DeviceEditorModal, {
    attachTo: document.body,
    props: { open: true, record: existing && { ...existing } },
    global: {
      stubs: {
        ADatePicker: true,
        AInputNumber: { template: '<div />', inheritAttrs: false },
        ASelect: { template: '<div />', inheritAttrs: false },
        ATextarea: true,
        ItemPreferences: true,
      },
    },
  });
  await flushPromises();
  const form = wrapper
    .getComponent({ name: 'AForm' })
    .props('model') as Record<string, unknown>;
  async function save() {
    wrapper.getComponent({ name: 'AppModal' }).vm.$emit('ok');
    await flushPromises();
  }
  return { form, save, wrapper };
}

it('新增时在名称下提示必填，补填名称后可以保存', async () => {
  const { save, wrapper } = await openEditor();
  const input = wrapper.get('input[aria-label="设备名称"]');
  await save();
  await vi.waitFor(() =>
    expect(wrapper.get('.ant-form-item-explain').text()).toBe('请输入设备名称'),
  );
  expect(document.activeElement).toBe(input.element);
  expect(api.add).not.toHaveBeenCalled();
  expect(wrapper.emitted('update:open')).toBeUndefined();

  await input.setValue('充电器');
  await save();
  expect(api.add).toHaveBeenCalledWith(
    expect.objectContaining({ name: '充电器' }),
  );
});

it('编辑时名称只剩空格或超长都不提交', async () => {
  const { save, wrapper } = await openEditor(record);
  const input = wrapper.get('input[aria-label="设备名称"]');
  await input.setValue('   ');
  await save();
  await vi.waitFor(() => expect(wrapper.text()).toContain('请输入设备名称'));
  await input.setValue('a'.repeat(256));
  await save();
  await vi.waitFor(() =>
    expect(wrapper.text()).toContain('设备名称不能超过 255 个字符'),
  );
  expect(api.update).not.toHaveBeenCalled();
});

it('改日期时省略价格、原图和列表派生字段，成功后通知列表刷新', async () => {
  const { form, save, wrapper } = await openEditor(record);
  form.purchasePrice = 100;
  form.purchaseDate = dayjs('2026-03-01');
  form.endDate = null;
  await save();
  expect(api.update).toHaveBeenCalledWith(record.id, {
    purchaseDate: '2026-03-01',
    endDate: null,
  });
  expect(wrapper.emitted('saved')).toHaveLength(1);
});

it('保留零值和显式删除图片', async () => {
  const { form, save } = await openEditor(record);
  Object.assign(form, { purchasePrice: 0, rating: 0, isPinned: 0, fileId: null });
  await save();
  expect(api.update).toHaveBeenCalledWith(record.id, {
    purchasePrice: 0,
    rating: 0,
    isPinned: 0,
    fileId: null,
  });
});

it('未修改时不写入且不触发刷新', async () => {
  const { save, wrapper } = await openEditor(record);
  await save();
  expect(api.update).not.toHaveBeenCalled();
  expect(api.add).not.toHaveBeenCalled();
  expect(wrapper.emitted('saved')).toBeUndefined();
});
