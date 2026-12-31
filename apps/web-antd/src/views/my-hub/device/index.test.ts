import type { DeviceRecord } from '#/api/core/device';

import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { proxyRefs } from 'vue';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useDeviceList } from './useDeviceList';

const api = vi.hoisted(() => ({
  query: vi.fn(),
  deleteData: vi.fn(),
  getDeviceStatistics: vi.fn(),
  types: vi.fn(),
}));
vi.mock('#/api/core/device', () => api);
vi.mock('#/api/core/userDictType', () => ({ getByDictType: api.types }));

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

const device = (index: number, type = '81'): DeviceRecord => ({
  id: String(9_223_372_036_854_775_807n - BigInt(index)),
  name: '模拟设备',
  status: '1',
  type,
  purchasePrice: 100,
  purchaseDate: '2026-10-01',
  endDate: '2026-10-03',
});
let rows: DeviceRecord[];
function stats() {
  return ['', '81', '82']
    .map((type) => {
      const count = rows.filter((item) => !type || item.type === type).length;
      return {
        type,
        count,
        usingCount: count,
        idleCount: 0,
        damagedCount: 0,
        givenCount: 0,
        amount: count * 100,
        dailyCost: count * 50,
      };
    })
    .filter((row) => !row.type || row.count > 0);
}
async function render(size: number) {
  rows = Array.from({ length: size }, (_, i) =>
    device(i, i === size - 1 ? '82' : '81'),
  );
  let list!: ReturnType<typeof useDeviceList>;
  mount({
    setup() {
      list = useDeviceList();
      return () => null;
    },
  });
  await flushPromises();
  return proxyRefs(list);
}

enableAutoUnmount(afterEach);
beforeEach(() => {
  vi.resetAllMocks();
  api.types.mockResolvedValue({
    dictDetailList: [
      { id: '81', dictLabel: '电脑' },
      { id: '82', dictLabel: '鼠标' },
      { id: '83', dictLabel: '空分类' },
    ],
  });
  api.getDeviceStatistics.mockImplementation(stats);
  api.query.mockImplementation(async ({ page, pageSize, type }) => {
    const filtered = rows.filter((item) => !type || item.type === type);
    return {
      items: filtered.slice((page - 1) * pageSize, page * pageSize),
      total: filtered.length,
    };
  });
  api.deleteData.mockImplementation(async (id) => {
    rows = rows.filter((item) => item.id !== id);
    return true;
  });
});

