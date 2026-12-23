import { expect, it, vi } from 'vitest';

import { batchTags, createTag, tagSummary, updateTag } from './expense-tag';

const client = vi.hoisted(() => ({
  get: vi.fn(),
  put: vi.fn(),
  post: vi.fn(),
}));
vi.mock('#/api/request', () => ({ requestClient: client }));

it('标签作用范围显式提交，编辑不覆盖未提交字段', async () => {
  const id = '9007199254741093';
  const tag = { name: '旅行', scope: 'SELECTED', bizTypes: ['expense'] };
  await createTag({ ...tag, ...{ id } });
  expect(client.post).toHaveBeenCalledWith('/expense/tags', tag);
  await updateTag(id, { color: null, isEnabled: 0 });
  expect(client.put).toHaveBeenCalledWith('/expense/tags/' + id, {
    color: null,
    isEnabled: 0,
  });
});

it('批量标签操作只传增量，统计按看板年份读取', async () => {
  const data = {
    action: 'ADD',
    tagIds: ['9007199254741093'],
    expenseIds: ['9007199254741095'],
  };
  await batchTags(data);
  expect(client.put).toHaveBeenCalledWith('/expense/tags/batch', data);
  await tagSummary(2026);
  expect(client.get).toHaveBeenCalledWith('/expense/tags/summary', {
    params: { year: 2026 },
    paramsSerializer: 'repeat',
  });
});
