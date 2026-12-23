import type {
  AchievementOverviewVO,
  AchievementWearVO,
  ApiRequests,
} from '#/api/payload';

import { pickPayload } from '#/api/payload';
import { requestClient } from '#/api/request';

const path = '/achievements';

export async function getAchievements() {
  return requestClient.get<AchievementOverviewVO>(path);
}

// 个人中心后台读快照，业务码 2001 只显示锁，用户进入图鉴时再验证。
export async function getProfileAchievements() {
  const result = await requestClient.get<{
    code: number;
    data: AchievementOverviewVO;
  }>(path, { responseReturn: 'body' });
  if (result.code === 2001) return null;
  if (result.code !== 0 || !Array.isArray(result.data?.items)) {
    throw new Error('成就加载失败');
  }
  return result.data;
}

// 快速返回个人中心时，等本账号的佩戴操作结束再读取快照。
const writes = new Map<string, Promise<AchievementWearVO>>();

export async function waitForWear(owner: string) {
  await writes.get(owner)?.catch(() => null);
}

export async function setAchievementWear(
  owner: string,
  code: string,
  data: ApiRequests['AchievementWearReq'],
) {
  if (writes.has(owner)) throw new Error('正在保存佩戴状态');
  const task = requestClient.put<AchievementWearVO>(
    `${path}/${code}/wear`,
    pickPayload('AchievementWearReq', data),
  );
  writes.set(owner, task);
  try {
    return await task;
  } finally {
    writes.delete(owner);
  }
}

export async function refreshAchievements() {
  return requestClient.post<AchievementOverviewVO>(
    `${path}/refresh`,
    undefined,
    { timeout: 45_000 },
  );
}

export async function markAchievementsSeen(
  data: ApiRequests['AchievementSeenReq'],
) {
  return requestClient.post<void>(
    `${path}/seen`,
    pickPayload('AchievementSeenReq', data),
  );
}
