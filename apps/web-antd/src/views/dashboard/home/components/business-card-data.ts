import type { MembershipVO } from '#/api/membership';

import dayjs from 'dayjs';

export const BUSINESS_CARD_MAX_HEIGHT = 280;
export const BUSINESS_CARD_PAGE_SIZE = 20;

// 首页目标环按完成进度分段，与另一端保持一致。
export function goalProgressColor(percent: number) {
  if (percent <= 33) return '#409cff';
  if (percent <= 66) return '#16c5b2';
  return '#30d158';
}

export const GOAL_RING_WIDTH = 5;
export const GOAL_RING_RADIUS = (54 - GOAL_RING_WIDTH) / 2;

export function goalRingDasharray(percent: number) {
  if (percent >= 100) return undefined;
  const circumference = 2 * Math.PI * GOAL_RING_RADIUS;
  // 两个圆头合计占一个线宽，扣除后 99% 仍有缺口。
  const arc = Math.max(0.01, (circumference * percent) / 100 - GOAL_RING_WIDTH);
  return `${arc} ${circumference}`;
}

export interface BusinessCardItem {
  id: string;
  title: string;
  subtitle: string;
  detail?: string;
  progressPercent?: number;
  dueDate?: string;
  icon?: string;
  emoji?: string;
  fileId?: string;
  coverUrl?: string;
  media?: boolean;
  autoRenew?: boolean;
  badge?: string;
  badgeUrgent?: boolean;
  membership?: boolean;
  providerIconKey?: null | string;
  category?: string;
  inProgress?: boolean;
  record: unknown;
}

export interface BusinessCardPage {
  items: BusinessCardItem[];
  hasMore: boolean;
}

export function hasMoreRecords(
  total: null | number,
  page: number,
  size: number,
  received: number,
) {
  if (typeof total !== 'number' || !Number.isSafeInteger(total) || total < 0)
    throw new Error('Invalid pagination total');
  return received > 0 && page * size < total;
}

export function dateDistance(date: string, expired = false) {
  const days = dayjs(date).startOf('day').diff(dayjs().startOf('day'), 'day');
  if (days === 0) return expired ? '今日到期' : '就是今天';
  return days > 0
    ? `还有 ${days} 天`
    : `${expired ? '已过期' : '已经'} ${Math.abs(days)} 天`;
}

export function sortMemberships(records: MembershipVO[]) {
  const today = dayjs().format('YYYY-MM-DD');
  return records
    .filter(
      (row) => row.status !== 'expired' && row.expiryDate.slice(0, 10) >= today,
    )
    .sort((a, b) => {
      const dateOrder = a.expiryDate.localeCompare(b.expiryDate);
      if (dateOrder !== 0) return dateOrder;
      return a.id.length === b.id.length
        ? b.id.localeCompare(a.id)
        : b.id.length - a.id.length;
    });
}

export function requirePinnedRows<T extends { isPinned?: number }>(
  rows: T[],
): T[] {
  if (rows.some((row) => row.isPinned !== 0 && row.isPinned !== 1))
    throw new Error('Home pin API is not ready');
  return rows.filter((row) => row.isPinned === 1);
}
