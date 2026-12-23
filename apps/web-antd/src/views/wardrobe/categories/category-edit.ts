import type { WardrobeCategorySaveReq } from '#/api/payload';
import type { CategoryVO } from '#/api/wardrobe';

export interface CategoryDraft {
  icon: string;
  name: string;
  parentId: string;
  sortOrder: null | number;
}

export function categoryChanges(
  draft: CategoryDraft,
  original?: CategoryVO,
): WardrobeCategorySaveReq {
  if (original?.preset) throw new Error('系统预设分类不可修改');
  const name = draft.name.trim();
  if (!name) throw new Error('请输入分类名称');
  const { sortOrder } = draft;
  if (sortOrder === null || !Number.isInteger(sortOrder)) {
    throw new Error('排序必须为整数');
  }
  const parentId = draft.parentId || null;
  if (parentId === original?.id) throw new Error('不能选择自身为父分类');
  if (parentId && original && original.children.length > 0)
    throw new Error('请先移动或删除子分类');
  const icon = draft.icon || null;
  // 名称是更新接口的必填项，其他字段只发送本次变化。
  const changes: WardrobeCategorySaveReq = { name };
  if (icon !== original?.icon) changes.icon = icon;
  if (parentId !== original?.parentId) changes.parentId = parentId;
  if (sortOrder !== original?.sortOrder) changes.sortOrder = sortOrder;
  return changes;
}

// 编辑和删除接口无返回值。移动时只变更原分组和目标分组。
export function applyCategoryChange(
  roots: CategoryVO[],
  row: CategoryVO,
  changes?: WardrobeCategorySaveReq,
) {
  const from = row.parentId
    ? roots.find((root) => root.id === row.parentId)?.children
    : roots;
  if (!from) return false;
  const index = from.findIndex((item) => item.id === row.id);
  if (index < 0) return false;
  if (!changes) {
    from.splice(index, 1);
    return true;
  }
  const updated = { ...row, ...changes };
  const to = updated.parentId
    ? roots.find((root) => root.id === updated.parentId)?.children
    : roots;
  if (!to) return false;
  if (from === to) {
    from[index] = updated;
  } else {
    from.splice(index, 1);
    to.push(updated);
  }
  to.sort((a, b) => a.sortOrder - b.sortOrder);
  return true;
}
