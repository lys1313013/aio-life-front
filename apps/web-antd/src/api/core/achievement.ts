import type { AchievementOverviewVO, ApiRequests } from '#/api/payload';

import { pickPayload } from '#/api/payload';
import { requestClient } from '#/api/request';

const path = '/achievements';

export async function getAchievements() {
  return requestClient.get<AchievementOverviewVO>(path);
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
