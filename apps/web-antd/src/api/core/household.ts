import type { PageResult } from '#/api/pagination';
import type {
  HouseholdCreateReq,
  HouseholdItemReq,
  HouseholdItemVO,
} from '#/api/payload';

import { pickPayload } from '#/api/payload';
import { getQuery } from '#/api/query';
import { requestClient } from '#/api/request';

const path = '/household/items';

export async function listItems(params: {
  keyword?: string;
  page: number;
  pageSize: number;
  status?: number;
  typeId?: string;
}) {
  return getQuery<PageResult<HouseholdItemVO>>(path, params);
}
export async function createItems(form: HouseholdCreateReq) {
  return requestClient.post<HouseholdItemVO[]>(
    path,
    pickPayload('HouseholdCreateReq', form),
  );
}
export async function updateItem(id: string, form: HouseholdItemReq) {
  return requestClient.put<HouseholdItemVO>(
    `${path}/${id}`,
    pickPayload('HouseholdItemReq', form),
  );
}
export async function deleteItem(id: string) {
  return requestClient.delete<boolean>(`${path}/${id}`);
}
