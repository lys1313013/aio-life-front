import type { TimeSlot, TimeSlotCategory } from './types';

import { categoryPath } from './category-tree';
import { getSlotDuration } from './utils';

export function groupSlotsByDate(slots: TimeSlot[]) {
  const days = new Map<string, TimeSlot[]>();
  for (const slot of slots) {
    const group = days.get(slot.date);
    if (group) group.push(slot);
    else days.set(slot.date, [slot]);
  }
  return days;
}

export function summarizeSlots(
  slots: TimeSlot[],
  selected: string[],
  categories: TimeSlotCategory[],
) {
  const categoryIds = new Set(selected);
  const parents = new Map(
    categories.map((category) => [category.id, category.parentId]),
  );
  const days = new Set<string>();
  const durations = new Map<string, number>();
  const totals = new Map<string, number>();
  let totalDuration = 0;
  for (const slot of slots) {
    days.add(slot.date);
    const id = slot.categoryId;
    const parent = parents.get(id);
    const minutes = getSlotDuration(slot);
    // 跟踪卡同时计入子分类及其上级，筛选后的总时长每条只计算一次。
    totals.set(id, (totals.get(id) ?? 0) + minutes);
    if (parent && parent !== id)
      totals.set(parent, (totals.get(parent) ?? 0) + minutes);
    if (
      selected.length > 0 &&
      !categoryIds.has(id) &&
      !(parent && categoryIds.has(parent))
    )
      continue;
    totalDuration += minutes;
    durations.set(id, (durations.get(id) ?? 0) + minutes);
  }
  // 仅按实际有记录的天数计算日均值，筛选分类不改变分母。
  return {
    totalDuration,
    averageDuration: days.size > 0 ? totalDuration / days.size : 0,
    durations,
    totals,
  };
}

export function compareCategories(
  categories: TimeSlotCategory[],
  current: Map<string, number>,
  previous: Map<string, number>,
) {
  return categories
    .filter((category) => category.isTrackTime && !category.isHidden)
    .map((category) => {
      const currentDuration = current.get(category.id) ?? 0;
      const diff = currentDuration - (previous.get(category.id) ?? 0);
      return {
        id: category.id,
        name: categoryPath(category.id, categories),
        diff,
        absDiff: Math.abs(diff),
        currentDuration,
      };
    });
}
