import type { ExpenseTag, UserTag } from '#/api/core/expense-tag';

import { computed, onScopeDispose, ref, watch } from 'vue';
import { useAccessStore } from '@vben/stores';
import { listExpenseTags } from '#/api/core/expense-tag';

import { onTagChange } from './expense-tag-events';

export function useExpenseTags(
  onChange?: (tag: UserTag, removed: boolean) => void,
) {
  const access = useAccessStore();
  const catalog = ref<UserTag[]>([]);
  const loading = ref(false),
    failed = ref(false),
    ready = ref(false);
  const pending = ref(new Set<string>());
  const options = computed(() =>
    catalog.value.map((tag) => ({
      label: tag.name + (tag.isEnabled ? '' : '（已停用）'),
      value: tag.id,
    })),
  );
  // 请求期间的本地修改按 ID 覆盖旧快照，不能因为新建了一个标签而丢掉整个目录。
  let request: Promise<void> | undefined;
  let changes: Map<string, UserTag | null> | undefined;
  function merge(items: UserTag[], id: string, tag: UserTag | null) {
    const index = items.findIndex((item) => item.id === id);
    if (!tag) {
      if (index >= 0) items.splice(index, 1);
    } else if (index >= 0) items[index] = tag;
    else items.push(tag);
  }
  onTagChange((tag, removed) => {
    const value = removed ? null : tag;
    changes?.set(tag.id, value);
    merge(catalog.value, tag.id, value);
    onChange?.(tag, removed);
  });
  function clear() {
    request = undefined;
    changes = undefined;
    catalog.value = [];
    ready.value = loading.value = failed.value = false;
    pending.value.clear();
  }
  watch(() => access.accessToken, clear, { flush: 'sync' });
  onScopeDispose(clear);
  function load() {
    if (request) return request;
    if (pending.value.size > 0) return Promise.resolve();
    loading.value = true;
    failed.value = false;
    const updates = new Map<string, UserTag | null>();
    changes = updates;
    request = listExpenseTags()
      .then((data) => {
        if (changes !== updates) return;
        for (const [id, tag] of updates) merge(data, id, tag);
        catalog.value = data;
        ready.value = true;
      })
      .catch(() => {
        if (changes === updates) failed.value = true;
      })
      .finally(() => {
        if (changes !== updates) return;
        loading.value = false;
        changes = undefined;
        request = undefined;
      });
    return request;
  }
  function labels(selected: ExpenseTag[]) {
    return selected
      .filter((tag) => !catalog.value.some((row) => row.id === tag.id))
      .map((tag) => ({ label: tag.name, value: tag.id }));
  }
  return { catalog, loading, ready, failed, load, options, labels, pending };
}
