import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getQuery } from '#/api/query';
import { requestClient } from '#/api/request';

import { query, queryByDateRange } from './time-tracker';
import { deleteCategory, timeCategoryRevision } from './time-tracker-category';

vi.mock('#/api/query', () => ({ getQuery: vi.fn() }));
vi.mock('#/api/request', () => ({ requestClient: { delete: vi.fn() } }));

it('分类写入成功后使已有快照失效，失败不改变版本', async () => {
  const before = timeCategoryRevision.value;
  vi.mocked(requestClient.delete)
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce(true);
  await expect(deleteCategory('9007199254740993')).rejects.toThrow('offline');
  expect(timeCategoryRevision.value).toBe(before);
  expect(await deleteCategory('9007199254740993')).toBe(true);
  expect(timeCategoryRevision.value).toBe(before + 1);
});

describe('时迹完整日列表契约', () => {
  beforeEach(() => vi.clearAllMocks());

  it('超过旧分页上限也完整接收，保留字符串 ID', async () => {
    const rows = Array.from({ length: 151 }, (_, i) => ({
      id: String(9_223_372_036_854_775_807n - BigInt(i)),
      startMinute: i,
    }));
    vi.mocked(getQuery).mockResolvedValue(rows);
    expect(await query({ condition: { date: '2026-10-04' } })).toEqual(rows);
    expect(getQuery).toHaveBeenCalledExactlyOnceWith('/timeRecord/query', {
      condition: { date: '2026-10-04' },
    });
  });

  it('空列表和失败原样传递，周月查询继续走范围接口', async () => {
    vi.mocked(getQuery).mockResolvedValueOnce([]);
    expect(await query({ condition: { date: '2026-10-04' } })).toEqual([]);
    vi.mocked(getQuery).mockRejectedValueOnce(new Error('unavailable'));
    await expect(query({ condition: { date: '2026-10-04' } })).rejects.toThrow(
      'unavailable',
    );
    const range = {
      condition: { startDate: '2026-10-01', endDate: '2026-10-31' },
    };
    vi.mocked(getQuery).mockResolvedValueOnce([]);
    await queryByDateRange(range);
    expect(getQuery).toHaveBeenLastCalledWith(
      '/timeRecord/queryByDateRange',
      range,
    );
  });
});
