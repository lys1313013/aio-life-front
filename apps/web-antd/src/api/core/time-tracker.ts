import type { ApiRequests } from '#/api/payload';

import { pickPayload } from '#/api/payload';
import { getQuery } from '#/api/query';
import { requestClient } from '#/api/request';

export interface ExerciseDetail {
  id?: string;
  exerciseTypeId: string;
  exerciseCount?: number;
  description?: string;
}

/**
 * 时间记录实体接口
 */
export interface TimeRecordEntity {
  categoryId: string;
  date: string;
  /** 当天 0:00 起的分钟数，0–1439，闭区间包含该分钟 */
  startMinute: number;
  /** 当天 0:00 起的分钟数，0–1439，闭区间包含该分钟 */
  endMinute: number;
  title: string;
  description: string;
  /** 时长（分钟），闭区间 endMinute - startMinute + 1 */
  durationMinutes: number;
  isManual: number;
  id: string;
  exercises?: ExerciseDetail[]; // Allow sending exercises to backend
  relateId?: string;
  relateType?: number;
}

/** 查询指定日期的完整记录，不分页。 */
export async function query(data: {
  condition: { date: string };
}): Promise<TimeRecordEntity[]> {
  return await getQuery('/timeRecord/query', data);
}

/**
 * 查询数据
 */
export async function queryByDateRange(data: any): Promise<TimeRecordEntity[]> {
  return await getQuery('/timeRecord/queryByDateRange', data);
}

/**
 * 根据ID获取详情
 */
export async function getById(
  id: string,
): Promise<TimeRecordEntity & { exerciseVersion: string }> {
  return await requestClient.get(`/timeRecord/${id}`);
}

/**
 * 更新数据
 */
export async function update(
  data: ApiRequests['TimeRecordUpdateReq'] & { id: string },
): Promise<void> {
  return await requestClient.put(
    `/timeRecord/${data.id}`,
    pickPayload('TimeRecordUpdateReq', data),
  );
}

/**
 * 保存数据
 */
export async function save(
  data: ApiRequests['TimeRecordSaveReq'],
): Promise<string> {
  return await requestClient.post(
    '/timeRecord',
    pickPayload('TimeRecordSaveReq', data),
  );
}

/**
 * 删除数据
 */
export async function deleteData(data: { id: string }): Promise<void> {
  return await requestClient.delete(`/timeRecord/${data.id}`);
}

/**
 * 删除数据
 */
export async function deleteByDate(
  data: ApiRequests['TimeRecordDeleteByDateReq'],
): Promise<void> {
  return await requestClient.post(
    '/timeRecord/deleteByDate',
    pickPayload('TimeRecordDeleteByDateReq', data),
  );
}

/**
 * 获取推荐分类
 */
export async function recommendType(params: {
  date: string;
  time: number;
}): Promise<string> {
  return await requestClient.get('/timeRecord/recommendType', { params });
}

/**
 * 获取推荐分类
 */
export async function recommendNext(params: { date: string }): Promise<{
  recommend: null | TimeRecordEntity;
  records: TimeRecordEntity[];
}> {
  return await requestClient.get('/timeRecord/recommendNext', { params });
}

/**
 * 获取时迹关联业务类型列表
 */
export async function getRelateTypes(): Promise<
  Array<{ label: string; value: number }>
> {
  return await requestClient.get('/timeRecord/relateTypes');
}
