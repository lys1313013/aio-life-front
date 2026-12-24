import type { ApiRequests } from '#/api/payload';

import { pickPayload } from '#/api/payload';
import { requestClient } from '#/api/request';

export interface MbtiResult {
  id?: string;
  testId: string;
  mbtiType: string;
  createTime?: string;
  predictions?: string;
  traitOrderConscious?: string;
  traitOrderShadow?: string;
  matches?: string;
  resultsPage?: string;
}

export interface TestInfo {
  testId: string;
  testUrl?: string;
  success: boolean;
  message?: string;
}

export interface CheckResult {
  success: boolean;
  mbtiType?: string;
  predictions?: Record<string, number>;
  traitOrderConscious?: {
    child?: string;
    hero?: string;
    inferior?: string;
    parent?: string;
  };
  traitOrderShadow?: {
    critic?: string;
    demon?: string;
    nemesis?: string;
    trickster?: string;
  };
  matches?: string[];
  resultsPage?: string;
  data?: object;
  message?: string;
}

export async function createMbtiTest() {
  return await requestClient.post<TestInfo>('/mbti/test');
}

export async function checkMbtiResult(testId: string) {
  return await requestClient.get<CheckResult>(
    `/mbti/test/${encodeURIComponent(testId)}`,
  );
}

export async function saveMbtiResult(result: ApiRequests['MbtiResultSaveReq']) {
  return await requestClient.post<void>(
    '/mbti/result',
    pickPayload('MbtiResultSaveReq', result),
  );
}

export async function getMbtiHistory() {
  return await requestClient.get<MbtiResult[]>('/mbti/results');
}

export async function getMbtiById(id: string) {
  return await requestClient.get<MbtiResult>(`/mbti/result/${id}`);
}

export async function deleteMbtiResult(id: string) {
  return await requestClient.delete<void>(`/mbti/result/${id}`);
}
