import type { ApiRequests } from '#/api/payload';

/** 表单回显的旧封面不能覆盖另一端刚保存的图片。 */
export function changedCoverId(
  original: null | string | undefined,
  selected: null | string | undefined,
) {
  if (selected === undefined || (selected || null) === (original || null)) {
    return undefined;
  }
  return selected || null;
}

/** 编辑书影时只提交表单中实际变更的字段，日期留空由服务端按状态变化推导。 */
export function mediaUpdate(
  original: Record<string, any> & { id: string },
  values: Record<string, any>,
  movie: boolean,
) {
  const changes: ApiRequests['MovieReq'] & ApiRequests['ReadRecordReq'] = {
    id: original.id,
  };
  for (const key of ['currentProgress', 'totalProgress'] as const) {
    const value = values[key] ?? 0;
    if (values[key] !== undefined && value !== original[key]) changes[key] = value;
  }
  for (const key of ['title', 'type', 'status'] as const) {
    if (values[key] !== undefined && values[key] !== original[key]) {
      Object.assign(changes, { [key]: values[key] });
    }
  }
  const fileId = changedCoverId(original.fileId, values.fileId);
  if (fileId !== undefined) changes.fileId = fileId;
  for (const key of ['url', 'remark', movie ? 'director' : 'author'] as const) {
    if (values[key] !== undefined && (values[key] || null) !== (original[key] || null)) {
      changes[key] = values[key] || null;
    }
  }
  if (
    values.status === 'completed' &&
    values.finishDate !== undefined &&
    (values.finishDate || null) !== (original.finishDate || null)
  ) {
    changes.finishDate = values.finishDate || null;
  }
  if (movie && values.rating !== undefined && (values.rating || null) !== (original.rating || null)) {
    changes.rating = values.rating || null;
  }
  return changes;
}
