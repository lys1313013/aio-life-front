import type { ApiRequests, WardrobePresetVO } from '#/api/payload';

import { pickPayload } from '#/api/payload';
import { requestClient } from '#/api/request';

const path = '/system/wardrobe-categories';

export interface Preset extends WardrobePresetVO {
  id: string;
  name: string;
  sortOrder: number;
}

function readPreset(row: WardrobePresetVO): Preset {
  const { id, name, parentId, sortOrder } = row;
  if (
    typeof id !== 'string' ||
    !id ||
    typeof name !== 'string' ||
    (parentId !== null && typeof parentId !== 'string') ||
    typeof sortOrder !== 'number' ||
    !Number.isInteger(sortOrder)
  )
    throw new Error('公共分类数据异常');
  return { ...row, id, name, sortOrder };
}

export async function listPresets() {
  const rows = await requestClient.get<WardrobePresetVO[]>(path);
  return rows.map((row) => readPreset(row));
}

export async function savePreset(
  data: ApiRequests['WardrobeCategorySaveReq'],
  id?: string,
) {
  const body = pickPayload('WardrobeCategorySaveReq', data);
  return readPreset(
    id
      ? await requestClient.put<WardrobePresetVO>(`${path}/${id}`, body)
      : await requestClient.post<WardrobePresetVO>(path, body),
  );
}

export async function deletePreset(id: string) {
  return requestClient.delete<void>(`${path}/${id}`);
}
