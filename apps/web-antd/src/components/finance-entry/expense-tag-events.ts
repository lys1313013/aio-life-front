import type { ExpenseTag, UserTag } from '#/api/core/expense-tag';

import { onScopeDispose } from 'vue';

/** 标签管理独立生效，关闭记账表单时无需重新加载整页。 */
type Listener = (tag: UserTag, removed: boolean) => void;
const listeners = new Set<Listener>();

export function notifyTag(tag: UserTag, removed = false) {
  listeners.forEach((fn) => fn(tag, removed));
}
export function onTagChange(fn: Listener) {
  listeners.add(fn);
  onScopeDispose(() => listeners.delete(fn));
}
export function updateRowLabels(
  rows: { tags?: ExpenseTag[] }[],
  tag: ExpenseTag,
  removed: boolean,
) {
  for (const row of rows) {
    if (!row.tags?.some((item) => item.id === tag.id)) continue;
    row.tags = removed
      ? row.tags.filter((item) => item.id !== tag.id)
      : row.tags.map((item) => (item.id === tag.id ? tag : item));
  }
}
