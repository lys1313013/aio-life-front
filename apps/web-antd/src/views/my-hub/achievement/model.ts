import type { AchievementItemVO } from '#/api/payload';

export type Badge = AchievementItemVO & { category: string; code: string };
export type Filter = 'all' | 'favorite' | 'locked' | 'unlocked';

export function normalize(
  items: AchievementItemVO[] | null | undefined,
  localLock?: (path: string) => string | undefined,
): Badge[] {
  const badges = (items ?? []).filter(
    (item): item is Badge =>
      typeof item.code === 'string' &&
      /^\d{2,3}$/.test(item.code) &&
      typeof item.category === 'string',
  );
  const protectedBadges = badges.map((badge) => {
    let lockedMenuPath = badge.lockedMenuPath;
    if (!lockedMenuPath && localLock) {
      for (const path of badge.menuPaths ?? []) {
        lockedMenuPath = localLock(path) ?? null;
        if (lockedMenuPath) break;
      }
    }
    if (!lockedMenuPath) return badge;
    // 本机授权会提前失效。先遮住私有状态，包括隐藏成就是否已揭晓。
    return {
      ...badge,
      lockedMenuPath,
      unlocked: false,
      unread: false,
      current: null,
      unlockedOn: null,
      trackingSince: null,
    };
  });
  // 来源锁可能在页面打开期间过期，必须在套用本机锁后判断是否可见。
  return protectedBadges.filter((item) => !item.hidden || earned(item));
}

export function label(item: Badge) {
  return item.name ?? item.category;
}

export function earned(item: Badge) {
  return item.unlocked && !item.lockedMenuPath;
}

export function profileBadges(items: Badge[], wornCode: null | string) {
  const unlocked = items.filter(earned);
  return {
    count: unlocked.filter((item) => !item.hidden).length,
    worn: unlocked.find((item) => item.code === wornCode),
  };
}

export function progress(item: Badge) {
  if (
    item.lockedMenuPath ||
    item.hidden ||
    item.current == null ||
    item.target == null ||
    item.target <= 0
  )
    return null;
  return Math.min(1, Math.max(0, item.current / item.target));
}

export function subtitle(item: Badge) {
  if (item.lockedMenuPath) return '需解锁';
  if (earned(item)) return item.unlockedOn ?? '';
  if (progress(item) === null) return '暂无进度';
  return `${item.current} / ${item.target} ${item.unit ?? ''}`.trim();
}

export function recent(items: Badge[]) {
  return items
    .filter((item) => earned(item))
    .sort((a, b) => (b.unlockedOn ?? '').localeCompare(a.unlockedOn ?? ''));
}

export function nearing(items: Badge[]) {
  return items
    .filter((item) => !item.unlocked && (progress(item) ?? 0) > 0)
    .sort((a, b) => (progress(b) ?? 0) - (progress(a) ?? 0))
    .slice(0, 3);
}

export function groupBadges(
  items: Badge[],
  history: boolean,
  category: string,
  filter: Filter,
  favorites: Set<string>,
  query: string,
) {
  const result = new Map<string, Badge[]>();
  const discoveries: Badge[] = [];
  for (const badge of history ? recent(items) : items) {
    if (badge.hidden && !earned(badge)) continue;
    if (category && badge.category !== category) continue;
    if (filter === 'unlocked' && !earned(badge)) continue;
    if (filter === 'locked' && (badge.lockedMenuPath || badge.unlocked))
      continue;
    if (filter === 'favorite' && !(earned(badge) && favorites.has(badge.code)))
      continue;
    const condition = badge.lockedMenuPath ? '' : badge.condition;
    if (
      query &&
      ![label(badge), badge.category, condition].some((s) =>
        s?.toLowerCase().includes(query.trim().toLowerCase()),
      )
    )
      continue;
    if (!history && badge.hidden) {
      discoveries.push(badge);
      continue;
    }
    const key = history ? badge.unlockedOn?.slice(0, 4) : badge.category;
    if (!key) continue;
    const group = result.get(key) ?? [];
    group.push(badge);
    result.set(key, group);
  }
  const groups = [...result].map(([title, rows]) => ({
    title,
    rows,
    earnedCount: history ? null : rows.filter((item) => earned(item)).length,
  }));
  if (discoveries.length > 0) {
    groups.unshift({
      title: '隐藏成就',
      rows: recent(discoveries),
      earnedCount: null,
    });
  }
  return groups;
}

const sourceNames: Record<string, string> = {
  github: 'GitHub',
  leetcode: 'LeetCode',
  weread: '微信读书',
  duolingo: '多邻国',
  shanbay: '扇贝',
};
export function failedLabel(sources: string[]) {
  const names = sources.map((src) => sourceNames[src] ?? '部分数据');
  return [...new Set(names)].join('、');
}
