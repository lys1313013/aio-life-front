import { expect, it, vi } from 'vitest';
import { loadLedgerPage } from './ledger-grid';

it('标签筛选下末页清空，仅补查最后有效页并保留最新合计', async () => {
  const load = vi.fn(async (page: number) =>
    page === 3
      ? { total: 50, items: [], totalAmount: '56.00' }
      : { total: 50, items: ['9'], totalAmount: '52.00' },
  );
  const result = await loadLedgerPage(3, 50, load);
  expect(load.mock.calls).toEqual([[3], [1]]);
  expect(result.items).toEqual(['9']);
  expect(result.totalAmount).toBe('52.00');
});
