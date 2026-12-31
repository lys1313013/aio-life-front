import type { ApiRequests, DeviceStatisticsVO, DeviceVO } from '#/api/payload';

import { pickPayload } from '#/api/payload';
import { getQuery } from '#/api/query';
import { requestClient } from '#/api/request';
import { afterHomeSectionWrite } from '#/utils/home-section-change';

import { ATTACHMENT_BIZ_TYPE, uploadFile } from './common';

export type DeviceRecord = DeviceVO & { id: string; name: string };

export interface DeviceFilters {
  keyword?: string;
  startDate?: string;
  endDate?: string;
  minPrice?: string;
  maxPrice?: string;
}

export type DeviceSort =
  | 'PRICE_ASC'
  | 'PRICE_DESC'
  | 'RATING_ASC'
  | 'RATING_DESC';

export async function query(
  data: DeviceFilters & {
    condition?: { name?: string };
    page: number;
    pageSize: number;
    sort?: DeviceSort;
    status?: string;
    type?: string;
  },
) {
  return getQuery<{ items: DeviceRecord[]; total: number }>(
    '/device/query',
    data,
  );
}

/** 筛选后的总计和各分类统计，不传分类、分页或排序。 */
export async function getDeviceStatistics(filters: DeviceFilters = {}) {
  return getQuery<DeviceStatisticsVO[]>('/device/statistics', filters);
}

export async function getDevice(id: string) {
  return requestClient.get<DeviceRecord | null>(`/device/${id}`);
}

/**
 * 新增
 */
export async function add(data: ApiRequests['DeviceCreateReq']) {
  return afterHomeSectionWrite(
    'device',
    requestClient.post('/device', pickPayload('DeviceCreateReq', data)),
  );
}

/**
 * 更新
 */
export async function update(id: string, data: ApiRequests['DeviceUpdateReq']) {
  return afterHomeSectionWrite(
    'device',
    requestClient.put(`/device/${id}`, pickPayload('DeviceUpdateReq', data)),
  );
}

/**
 * 上传设备图片
 */
export async function uploadImage(file: File) {
  return await uploadFile(file, ATTACHMENT_BIZ_TYPE.DEVICE);
}

/**
 * 删除
 */
export async function deleteData(id: string) {
  return afterHomeSectionWrite('device', requestClient.delete(`/device/${id}`));
}
