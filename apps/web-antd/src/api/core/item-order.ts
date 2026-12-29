import type { ApiRequests } from '#/api/payload';

import { pickPayload } from '#/api/payload';
import { requestClient } from '#/api/request';

export type OrderResource =
  | '/device'
  | '/household/items'
  | '/membership'
  | '/wardrobe/items';

export async function moveItem(
  resource: OrderResource,
  move: ApiRequests['ItemMoveReq'],
) {
  return requestClient.put<string[]>(
    `${resource}/order`,
    pickPayload('ItemMoveReq', move),
  );
}

/** 只排列本地已有的记录，筛选外的 ID 不会变成空行。 */
export function orderedItems<T extends { id: null | string }>(
  rows: T[],
  ids: string[],
) {
  const positions = new Map(ids.map((id, index) => [id, index]));
  const position = (item: T) => positions.get(item.id ?? '') ?? ids.length;
  return rows.toSorted((a, b) => position(a) - position(b));
}
