import type { WardrobeItemReq } from '#/api/wardrobe';

import { changedFields } from '#/api/payload';

function itemValues(form: WardrobeItemReq) {
  return {
    brand: form.brand || null,
    categoryId: form.categoryId || null,
    color: form.color || null,
    fileId: form.fileId || null,
    isPinned: form.isPinned,
    name: form.name,
    purchaseDate: form.purchaseDate || null,
    purchasePrice: form.purchasePrice ?? null,
    rating: form.rating,
    remark: form.remark || null,
    season: [...(form.season ?? [])],
    size: form.size || null,
    status: form.status,
  };
}

/** 打开编辑器时截取独立快照，重试时仍以同一份数据比较。 */
export function trackItemChanges(initial: WardrobeItemReq) {
  const original = itemValues(initial);
  return (form: WardrobeItemReq) => changedFields(original, itemValues(form));
}
