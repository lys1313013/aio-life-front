import type { ApiRequests } from '#/api/payload';

import { pickPayload } from '#/api/payload';
import { requestClient } from '#/api/request';
import { afterHomeSectionWrite } from '#/utils/home-section-change';

export type OrderResource =
  | '/device'
  | '/household/items'
  | '/membership'
  | '/wardrobe/items'
  | '/wardrobe/outfits';

type ItemMoveReq = ApiRequests['ItemMoveReq'];

export interface OrderResult {
  ids: string[];
  move: ItemMoveReq;
}

type OrderRow = { id: null | string; isPinned?: null | number };

/** 移除来源后再选目标组内的相邻记录。分界处即使下标没变，也可能需要换组。 */
export function planMove<T extends OrderRow>(
  rows: T[],
  source: number,
  destination: number,
  pinned?: number,
) {
  const item = rows[source];
  if (!item?.id || destination < 0 || destination >= rows.length) return;
  if (
    source === destination &&
    (pinned == null || pinned === (item.isPinned ?? 0))
  )
    return;
  const preview = [...rows];
  preview.splice(source, 1);
  const previous = preview[destination - 1];
  const next = preview[destination];
  const inGroup = (row?: T) =>
    !!row?.id && (pinned == null || (row.isPinned ?? 0) === pinned);
  const after = inGroup(previous)
    ? destination > source || !inGroup(next)
    : !inGroup(next) && pinned === 1;
  const target = after ? previous : next;
  const move: ItemMoveReq = { id: item.id, after };
  if (pinned != null) move.isPinned = pinned;
  if (target && inGroup(target)) move.targetId = target.id;
  else if (pinned == null) return;
  preview.splice(
    destination,
    0,
    pinned == null ? item : { ...item, isPinned: pinned },
  );
  return {
    move,
    preview,
    pinChanged: pinned != null && pinned !== (item.isPinned ?? 0),
  };
}

export async function moveItem(
  resource: OrderResource,
  move: ItemMoveReq,
  pinChanged: boolean,
): Promise<OrderResult> {
  const operation = requestClient.put<string[]>(
    `${resource}/order`,
    pickPayload('ItemMoveReq', move),
  );
  if (
    pinChanged &&
    (resource === '/device' || resource === '/wardrobe/items')
  ) {
    const section = resource === '/device' ? 'device' : 'wardrobe';
    return { ids: await afterHomeSectionWrite(section, operation), move };
  }
  return { ids: await operation, move };
}

/** 只排列本地已有的记录，筛选外的 ID 不会变成空行。 */
export function orderedItems<T extends OrderRow>(
  rows: T[],
  { ids, move }: OrderResult,
) {
  const positions = new Map(ids.map((id, index) => [id, index]));
  const position = (item: T) => positions.get(item.id ?? '') ?? ids.length;
  return rows
    .map((row) =>
      row.id === move.id && move.isPinned != null
        ? { ...row, isPinned: move.isPinned }
        : row,
    )
    .sort((a, b) => position(a) - position(b));
}