describe('设备服务端分页与独立统计', () => {
  it.each([0, 30, 201, 1000])(
    '%i 条仅取第一页，统计和分类覆盖全部页',
    async (size) => {
      const vm = await render(size);
      expect(api.query.mock.calls).toEqual([[{ page: 1, pageSize: 30 }]]);
      expect(api.getDeviceStatistics).toHaveBeenCalledTimes(1);
      expect(vm.electronics).toHaveLength(Math.min(30, size));
      expect(vm.tabList.map((tab) => tab.key)).toEqual(
        size > 0 ? ['', '81', '82'] : [''],
      );
      expect(vm.summary).toMatchObject({
        count: size,
        amount: size * 100,
        dailyCost: size * 50,
        usingCount: size,
      });
    },
  );

  it('分类、页码往返使用服务器顺序，保留所有分类及独立统计', async () => {
    const vm = await render(201);
    await vm.onPageChange(7);
    expect(vm.electronics.map((row) => row.id)).toEqual(
      rows.slice(180).map((row) => row.id),
    );
    await vm.onTabChange('82');
    expect(api.query).toHaveBeenLastCalledWith({
      page: 1,
      pageSize: 30,
      type: '82',
    });
    expect(vm.electronics[0]).toMatchObject({
      id: rows[200]!.id,
      usaDay: 2,
      dailyCost: 50,
    });
    expect(vm.tabList).toHaveLength(3);
    expect(vm.summary?.count).toBe(1);
    await vm.onTabChange('');
    expect(api.query).toHaveBeenLastCalledWith({ page: 1, pageSize: 30 });
    expect(api.getDeviceStatistics).toHaveBeenCalledTimes(1);
  });

  it('统计、字典失败不阻塞明细；独立重试，区分未知与零', async () => {
    api.getDeviceStatistics.mockRejectedValueOnce(new Error('模拟加载失败'));
    api.types.mockRejectedValueOnce(new Error('模拟加载失败'));
    const vm = await render(2);
    expect(vm.loadFailed).toBe(true);
    expect(vm.electronics).toHaveLength(2);
    rows = [
      { ...device(1), purchaseDate: undefined },
      { ...device(2), purchasePrice: 0 },
      { ...device(3), purchasePrice: undefined },
    ];
    api.getDeviceStatistics.mockResolvedValueOnce([
      { ...stats()[0], amount: 100, dailyCost: 0 },
    ]);
    vm.retry();
    await flushPromises();
    expect(vm.summary).toMatchObject({ amount: 100, dailyCost: 0 });
    expect(api.query).toHaveBeenCalledTimes(1);
    await vm.refresh();
    expect(vm.electronics.map((row) => row.dailyCost)).toEqual([null, 0, null]);
    expect(vm.loadFailed).toBe(false);
  });

  it('筛选切换时，滞后的失败或成功响应都不覆盖新数据', async () => {
    const vm = await render(201);
    const stale = deferred<unknown>();
    const staleStats = deferred<unknown>();
    api.query.mockReturnValueOnce(stale.promise);
    api.getDeviceStatistics.mockReturnValueOnce(staleStats.promise);
    const first = vm.refresh();
    await vm.onTabChange('82');
    await vm.refresh();
    stale.resolve({ items: [], total: 0 });
    staleStats.resolve([{ type: '', count: 0 }]);
    await first;
    expect(vm.tabKey).toBe('82');
    expect(vm.electronics[0]?.id).toBe(rows.at(-1)?.id);
    expect(vm.summary?.count).toBe(1);
    api.query.mockRejectedValueOnce(new Error('模拟加载失败'));
    const previous = vm.onTabChange('81');
    await vm.onTabChange('');
    await previous;
    expect(vm.loadFailed).toBe(false);
    expect(vm.summary?.count).toBe(201);
  });

  it('保留已有结果，重试失败的分类页，不重置到第一页', async () => {
    const vm = await render(201);
    await vm.onTabChange('81');
    api.query.mockRejectedValueOnce(new Error('模拟加载失败'));
    await vm.onPageChange(2);
    expect(vm.electronics[0]?.id).toBe(rows[0]?.id);
    expect(vm.page).toBe(1);
    expect(vm.loadFailed).toBe(true);
    vm.retry();
    await flushPromises();
    expect(api.query).toHaveBeenLastCalledWith({
      page: 2,
      pageSize: 30,
      type: '81',
    });
    expect(vm.electronics[0]?.id).toBe(rows[30]?.id);
    expect(vm.page).toBe(2);
    expect(vm.listLoading).toBe(false);
  });

  it('删除末页唯一记录后回退，分类消失时回全部，新增后恢复分类', async () => {
    const vm = await render(32);
    await vm.onTabChange('81');
    await vm.onPageChange(2);
    await vm.handleDelete(vm.electronics[0]!);
    expect(vm.page).toBe(1);
    expect(vm.electronics).toHaveLength(30);
    expect(vm.summary?.count).toBe(30);
    await vm.onTabChange('82');
    await vm.handleDelete(vm.electronics[0]!);
    expect(vm.tabKey).toBe('');
    expect(vm.tabList.map((tab) => tab.key)).toEqual(['', '81']);
    rows.unshift(device(200, '82'));
    await vm.refresh();
    expect(vm.electronics[0]?.id).toBe(rows[0]?.id);
    expect(vm.tabList.map((tab) => tab.key)).toEqual(['', '81', '82']);
  });

  it('编辑移出当前分类时，按最新总数校正末页或回到全部', async () => {
    const vm = await render(32);
    await vm.onTabChange('81');
    await vm.onPageChange(2);
    rows[30]!.type = '82';
    await vm.refresh();
    expect(vm.page).toBe(1);
    expect(vm.tabKey).toBe('81');
    expect(vm.electronics).toHaveLength(30);
    for (const row of rows) row.type = '82';
    await vm.refresh();
    expect(vm.tabKey).toBe('');
    expect(vm.total).toBe(32);
    expect(vm.summary?.count).toBe(32);
  });

  it('并发删除按记录去重，旧查询不能恢复已删除条目', async () => {
    const vm = await render(2);
    const first = rows[0]!;
    const second = rows[1]!;
    const stale = deferred<unknown>();
    api.query.mockReturnValueOnce(stale.promise);
    const read = vm.refresh();
    const pending = vm.handleDelete(first);
    await vm.handleDelete(first);
    await vm.handleDelete(second);
    await pending;
    stale.resolve({ items: [first, second], total: 2 });
    await read;
    expect(vm.electronics).toEqual([]);
    expect(api.deleteData.mock.calls).toEqual([[first.id], [second.id]]);
  });
});

