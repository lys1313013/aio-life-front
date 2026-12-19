import type { ApiRequests } from '#/api/payload';

type DictionaryForm = ApiRequests['SysDictDataUpdateReq'] &
  ApiRequests['SysDictTypeUpdateReq'] &
  ApiRequests['UserDictDataAdminUpdateReq'];

/** 回显值可能来自公共预设，不要把未编辑的值固化成个人覆盖。 */
export function dictionaryPatch(
  original: Record<string, unknown>,
  form: Record<string, unknown>,
  fields: (keyof DictionaryForm)[],
): DictionaryForm {
  const changes: Record<string, unknown> = {};
  for (const key of fields) {
    if (!(key in form)) continue;
    let next = form[key];
    if (['color', 'icon', 'remark'].includes(key)) {
      next = next || null;
      if (!original[key] && !next) continue;
    }
    if (next !== undefined && next !== original[key]) changes[key] = next;
  }
  return changes;
}
