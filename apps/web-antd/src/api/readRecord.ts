import type {
  DoubanImportPreview,
  DoubanImportResult,
} from './core/douban-import';
import type { ProgressStatus } from './core/progress-status';

import type {
  ApiRequests,
  RankingBadgeVO,
  ReadRecordParseVO,
} from '#/api/payload';

import { pickPayload } from '#/api/payload';
import { getQuery } from '#/api/query';
import { requestClient } from '#/api/request';

import { ATTACHMENT_BIZ_TYPE, uploadFile } from './core/common';

/**
 * 阅读记录接口
 */
export namespace ReadRecordApi {
  export interface ReadRecordQuery {
    rankingListId?: string;
    title?: string;
    type?: number;
    statuses?: ProgressStatus[];
    homeOrder?: boolean;
    inProgressFirst?: boolean;
    page?: number;
    pageSize?: number;
  }

  export interface ReadRecordVO {
    id: string;
    title: string;
    type: number;
    author: string;
    publication?: null | string;
    rating?: null | number;
    markedDate?: null | string;
    url: string;
    fileId: string;
    creativeWorkId?: null | string;
    rankings?: RankingBadgeVO[];
    coverImgUrl: string;
    status: ProgressStatus;
    totalProgress: number;
    currentProgress: number;
    startDate: string;
    finishDate: string;
    remark: string;
  }

  /**
   * 分页查询
   */
  export function pageList(data: ReadRecordQuery) {
    return getQuery<{ items: ReadRecordVO[]; total: null | number }>(
      '/read-record/page',
      data,
    );
  }

  /**
   * 新增
   */
  export function save(data: ApiRequests['ReadRecordCreateReq']) {
    return requestClient.post<string>(
      '/read-record',
      pickPayload('ReadRecordCreateReq', data),
    );
  }

  /**
   * 更新
   */
  export function update(data: ApiRequests['ReadRecordReq']) {
    return requestClient.put(
      '/read-record',
      pickPayload('ReadRecordReq', data),
    );
  }

  /**
   * 删除
   */
  export function remove(id: string) {
    return requestClient.delete(`/read-record/${id}`);
  }

  /**
   * 解析豆瓣链接
   */
  export function parseDouban(url: string) {
    return requestClient.get<ReadRecordParseVO>('/read-record/parse-douban', {
      params: { url },
    });
  }

  /**
   * 获取想看和在看的数据
   */
  export function listActive() {
    return requestClient.get<ReadRecordVO[]>('/read-record/active');
  }

  /**
   * 根据ID获取详情
   */
  export function getById(id: string) {
    return requestClient.get<ReadRecordVO>(`/read-record/${id}`);
  }

  export function previewDoubanImport(
    data: ApiRequests['DoubanBookImportReq'],
  ) {
    return requestClient.post<DoubanImportPreview>(
      '/read-record/import/douban/preview',
      pickPayload('DoubanBookImportReq', data),
    );
  }

  export function importDouban(data: ApiRequests['DoubanBookImportReq']) {
    return requestClient.post<DoubanImportResult>(
      '/read-record/import/douban',
      pickPayload('DoubanBookImportReq', data),
    );
  }

  export const uploadCover = (file: File) => {
    return uploadFile(file, ATTACHMENT_BIZ_TYPE.READ_RECORD);
  };
}
