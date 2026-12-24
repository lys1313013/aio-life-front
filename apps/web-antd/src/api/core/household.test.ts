import { expect, it, vi } from 'vitest';

import { requestClient } from '#/api/request';

import { getItem, updateItem } from './household';

vi.mock('#/api/request', () => ({
  requestClient: { get: vi.fn(), put: vi.fn() },
}));

it('按插件链接中的完整字符串 ID 读取一件生活用品', async () => {
  const id = '9223372036854775807';
  const item = { id, name: '牙膏', purchasePrice: 0, status: 0 };
  vi.mocked(requestClient.get).mockResolvedValueOnce(item);
  expect(await getItem(id)).toEqual(item);
  expect(requestClient.get).toHaveBeenCalledWith(`/household/items/${id}`);
});

it('生活用品完整替换保留零值并显式提交清空字段', async () => {
  const id = '9223372036854775807';
  await updateItem(id, {
    name: '牙膏',
    purchasePrice: 0,
    status: 0,
  });
  expect(requestClient.put).toHaveBeenCalledWith(
    `/household/items/${id}`,
    expect.objectContaining({
      endDate: null,
      fileId: null,
      name: '牙膏',
      purchasePrice: 0,
      status: 0,
      typeId: null,
    }),
  );
});
