import { describe, expect, it } from 'vitest';

import { pickPayload } from '#/api/payload';

import { changedCoverId, mediaUpdate } from './media-update';

describe.each(['MovieReq', 'ReadRecordReq'] as const)('%s 自定义封面', (model) => {
  const oldId = '6256d79c-07ba-499c-82f6-000000000001';
  const newId = '6256d79c-07ba-499c-82f6-000000000002';
  const update = (selected?: null | string) =>
    pickPayload(model, { fileId: changedCoverId(oldId, selected) });

  it('未改封面时省略，避免覆盖其他端的换图', () => {
    expect(update(oldId)).not.toHaveProperty('fileId');
    expect(update()).not.toHaveProperty('fileId');
    expect(changedCoverId(null, '')).toBeUndefined();
  });

  it('保留换图和显式移除', () => {
    expect(update(newId)).toEqual({ fileId: newId });
    expect(update(null)).toEqual({ fileId: null });
    expect(update('')).toEqual({ fileId: null });
  });
});

it('修改书影状态不带旧日期，清除评分、日期和进度均有效', () => {
  const original = {
    id: '9007199254740993',
    currentProgress: 5,
    finishDate: '2026-12-01',
    rating: 4,
    status: 'completed',
  };
  expect(mediaUpdate(original, { status: 'completed' }, true)).toEqual({
    id: original.id,
  });
  expect(mediaUpdate(original, { ...original, status: 'on_hold' }, true)).toEqual({
    id: original.id,
    status: 'on_hold',
  });
  expect(mediaUpdate(original, { ...original, currentProgress: 0, rating: 0, finishDate: null }, true)).toEqual({
    id: original.id,
    currentProgress: 0,
    finishDate: null,
    rating: null,
  });
});
