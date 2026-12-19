import type { Task } from './todo';

import { requestClient } from '#/api/request';

export interface DashboardCard {
  icon: string;
  iconColor?: string;
  iconClickUrl?: string;
  title: string;
  titleClickUrl?: string;
  value: string;
  valueColor?: string;
  totalTitle?: string;
  totalValue?: string;
  refreshInterval?: number;
}

export interface DashboardTaskItem {
  type: string;
  title: string;
  totalTitle: string;
  icon: string;
  iconColor?: string;
}

/**
 * Get list of dashboard tasks (card types)
 */
export async function getDashboardTasks() {
  return await requestClient.get<DashboardTaskItem[]>('/dashboard/tasks');
}

/**
 * Get details for a specific dashboard card type
 */
export async function getDashboardCardDetail(type: string) {
  return await requestClient.get<DashboardCard>(`/dashboard/card/${type}`);
}

export async function getWatchedTasks() {
  return requestClient.get<Task[]>('/tasks/watched');
}
