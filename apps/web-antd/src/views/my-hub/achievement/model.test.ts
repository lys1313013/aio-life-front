import type { Badge } from './model';

import { describe, expect, it } from 'vitest';

import {
  failedLabel,
  groupBadges,
  nearing,
  normalize,
  profileBadges,
  progress,
  recent,
  subtitle,
} from './model';

function badge(overrides: Partial<Badge> = {}): Badge {
  return {
    code: '01',
    category: '阅读',
    name: '私人图书馆',
    condition: '读完 100 本书',
    current: 20,
    target: 100,
    unit: '本',
    hidden: false,
    unlocked: false,
    unlockedOn: null,
    unread: false,
    lockedMenuPath: null,
    menuPaths: ['/record/read'],
    trackingSince: null,
    ...overrides,
  };
}

describe('成就图鉴', () => {
  it('保留契约中的编号和榜单顺序，不转换成数值', () => {
    const items = normalize([
      badge({ code: '67' }),
      badge({ code: '05' }),
      badge({ code: '150' }),
      badge({ code: '../' }),
    ]);
    expect(items.map((item) => item.code)).toEqual(['67', '05', '150']);
    expect(normalize(null)).toEqual([]);
  });
  it('缺失进度、零进度和正进度分开显示', () => {
    expect(subtitle(badge({ current: null }))).toBe('暂无进度');
    expect(subtitle(badge({ current: 0 }))).toBe('0 / 100 本');
    expect(progress(badge({ current: 0 }))).toBe(0);
    expect(progress(badge())).toBe(0.2);
    expect(progress(badge({ target: 0 }))).toBeNull();
    expect(progress(badge({ current: 204 }))).toBe(1);
  });
  it('绝不从筛选、即将达成和历程泄漏隐藏条件或加锁来源的进度', () => {
    const secret = badge({ hidden: true });
    const blocked = badge({
      code: '02',
      unlocked: true,
      lockedMenuPath: '/record/read',
    });
    expect(progress(secret)).toBeNull();
    expect(normalize([secret])).toEqual([]);
    expect(progress(blocked)).toBeNull();
    expect(subtitle(blocked)).toBe('需解锁');
    expect(nearing([secret, blocked])).toEqual([]);
    expect(recent([secret, blocked])).toEqual([]);
    expect(
      groupBadges([secret, blocked], false, '', 'all', new Set(), '读完'),
    ).toEqual([]);
    expect(
      groupBadges([blocked], false, '', 'favorite', new Set(['02']), ''),
    ).toEqual([]);
  });
  it('会话锁过期时遮蔽组合来源，即使后端返回了已解锁状态', () => {
    const item = badge({
      menuPaths: ['/record/read', '/time/time-tracker'],
      hidden: true,
      unlocked: true,
      unread: true,
      unlockedOn: '2026-02-03',
    });
    const [masked] = normalize(
      [item, { ...item, code: '02', hidden: false }],
      (path) => (path === '/time/time-tracker' ? '/time' : undefined),
    );
    expect(masked).toMatchObject({
      code: '02',
      lockedMenuPath: '/time',
      unlocked: false,
      current: null,
      unlockedOn: null,
      unread: false,
    });
    expect(item.unlocked).toBe(true);
  });
  it('仅单列已获得的隐藏成就，未解锁和锁定的隐藏成就不占位', () => {
    const ordinary = badge();
    const hidden = badge({ code: '63', hidden: true, category: '隐藏成就' });
    const found = { ...hidden, code: '66', unlocked: true, unlockedOn: '2018-02-18', name: '周末小剧场' };
    const locked = { ...found, code: '65', lockedMenuPath: '/record/read' };
    const items = normalize([ordinary, hidden, found, locked]);
    expect(items).toEqual([ordinary, found]);
    expect(groupBadges(items, false, '', 'all', new Set(), '')).toEqual([
      { title: '隐藏成就', rows: [found], earnedCount: null },
      { title: '阅读', rows: [ordinary], earnedCount: 0 },
    ]);
    expect(groupBadges(items, false, '', 'locked', new Set(), '')).toEqual([
      { title: '阅读', rows: [ordinary], earnedCount: 0 },
    ]);
    expect(groupBadges(items, true, '', 'all', new Set(), '')[0]?.rows).toEqual([found]);
  });
  it('个人中心仅统计公开解锁，允许单独展示已佩戴的隐藏成就', () => {
    const ordinary = badge({ unlocked: true });
    const hidden = badge({ code: '03', unlocked: true, hidden: true });
    const items = [ordinary, hidden, badge({ code: '04' })];
    expect(profileBadges(items, '03')).toEqual({ count: 1, worn: hidden });
    expect(profileBadges(items, '01').worn).toBe(ordinary);
    expect(profileBadges(items, '04').worn).toBeUndefined();
    expect(profileBadges([hidden], null)).toEqual({ count: 0, worn: undefined });
    expect(profileBadges(normalize(items, () => '/record'), '03')).toEqual({
      count: 0,
      worn: undefined,
    });
  });
  it('仅按有进度未获徽章的比例推荐前三枚', () => {
    const items = [
      badge(),
      badge({ code: '02', current: 0 }),
      badge({ code: '03', current: 90 }),
      badge({ code: '04', current: 9, target: 10 }),
      badge({ code: '05', current: 200, target: 1000 }),
      badge({ code: '06', unlocked: true }),
    ];
    expect(nearing(items).map((item) => item.code)).toEqual(['03', '04', '01']);
  });
  it('历程按获得日期降序分年，徽章展示完整日期', () => {
    const items = [
      badge({ code: '01', unlocked: true, unlockedOn: '2018-02-18' }),
      badge({ code: '02', unlocked: true, unlockedOn: '2025-02-04' }),
      badge({ code: '03', unlocked: true, unlockedOn: '2026-02-04' }),
    ];
    const grouped = groupBadges(items, true, '阅读', 'all', new Set(), '');
    expect(grouped.map((group) => group.title)).toEqual([
      '2026',
      '2025',
      '2018',
    ]);
    expect(subtitle(items[0]!)).toBe('2018-02-18');
    expect(
      groupBadges(items, false, '阅读', 'favorite', new Set(['01']), '').at(0)
        ?.rows,
    ).toEqual([items[0]]);
  });
  it('只以平台名提示同步失败', () => {
    expect(failedLabel(['weread', 'github', '未知', '测试'])).toBe(
      '微信读书、GitHub、部分数据',
    );
  });
});
