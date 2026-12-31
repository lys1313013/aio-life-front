import { beforeEach, describe, expect, it, vi } from 'vitest';

import { query as queryExercise } from './core/exerciseRecord';
import { getQuery } from './query';
import { requestClient } from './request';

vi.mock('./request', () => ({ requestClient: { get: vi.fn() } }));

describe('gET 查询参数', () => {
  beforeEach(() => vi.clearAllMocks());

  it('平铺分页条件，保留日期、ID、false 和零，不修改原参数', async () => {
    const data = {
      page: 2,
      pageSize: 20,
      condition: {
        id: '9007199254740993',
        startTime: '2026-09-01 08:30:00',
        activeOnly: false,
        count: 0,
        unused: null,
      },
    };
    const original = structuredClone(data);
    const result = { items: [], total: 0 };
    vi.mocked(requestClient.get).mockResolvedValue(result);
    expect(await getQuery('/fixture/query', data)).toBe(result);
    expect(requestClient.get).toHaveBeenCalledWith('/fixture/query', {
      params: {
        page: 2,
        pageSize: 20,
        id: '9007199254740993',
        startTime: '2026-09-01 08:30:00',
        activeOnly: false,
        count: 0,
      },
      paramsSerializer: 'repeat',
    });
    expect(data).toEqual(original);
  });

  it('真实查询只发送支持的分页与筛选字段', async () => {
    await getQuery('/expense/query', {
      page: 1,
      pageSize: 20,
      condition: {
        expenseTypeId: '9007199254740993',
        userId: '1',
        isDeleted: 1,
        createTime: 'ignored',
        unused: false,
      },
    });
    expect(requestClient.get).toHaveBeenLastCalledWith('/expense/query', {
      params: { page: 1, pageSize: 20, expenseTypeId: '9007199254740993' },
      paramsSerializer: 'repeat',
    });
  });

  it('枚举数组使用重复参数，无筛选时不发送请求体', async () => {
    await getQuery('/movie/page', { statuses: ['in_progress', 'on_hold'] });
    expect(requestClient.get).toHaveBeenLastCalledWith('/movie/page', {
      params: { statuses: ['in_progress', 'on_hold'] },
      paramsSerializer: 'repeat',
    });
    await getQuery('/income/statisticsByYear');
    expect(requestClient.get).toHaveBeenLastCalledWith(
      '/income/statisticsByYear',
      {
        params: {},
        paramsSerializer: 'repeat',
      },
    );
  });
});

it('运动分页保留未知总数和大整数 ID，缺失或数字 ID 不进入去重列表', async () => {
  const page = { page: 2, pageSize: 20, condition: {} };
  const valid = { items: [{ id: '9007199254740993' }], total: null };
  vi.mocked(requestClient.get).mockResolvedValueOnce(valid);
  expect(await queryExercise(page)).toEqual(valid);
  for (const id of [undefined, '', 123]) {
    vi.mocked(requestClient.get).mockResolvedValueOnce({
      items: [...valid.items, { id }],
      total: 2,
    });
    await expect(queryExercise(page)).rejects.toThrow('运动记录缺少字符串 ID');
  }
});
