import type { TimeTrackerCategoryEntity } from '#/api/core/time-tracker-category';
import type { TimeTrackerCategoryUpdateReq } from '#/api/payload';

/** 省略未编辑的字段，避免把公共分类的展示值保存为个人覆盖。 */
export function categoryChanges(
  current: TimeTrackerCategoryEntity,
  previous: TimeTrackerCategoryEntity,
) {
  const patch: Omit<TimeTrackerCategoryUpdateReq, 'id'> = {};
  for (const key of ['name', 'color', 'icon', 'description'] as const) {
    if ((current[key] || null) !== (previous[key] || null)) {
      patch[key] = current[key] || null;
    }
  }
  for (const key of ['isTrackTime', 'isEnabled', 'sortOrder'] as const) {
    if (current[key] !== undefined && current[key] !== previous[key]) {
      patch[key] = current[key];
    }
  }
  if (
    (current.parentId || null) !== (previous.parentId || null) ||
    current.inheritParent !== previous.inheritParent
  ) {
    patch.parentId = current.parentId || null;
    if (current.inheritParent !== undefined) {
      patch.inheritParent = current.inheritParent;
    }
  }
  return patch;
}
