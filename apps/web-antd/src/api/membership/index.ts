import type { ApiRequests } from '#/api/payload';

import { pickPayload } from '#/api/payload';
import { requestClient } from '#/api/request';

/**
 * 会员请求 DTO
 */
export interface MembershipReq {
  id?: string;
  name: string;
  category?: string;
  provider?: null | string;
  providerId?: null | string;
  icon?: string;
  color?: string;
  startDate?: null | string;
  expiryDate: null | string;
  price?: null | number;
  billingCycle?: string;
  monthlyAmount?: number;
  autoRenew?: number;
  isPinned?: number;
  remark?: null | string;
}

/**
 * 会员 VO
 */
export interface MembershipVO {
  id: string;
  name: string;
  category?: string;
  provider?: string;
  providerId?: null | string;
  icon?: string;
  color?: string;
  startDate?: string;
  expiryDate: null | string;
  price?: number;
  billingCycle?: string;
  monthlyAmount?: number;
  autoRenew?: number;
  isPinned: number;
  remark?: string;
  providerName?: string;
  providerIconKey?: null | string;
  /** 只读平台图标主色，与订阅自身的 color 分开。 */
  providerIconColor: null | string;
  /** active-生效中 expiring-即将到期 renewing-即将续费 expired-已过期 */
  status: 'active' | 'expired' | 'expiring' | 'renewing';
  /** 剩余天数，已过期为负数，终生订阅为空 */
  remainingDays: null | string;
}

/**
 * 会员统计 VO
 */
export interface MembershipStatsVO {
  activeCount: number;
  expiringCount: number;
  renewingCount: number;
  expiredCount: number;
  expiringThisMonthCount: number;
  renewingThisMonthCount: number;
  monthlyAmount: number;
}

/**
 * 查询会员列表
 */
export async function queryMemberships() {
  return await requestClient.get<MembershipVO[]>('/membership/list');
}

/**
 * 获取会员统计
 */
export async function getMembershipStats() {
  return await requestClient.get<MembershipStatsVO>('/membership/stats');
}

/**
 * 新增会员
 */
export async function createMembership(
  data: ApiRequests['MembershipCreateReq'],
) {
  return await requestClient.post<MembershipVO>(
    '/membership',
    pickPayload('MembershipCreateReq', data),
  );
}

/**
 * 修改会员
 */
export async function updateMembership(data: ApiRequests['MembershipReq']) {
  return await requestClient.put<MembershipVO>(
    '/membership',
    pickPayload('MembershipReq', data),
  );
}

/**
 * 删除会员
 */
export async function deleteMembership(id: string) {
  return await requestClient.delete<void>(`/membership/${id}`);
}
