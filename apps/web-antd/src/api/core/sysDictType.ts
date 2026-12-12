import type { PageResult } from '#/api/pagination';
import type { ApiRequests, SysDictTypeVO } from '#/api/payload';

import { fetchAllPages } from '#/api/pagination';
import { pickPayload } from '#/api/payload';
import { getQuery } from '#/api/query';
import { requestClient } from '#/api/request';

/**
 * 查询
 */
export async function query(data: any) {
  return await getQuery('/sysDictType/query', data);
}

export async function queryAll() {
  return await fetchAllPages((params) =>
    getQuery<PageResult<SysDictTypeVO>>('/sysDictType/query', params),
  );
}

/**
 * 新增
 */
export async function add(data: ApiRequests['SysDictTypeCreateReq']) {
  return await requestClient.post(
    '/sysDictType',
    pickPayload('SysDictTypeCreateReq', data),
  );
}

/**
 * 更新
 */
export async function update(
  id: string,
  data: ApiRequests['SysDictTypeUpdateReq'],
) {
  return await requestClient.put(
    `/sysDictType/${id}`,
    pickPayload('SysDictTypeUpdateReq', data),
  );
}

/**
 * 删除
 */
export async function deleteData(data: { id: string }) {
  return await requestClient.delete(`/sysDictType/${data.id}`);
}
