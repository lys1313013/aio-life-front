import type { WardrobeItemReq } from '#/api/wardrobe';

import { expect, it } from 'vitest';

import { trackItemChanges } from './item-edit';

function draft(): WardrobeItemReq {
  return {
    categoryId: '9223372036854775807',
    fileId: 'b3863ef5-d24e-4120-964e-9cc49f01c879',
    id: '9223372036854775806',
    isPinned: 1,
    name: '外套',
    purchasePrice: 99,
    rating: 5,
    season: ['秋'],
    status: '1',
  };
}

it('未编辑字段不回传，季节按内容比较，重试沿用最初的值', () => {
  const changes = trackItemChanges(draft());
  expect(changes({ ...draft(), brand: '' })).toEqual({});
  const updated = { ...draft(), isPinned: 0, purchasePrice: 0, rating: 0 };
  const patch = { isPinned: 0, purchasePrice: 0, rating: 0 };
  expect(changes(updated)).toEqual(patch);
  expect(changes(updated)).toEqual(patch);
});

it('打开后立即清空分类、图片、季节和金额', () => {
  const item = draft();
  const changes = trackItemChanges(item);
  delete item.categoryId;
  delete item.fileId;
  delete item.purchasePrice;
  item.season?.pop();
  expect(changes(item)).toEqual({
    categoryId: null,
    fileId: null,
    purchasePrice: null,
    season: [],
  });
});
