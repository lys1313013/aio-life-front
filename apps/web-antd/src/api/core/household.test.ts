import { expect, it, vi } from 'vitest';

import { requestClient } from '#/api/request';

import { updateItem } from './household';

vi.mock('#/api/request', () => ({ requestClient: { put: vi.fn() } }));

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
