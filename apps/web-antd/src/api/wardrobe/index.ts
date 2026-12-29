import type { ApiRequests } from '#/api/payload';

import { pickPayload } from '#/api/payload';
import { getQuery } from '#/api/query';
import { requestClient } from '#/api/request';
import { imageApiUrl } from '#/utils/file';
import { afterHomeSectionWrite } from '#/utils/home-section-change';

import { ATTACHMENT_BIZ_TYPE, uploadFile } from '../core/common';

/**
 * 衣物请求 DTO
 */
export interface WardrobeItemReq {
  id?: string;
  name: string;
  rating: number;
  isPinned: number;
  status: string;
  categoryId?: string;
  color?: string;
  brand?: string;
  season?: string[];
  purchaseDate?: string;
  purchasePrice?: number;
  fileId?: null | string;
  size?: string;
  remark?: string;
}

/**
 * 衣物 VO
 */
export interface WardrobeItemVO {
  id: string;
  name: string;
  rating: number;
  isPinned: number;
  status: string;
  categoryId?: string;
  categoryName?: string;
  color?: string;
  brand?: string;
  season?: string[];
  purchaseDate?: string;
  purchasePrice?: number;
  fileId?: string;
  size?: string;
  remark?: string;
  createTime?: string;
}

/**
 * 分类 VO
 */
export interface CategoryVO {
  id: string;
  name: string;
  icon: null | string;
  parentId: null | string;
  sortOrder: number;
  preset: boolean;
  children: CategoryVO[];
}

/**
 * 统计数据 VO
 */
export interface WardrobeStatsVO {
  totalCount: number;
  categoryCount: Record<string, number>;
  seasonCount: Record<string, number>;
  totalValue: number;
  avgPurchasePrice: number;
}

// ==================== 衣物接口 ====================

export type WardrobeSort =
  | 'PRICE_ASC'
  | 'PRICE_DESC'
  | 'RATING_ASC'
  | 'RATING_DESC';

export interface WardrobeItemPage {
  items: WardrobeItemVO[];
  usedCategoryIds: null | string[];
  seasonCount: Record<string, number>;
  total: number;
  totalValue: number;
}

/** 查询当前页和全部匹配衣物的统计。 */
export async function getWardrobeItems(params: {
  categoryId?: string;
  keyword?: string;
  page: number;
  pageSize: number;
  season?: string;
  sort?: WardrobeSort;
}) {
  return getQuery<WardrobeItemPage>('/wardrobe/items', params);
}

/**
 * 获取衣物详情
 */
export async function getWardrobeItem(id: string) {
  return requestClient.get<WardrobeItemVO>(`/wardrobe/items/${id}`);
}

/**
 * 保存衣物
 */
export async function saveWardrobeItem(
  data: ApiRequests['WardrobeItemSaveReq'],
) {
  return afterHomeSectionWrite(
    'wardrobe',
    requestClient.post(
      '/wardrobe/items',
      pickPayload('WardrobeItemSaveReq', data),
    ),
  );
}

/**
 * 更新衣物
 */
export async function updateWardrobeItem(
  id: string,
  data: ApiRequests['WardrobeItemSaveReq'],
) {
  return afterHomeSectionWrite(
    'wardrobe',
    requestClient.put(
      `/wardrobe/items/${id}`,
      pickPayload('WardrobeItemSaveReq', data),
    ),
  );
}

/**
 * 删除衣物
 */
export async function deleteWardrobeItem(id: string) {
  return afterHomeSectionWrite(
    'wardrobe',
    requestClient.delete(`/wardrobe/items/${id}`),
  );
}

/**
 * 获取统计数据
 */
export async function getWardrobeStats() {
  return requestClient.get<WardrobeStatsVO>('/wardrobe/stats');
}

/**
 * 上传衣物照片
 */
export async function uploadWardrobePhoto(file: File) {
  return uploadFile(file, ATTACHMENT_BIZ_TYPE.WARDROBE_ITEM);
}

export async function discardWardrobePhoto(
  fileId: string,
  closingToken?: string,
) {
  const path = `/wardrobe/draft-photos/${fileId}`;
  if (!closingToken) return requestClient.delete(path);

  // 文档退出时普通请求可能被浏览器中止，使用 keepalive 尽力送达。
  const response = await fetch(imageApiUrl(path), {
    method: 'DELETE',
    keepalive: true,
    credentials: 'omit',
    redirect: 'error',
    headers: { Authorization: `Bearer ${closingToken}` },
  });
  const result = response.ok ? await response.json() : null;
  if (result?.code !== 0) throw new Error('未保存照片清理失败');
}

// ==================== 分类接口 ====================

/**
 * 获取分类列表
 */
export async function getCategories() {
  return requestClient.get<CategoryVO[]>('/wardrobe/categories');
}

/**
 * 保存分类
 */
export async function saveCategory(
  data: ApiRequests['WardrobeCategorySaveReq'],
) {
  return requestClient.post(
    '/wardrobe/categories',
    pickPayload('WardrobeCategorySaveReq', data),
  );
}

/**
 * 更新分类
 */
export async function updateCategory(
  id: string,
  data: ApiRequests['WardrobeCategorySaveReq'],
) {
  return requestClient.put(
    `/wardrobe/categories/${id}`,
    pickPayload('WardrobeCategorySaveReq', data),
  );
}

/**
 * 删除分类
 */
export async function deleteCategory(id: string) {
  return requestClient.delete(`/wardrobe/categories/${id}`);
}
