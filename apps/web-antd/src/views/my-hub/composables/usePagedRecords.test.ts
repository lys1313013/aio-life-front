import { expect, it, vi } from 'vitest';

import { usePagedRecords } from './usePagedRecords';

it('短页继续，失败保留原页，跨页去重后按实际条数停止', async () => {
  const read = vi
    .fn()
    .mockResolvedValueOnce({ items: [{ id: '1' }], total: null })
    .mockRejectedValueOnce(new Error('模拟加载失败'))
    .mockResolvedValueOnce({ items: [{ id: '1' }, { id: '2' }], total: 3 })
    .mockResolvedValueOnce({ items: [{ id: '3' }], total: 3 });
  const pager = usePagedRecords(read, 2);
  await pager.load();
  await pager.loadNext();
  expect(pager.failed.value).toBe(true);
  expect(pager.items.value).toHaveLength(1);
  await pager.loadNext();
  await pager.loadNext();
  await pager.loadNext();
  expect(read.mock.calls.map(([p]) => p.page)).toEqual([1, 2, 2, 3]);
  expect(pager.items.value.map((row) => row.id)).toEqual(['1', '2', '3']);
  expect(pager.hasMore.value).toBe(false);
});
it('新筛选生效后忽略慢响应，未知总数读到空页', async () => {
  let release!: (value: unknown) => void;
  const slow = new Promise((resolve) => {
    release = resolve;
  });

  const read = vi
    .fn()
    .mockReturnValueOnce(slow)
    .mockResolvedValueOnce({ items: [{ id: '2' }], total: null })
    .mockResolvedValueOnce({ items: [], total: null });
  const pager = usePagedRecords(read);
  const old = pager.load();
  await pager.load();
  release({ items: [{ id: '1' }], total: null });
  await old;
  await pager.loadNext();
  expect(pager.items.value).toEqual([{ id: '2' }]);
  expect(pager.hasMore.value).toBe(false);
});
