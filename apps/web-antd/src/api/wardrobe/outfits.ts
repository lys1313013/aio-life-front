import type {
  OutfitCreateReq,
  OutfitUpdateReq,
  WardrobeOutfitPageVO,
  WardrobeOutfitVO,
} from '#/api/payload';

import { pickPayload } from '#/api/payload';
import { getQuery } from '#/api/query';
import { requestClient } from '#/api/request';

const path = '/wardrobe/outfits';
export const outfitApi = {
  page: (params: {
    itemId?: string;
    keyword?: string;
    page: number;
    pageSize: number;
    scene?: string[];
    season?: string[];
    sort?: string;
  }) => getQuery<WardrobeOutfitPageVO>(path, params),
  detail: (id: string) => requestClient.get<WardrobeOutfitVO>(`${path}/${id}`),
  create: (data: OutfitCreateReq) =>
    requestClient.post<WardrobeOutfitVO>(
      path,
      pickPayload('OutfitCreateReq', data),
    ),
  update: (id: string, data: OutfitUpdateReq) =>
    requestClient.put<WardrobeOutfitVO>(
      `${path}/${id}`,
      pickPayload('OutfitUpdateReq', data),
    ),
  remove: (id: string, version: number) =>
    requestClient.delete(`${path}/${id}`, { params: { version } }),
};
