import { pickPayload } from '#/api/payload';
import { requestClient } from '#/api/request';

export interface QuickNavCandidate {
  searchKeywords?: string[];
  color?: string;
  icon: string;
  menuId: string;
  parentTitle?: string;
  path: string;
  target: 'blank' | 'self';
  title: string;
}

export interface QuickNavItem {
  color?: string;
  isEnabled: number;
  icon: string;
  menuId: string;
  path: string;
  sortOrder: number;
  target: 'blank' | 'self';
  title: string;
}

export interface QuickNavSaveItem {
  isEnabled: number;
  menuId: string;
  sortOrder: number;
}

export const QUICK_NAV_MAX = 15;

export async function getQuickNavCandidatesApi() {
  return requestClient.get<QuickNavCandidate[]>('/quick-nav/candidates');
}

export async function getMyQuickNavApi() {
  return requestClient.get<QuickNavItem[]>('/quick-nav/my');
}

export async function saveMyQuickNavApi(items: QuickNavSaveItem[]) {
  return requestClient.post<QuickNavItem[]>(
    '/quick-nav/my',
    pickPayload('QuickNavSaveReq', { items }),
  );
}
