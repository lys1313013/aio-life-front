import type {
  ApiRequests,
  ExpenseTagChangeVO,
  ExpenseTagSummaryVO,
  ExpenseTagVO,
  UserTagVO,
} from '#/api/payload';

import { pickPayload } from '#/api/payload';
import { getQuery } from '#/api/query';
import { requestClient } from '#/api/request';

export type ExpenseTag = ExpenseTagVO & {
  id: string;
  name: string;
  isEnabled: number;
};
export type UserTag = ExpenseTag &
  UserTagVO & { scope: string; bizTypes: string[]; sortOrder: number };

const path = '/expense/tags';

export function listExpenseTags() {
  return getQuery<UserTag[]>(path);
}
export function tagSummary(year?: number) {
  return getQuery<ExpenseTagSummaryVO[]>(path + '/summary', { year });
}
export function createTag(data: ApiRequests['UserTagCreateReq']) {
  return requestClient.post<UserTag>(
    path,
    pickPayload('UserTagCreateReq', data),
  );
}
export function updateTag(id: string, data: ApiRequests['UserTagUpdateReq']) {
  return requestClient.put<UserTag>(
    path + '/' + id,
    pickPayload('UserTagUpdateReq', data),
  );
}
export function removeTag(id: string) {
  return requestClient.delete(path + '/' + id);
}
export function orderTags(tagIds: string[]) {
  return requestClient.put<UserTag[]>(
    path + '/order',
    pickPayload('UserTagOrderReq', { tagIds }),
  );
}
export function batchTags(data: ApiRequests['ExpenseTagBatchReq']) {
  return requestClient.put<ExpenseTagChangeVO[]>(
    path + '/batch',
    pickPayload('ExpenseTagBatchReq', data),
  );
}