describe('设备组合筛选', () => {
  it('快速切换状态时保留分类、搜索和排序，丢弃旧响应，再点取消', async () => {
    const vm = await render(64);
    await vm.onTabChange('81');
    await vm.applyFilters({ keyword: '设备' }, 'PRICE_ASC');
    await vm.onPageChange(2);
    const stale = deferred<unknown>();
    api.query.mockReturnValueOnce(stale.promise);
    const first = vm.toggleStatus('1');
    api.query.mockResolvedValueOnce({ items: [], total: 0 });
    await vm.toggleStatus('4');
    stale.resolve({ items: [rows[0]], total: 1 });
    await first;
    expect(vm.tabKey).toBe('81');
    expect(vm.electronics).toEqual([]);
    expect(vm.summary?.count).toBe(63);
    const base = {
      keyword: '设备',
      page: 1,
      pageSize: 30,
      sort: 'PRICE_ASC',
      type: '81',
    };
    expect(api.query).toHaveBeenLastCalledWith({ ...base, status: '4' });
    await vm.toggleStatus('4');
    expect(api.query).toHaveBeenLastCalledWith(base);
    expect(vm.electronics).toHaveLength(30);
    expect(api.getDeviceStatistics).toHaveBeenCalledTimes(2);
  });

  it('回到分类首页，筛选同步统计，排序和翻页只查明细', async () => {
    const vm = await render(65);
    await vm.onTabChange('81');
    await vm.onPageChange(2);
    const filters = {
      keyword: '设备',
      minPrice: '0',
      maxPrice: '100.00',
      startDate: '2026-10-01',
      endDate: '2026-10-01',
    };
    await vm.applyFilters(filters, 'PRICE_ASC');
    expect(api.query).toHaveBeenLastCalledWith({
      ...filters,
      type: '81',
      page: 1,
      pageSize: 30,
      sort: 'PRICE_ASC',
    });
    expect(api.getDeviceStatistics).toHaveBeenLastCalledWith(filters);
    expect(vm.summary?.count).toBe(64);
    await vm.onPageChange(2);
    await vm.applyFilters({ ...filters }, 'RATING_DESC');
    expect(vm.page).toBe(1);
    await vm.onPageChange(2);
    expect(api.query).toHaveBeenLastCalledWith({
      ...filters,
      type: '81',
      page: 2,
      pageSize: 30,
      sort: 'RATING_DESC',
    });
    expect(api.getDeviceStatistics).toHaveBeenCalledTimes(2);
    await vm.applyFilters({});
    expect(api.query).toHaveBeenLastCalledWith({
      page: 1,
      pageSize: 30,
      type: '81',
    });
    expect(api.getDeviceStatistics).toHaveBeenLastCalledWith({});
  });

  it('筛选无匹配时保留分类和零值，删除该分类最后一条后回全部', async () => {
    const vm = await render(2);
    await vm.onTabChange('82');
    api.query.mockResolvedValueOnce({ items: [], total: 0 });
    api.getDeviceStatistics.mockResolvedValueOnce(
      stats().map((row) => ({
        ...row,
        count: 0,
        amount: 0,
        dailyCost: 0,
        usingCount: 0,
      })),
    );
    await vm.applyFilters({ maxPrice: '0' });
    expect(vm.tabKey).toBe('82');
    expect(vm.summary).toMatchObject({ count: 0, amount: 0, dailyCost: 0 });
    expect(vm.electronics).toEqual([]);
    await vm.applyFilters({ minPrice: '0' });
    await vm.handleDelete(vm.electronics[0]!);
    expect(vm.tabKey).toBe('');
    expect(vm.summary?.count).toBe(1);
    expect(api.query).toHaveBeenLastCalledWith({
      minPrice: '0',
      page: 1,
      pageSize: 30,
    });
  });

  it('迟到的旧条件不能覆盖列表和统计，失败重试沿用新条件', async () => {
    const vm = await render(2);
    const page = deferred<unknown>();
    const summary = deferred<unknown>();
    api.query.mockReturnValueOnce(page.promise);
    api.getDeviceStatistics.mockReturnValueOnce(summary.promise);
    const old = vm.applyFilters({ keyword: '旧' });
    expect(vm.summary).toBeUndefined();
    expect(vm.electronics).toEqual([]);
    api.query.mockRejectedValueOnce(new Error('模拟明细失败'));
    api.getDeviceStatistics.mockRejectedValueOnce(new Error('模拟统计失败'));
    await vm.applyFilters({ keyword: '新' }, 'PRICE_DESC');
    page.resolve({ items: [rows[0]], total: 1 });
    summary.resolve([{ type: '', count: 1 }]);
    await old;
    expect(vm.summary).toBeUndefined();
    expect(vm.showSkeleton).toBe(true);
    expect(vm.loadFailed).toBe(true);
    vm.retry();
    await flushPromises();
    expect(api.query).toHaveBeenLastCalledWith({
      keyword: '新',
      sort: 'PRICE_DESC',
      page: 1,
      pageSize: 30,
    });
    expect(api.getDeviceStatistics).toHaveBeenLastCalledWith({ keyword: '新' });
    expect(vm.summary?.count).toBe(2);
    expect(vm.electronics).toHaveLength(2);
    expect(vm.loadFailed).toBe(false);
  });
});
