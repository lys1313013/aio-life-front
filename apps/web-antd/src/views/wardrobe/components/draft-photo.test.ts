import { flushPromises } from '@vue/test-utils';

import { beforeEach, expect, it, vi } from 'vitest';

import { useDraftPhoto } from './draft-photo';

const { access, discard, upload } = vi.hoisted(() => ({
  access: { accessToken: 'owner' },
  discard: vi.fn(),
  upload: vi.fn(),
}));

vi.mock('@vben/stores', () => ({ useAccessStore: () => access }));
vi.mock('#/api/wardrobe', () => ({
  discardWardrobePhoto: discard,
  uploadWardrobePhoto: upload,
}));

const first = '06aaf124-c310-4597-b3f3-35bbd505ef12';
const second = '39f071ab-62b3-4b0f-9826-c9e2915d75c4';
const file = new File(['fixture'], 'shirt.jpg', { type: 'image/jpeg' });

beforeEach(() => {
  access.accessToken = 'owner';
  discard.mockReset().mockResolvedValue(null);
  upload.mockReset().mockResolvedValue({ id: first });
});

it('换图后旧上传才完成时，只清理旧图并保留新图', async () => {
  let finish!: (result: { id: string }) => void;
  upload
    .mockReturnValueOnce(
      new Promise((resolve) => {
        finish = resolve;
      }),
    )
    .mockResolvedValueOnce({ id: second });
  const update = vi.fn();
  const editor = useDraftPhoto(update);
  editor.stage(file);
  editor.stage(file);
  await flushPromises();
  finish({ id: first });
  await flushPromises();
  expect(update.mock.calls).toEqual([[null], [null], [second]]);
  expect(discard.mock.calls).toEqual([[first, undefined]]);
});

it.each([true, false])(
  '保存过程中离页，按保存结果 %s 决定清理',
  async (saved) => {
    const editor = useDraftPhoto(vi.fn());
    editor.stage(file);
    await flushPromises();
    const result = editor.commit(async () => saved);
    editor.clear();
    expect(discard).not.toHaveBeenCalled();
    await result;
    expect(discard.mock.calls).toEqual(saved ? [] : [[first, undefined]]);
  },
);

it('切换账号后不使用新身份清理旧草稿', async () => {
  const editor = useDraftPhoto(vi.fn());
  editor.stage(file);
  await flushPromises();
  access.accessToken = 'other';
  editor.clear(true);
  expect(discard).not.toHaveBeenCalled();
});
