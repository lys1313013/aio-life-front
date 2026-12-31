import type { MembershipVO } from '#/api/membership';

export function membershipDate(row: MembershipVO) {
  if (!row.expiryDate) return '终生有效';
  return row.expiryDate + (row.status === 'renewing' ? ' 预计续费' : ' 到期');
}

export function renewalCountdown(days: null | string) {
  if (days === null) return '即将续费';
  return days === '0' ? '今日续费' : `${days} 天后续费`;
}
