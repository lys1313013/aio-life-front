import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import ImageUpload from './ImageUpload.vue';

const preview = vi.hoisted(() => vi.fn());
vi.mock('#/utils/file', () => ({ fetchAuthImageUrl: preview }));
vi.mock('ant-design-vue', () => ({
  message: { success: vi.fn() },
  Upload: {
    name: 'Upload',
    props: ['fileList'],
    emits: ['change'],
    template: '<div><slot /></div>',
  },
}));

enableAutoUnmount(afterEach);
beforeEach(() => { preview.mockReset(); });

function editor() {
  const uploadFn = vi.fn(async () => ({ id: '3' }));
  const wrapper = mount(ImageUpload, {
    attachTo: document.body,
    props: { fileIds: ['1', '2'], maxCount: 5, uploadFn },
  });
  Object.defineProperty(wrapper.element, 'offsetParent', { value: document.body });
  return wrapper;
}

async function paste() {
  const file = new File(['fixture'], 'new.png', { type: 'image/png' });
  document.dispatchEvent(Object.assign(new Event('paste'), {
    clipboardData: { items: [{ type: file.type, getAsFile: () => file }] },
  }));
  await flushPromises();
}

it('旧预览失败或未完成时粘贴新图保留原附件，迟到预览不能覆盖新图', async () => {
  let finish!: (url: string) => void;
  preview.mockRejectedValueOnce(new Error('404'))
    .mockReturnValueOnce(new Promise<string>((resolve) => { finish = resolve; }));
  const wrapper = editor();
  await paste();
  expect(wrapper.emitted('update:fileIds')).toEqual([[['1', '2', '3']]]);
  finish('blob:2');
  await flushPromises();
  const list = wrapper.getComponent({ name: 'Upload' }).props('fileList');
  expect(list.map((item: { uid: string }) => item.uid)).toEqual(['1', '2', '3']);
  expect(list[0].name).toContain('预览失败');
  expect(list[1].url).toBe('blob:2');
});

it('选择上传保留预览失败的附件，只有显式移除才删除对应 ID', async () => {
  preview.mockRejectedValue(new Error('404'));
  const wrapper = editor();
  await flushPromises();
  const upload = wrapper.getComponent({ name: 'Upload' });
  const file = { status: 'done', response: { id: '3' } };
  const fileList = [...upload.props('fileList'), file];
  upload.vm.$emit('change', { file, fileList });
  upload.vm.$emit('change', { file: { status: 'removed' }, fileList: fileList.slice(1) });
  expect(wrapper.emitted('update:fileIds')).toEqual([[['1', '2', '3']], [['2', '3']]]);
});
