import type { PageResult } from '#/api/pagination';
import type {
  ApiRequests,
  ExerciseRecordVO,
  ExerciseTypeVO,
} from '#/api/payload';

import { pickPayload } from '#/api/payload';
import { getQuery } from '#/api/query';
import { requestClient } from '#/api/request';

export type ExerciseType = ExerciseTypeVO & { dictLabel: string; id: string };

/** 包括停用项供历史回显。目录一次取齐，避免按一级分组逐个请求。 */
export async function getExerciseTypes(): Promise<ExerciseType[]> {
  const types = await getQuery<ExerciseTypeVO[]>('/exerciseRecord/types');
  return types.map((type) => {
    if (!type.id || typeof type.id !== 'string')
      throw new TypeError('运动类型缺少 ID');
    return { ...type, id: type.id, dictLabel: type.dictLabel || '未命名运动' };
  });
}

export interface ExercisePage {
  page: number;
  pageSize: number;
  condition: Record<string, unknown>;
}

export type ExerciseRow = ExerciseRecordVO & { id: string };

/** 翻页和编辑均以字符串 ID 识别记录，缺失时整页交给调用方重试。 */
export async function query(
  data: ExercisePage,
): Promise<PageResult<ExerciseRow>> {
  const result = await getQuery<PageResult<ExerciseRecordVO>>(
    '/exerciseRecord/query',
    data,
  );
  const items = result.items.map((row) => {
    if (typeof row.id !== 'string' || !row.id) {
      throw new TypeError('运动记录缺少字符串 ID');
    }
    return { ...row, id: row.id };
  });
  return { ...result, items };
}

export interface ExerciseStatisticsPoint {
  exerciseTypeId: string;
  exerciseDate: string;
  exerciseCount: number;
  recordCount: number;
}

/** 完整历史按日和类型聚合，不受明细分页与条数上限影响。 */
export async function getStatisticsSummary(data: {
  description?: string;
  endDate?: string;
  exerciseTypeId?: string;
  startDate?: string;
}) {
  return await getQuery<ExerciseStatisticsPoint[]>(
    '/exerciseRecord/statistics/summary',
    data,
  );
}

/**
 * 获取运动记录统计数据，用于统计图表
 */
export async function getStatistics(data: any) {
  return await getQuery('/exerciseRecord/statistics', data);
}

/**
 * 获取轻量级运动记录统计数据，用于统计图表
 */
export async function getLightStatistics(data: any) {
  return await getQuery('/exerciseRecord/statistics/light', data);
}

/**
 * 获取所有运动记录（不分页），用于统计图表（已废弃，请使用 getStatistics）
 * @deprecated
 */
export async function getAll(data: any) {
  console.warn('getAll 方法已废弃，请使用 getStatistics 或 getLightStatistics');
  return await getStatistics(data);
}

/**
 * 新增运动记录
 */
export async function add(data: ApiRequests['ExerciseRecordCreateReq']) {
  return await requestClient.post(
    '/exerciseRecord',
    pickPayload('ExerciseRecordCreateReq', data),
  );
}

/**
 * 修改运动记录
 */
export async function update(
  data: ApiRequests['ExerciseRecordUpdateReq'] & { id: string },
) {
  return await requestClient.put(
    `/exerciseRecord/${data.id}`,
    pickPayload('ExerciseRecordUpdateReq', data),
  );
}

/**
 * 批量删除运动记录
 */
export async function deleteBatch(data: ApiRequests['CommonReq']) {
  return await requestClient.post(
    '/exerciseRecord/deleteBatch',
    pickPayload('CommonReq', data),
  );
}

/**
 * 获取运动记录详情
 */
export async function get(data: { id: string }) {
  return await requestClient.get(`/exerciseRecord/get/${data.id}`);
}

/**
 * 首页运动（按天 × 运动类型聚合），游标分页
 */
export interface ExerciseDashboardTrendPointVO {
  date: string;
  count: number;
}

export interface ExerciseDashboardItemVO {
  exerciseTypeId?: string;
  typeLabel?: string;
  icon?: string;
  color?: string;
  count?: number;
  prevDate?: string;
  prevCount?: number;
  deltaCount?: number;
  deltaPercent?: number;
  /** 截至本日最近 5 个运动日的同类型合计，按日期升序。 */
  trend?: ExerciseDashboardTrendPointVO[];
}

export interface ExerciseDashboardDayVO {
  date?: string;
  totalCount?: null | number;
  items?: ExerciseDashboardItemVO[];
}

export interface ExerciseDashboardSummaryVO {
  lastDate?: string;
  hasMore?: boolean;
  days?: ExerciseDashboardDayVO[];
}

export async function getDashboardSummaryApi(params?: {
  lastDate?: string;
  pageSize?: number;
}) {
  return await requestClient.get<ExerciseDashboardSummaryVO>(
    '/exerciseRecord/dashboardSummary',
    { params },
  );
}
