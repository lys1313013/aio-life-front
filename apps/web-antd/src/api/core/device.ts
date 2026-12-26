import type { ApiRequests, DeviceStatisticsVO, DeviceVO } from '#/api/payload';

import { pickPayload } from '#/api/payload';
import { getQuery } from '#/api/query';
import { requestClient } from '#/api/request';
import { afterHomeSectionWrite } from '#/utils/home-section-change';

import { ATTACHMENT_BIZ_TYPE, uploadFile } from './common';

export type DeviceRecord = DeviceVO & { id: string; name: string };

export async function query(data: {
  condition?: { name?: string };
  page: number;
  pageSize: number;
  type?: string;
}) {
  return getQuery<{ items: DeviceRecord[]; total: number }>(
    '/device/query',
    data,
  );
}

/** 一次返回全部设备及各分类统计，与当前明细页无关。 */
export async function getDeviceStatistics() {
  return getQuery<DeviceStatisticsVO[]>('/device/statistics');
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
