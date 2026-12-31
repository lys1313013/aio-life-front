import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';

import { afterEach, expect, it, vi } from 'vitest';

import { useMobileDictionaryList } from './use-mobile-dictionary-list';

enableAutoUnmount(afterEach);

it('窄屏字典短页继续，按去重后的条数判断末页，手动重试不跳页', async () => {
  const read = vi
    .fn()
    .mockResolvedValueOnce({ items: [{ id: '1' }], total: null })
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce({ items: [{ id: '1' }, { id: '2' }], total: 3 })
    .mockResolvedValueOnce({ items: [{ id: '3' }], total: 3 });
  let list!: ReturnType<typeof useMobileDictionaryList>;
  mount({
    setup() {
      list = useMobileDictionaryList(read, () => true);
      return () => null;
    },
  });
  await list.reload({ dictType: 'book' }, 2);
  list.loadMore();
  await flushPromises();
  expect(list.failedPage.value?.page).toBe(2);
  expect(list.items.value).toHaveLength(1);
  list.loadMore();
  list.loadMore();
  await flushPromises();
  list.loadMore();
  await flushPromises();
  list.loadMore();
  expect(read.mock.calls.map(([arg]) => arg.page)).toEqual([1, 2, 2, 3]);
  expect(list.items.value.map((item) => item.id)).toEqual(['1', '2', '3']);
  expect(list.nextPage.value).toBeUndefined();
});
