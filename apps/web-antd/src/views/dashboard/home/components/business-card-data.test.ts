import type { MembershipVO } from '#/api/membership';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { findMenuChain } from '#/utils/menu-chain';

import {
  dateDistance,
  goalRingDasharray,
  hasMoreRecords,
  requirePinnedRows,
  sortMemberships,
} from './business-card-data';

afterEach(() => {
  vi.useRealTimers();
});
describe('业务首页数据规则', () => {
  it('目标环计入两个圆头，99% 留有缺口，100% 闭合', () => {
    const circumference = Math.PI * 49;
    const arc = Number(goalRingDasharray(99)?.split(' ')[0]);
    expect(arc + 5).toBeCloseTo(circumference * 0.99);
    expect(goalRingDasharray(100)).toBeUndefined();
  });

  it('分页使用数字总数，空页和末页停止，未知总数读到空页，拒绝不安全总数', () => {
    expect(hasMoreRecords(0, 1, 20, 0)).toBe(false);
    expect(hasMoreRecords(21, 1, 20, 20)).toBe(true);
    expect(hasMoreRecords(21, 2, 20, 1)).toBe(false);
    expect(hasMoreRecords(2_147_483_648, 1, 20, 20)).toBe(true);
    expect(hasMoreRecords(100, 2, 20, 0)).toBe(false);
    expect(hasMoreRecords(null, 1, 20, 1)).toBe(true);
    expect(hasMoreRecords(null, 2, 20, 0)).toBe(false);
    for (const total of [
      -1,
      1.5,
      Number.NaN,
      Infinity,
      9_007_199_254_740_992,
    ]) {
      expect(() => hasMoreRecords(total, 1, 20, 20)).toThrow();
    }
  });
  it('已固定的订阅过期仍显示，按到期日升序和完整 ID 降序排列', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-10-04T12:00:00'));
    const rows = [
      ['1', '2026-10-01'],
      ['2', '2026-09-01'],
      ['3', '2026-11-01'],
      ['4', '2026-10-04'],
      ['9007199254740992', '2026-10-05'],
      ['9007199254740993', '2026-10-05'],
    ].map(
      ([id, expiryDate]) => ({ id, expiryDate, isPinned: 1 }) as MembershipVO,
    );
    expect(sortMemberships(rows).map((row) => row.id)).toEqual([
      '2',
      '1',
      '4',
      '9007199254740993',
      '9007199254740992',
      '3',
    ]);
    expect(
      sortMemberships([
        { ...rows[0]!, status: 'expired', isPinned: 0 },
        { ...rows[3]!, isPinned: 0 },
      ]),
    ).toEqual([]);
    expect(rows).toHaveLength(6);
    expect(dateDistance('2026-10-04')).toBe('就是今天');
    expect(dateDistance('2026-10-01')).toBe('已经 3 天');
    expect(dateDistance('2026-10-01', true)).toBe('已过期 3 天');
    expect(dateDistance('2026-10-05', true)).toBe('还有 1 天');
  });
  it('权限检查保留业务菜单的祖先链，并拒绝未升级的固定接口', () => {
    const root = {
      path: '/record',
      menuId: '9007199254740993',
      children: [{ path: '/record/read', menuId: '9007199254740994' }],
    };
    expect(
      findMenuChain([root], ['/record/read']).map((menu) => menu.path),
    ).toEqual(['/record', '/record/read']);
    expect(findMenuChain([root], ['/membership'])).toEqual([]);
    expect(() => requirePinnedRows([{}])).toThrow('Home pin API is not ready');
    expect(requirePinnedRows([{ isPinned: 0 }, { isPinned: 1 }])).toEqual([
      { isPinned: 1 },
    ]);
  });
});
