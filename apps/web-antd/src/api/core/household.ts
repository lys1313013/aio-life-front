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
export async function getItem(id: string) {
  return requestClient.get<HouseholdItemVO>(`${path}/${id}`);
}
export async function createItems(form: HouseholdCreateReq) {
  return requestClient.post<HouseholdItemVO[]>(
    path,
    pickPayload('HouseholdCreateReq', form),
  );
}
/** 生活用品使用完整表单替换，清空控件后仍提交对应字段。 */
export async function updateItem(id: string, form: HouseholdItemReq) {
  return requestClient.put<HouseholdItemVO>(
    `${path}/${id}`,
    pickPayload('HouseholdItemReq', {
      ...form,
      afterOpenMonths: form.afterOpenMonths ?? null,
      brand: form.brand || null,
      color: form.color || null,
      endDate: form.endDate || null,
      expiryDate: form.expiryDate || null,
      fileId: form.fileId || null,
      location: form.location || null,
      purchaseDate: form.purchaseDate || null,
      purchasePlace: form.purchasePlace || null,
      purchasePrice:
        form.purchasePrice === '' ? null : (form.purchasePrice ?? null),
      remark: form.remark || null,
      replacementDays: form.replacementDays ?? null,
      spec: form.spec || null,
      startDate: form.startDate || null,
      typeId: form.typeId || null,
    }),
  );
}
export async function deleteItem(id: string) {
  return requestClient.delete<boolean>(`${path}/${id}`);
}
