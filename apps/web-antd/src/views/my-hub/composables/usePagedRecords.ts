import type { PageResult } from '#/api/pagination';

import { computed, ref, shallowRef } from 'vue';

export function usePagedRecords<T extends { id: string }>(
  readPage: (params: {
    page: number;
    pageSize: number;
  }) => Promise<PageResult<T>>,
  pageSize = 50,
) {
  const items = shallowRef<T[]>([]);
  const loading = ref(false);
  const loaded = ref(false);
  const hasMore = ref(false);
  const failed = ref(false);
  const initialLoading = computed(() => !loaded.value && !failed.value);
  let page = 0;
  let revision = 0;
  let failedReset = false;

  async function load(reset = true) {
    if (!reset && (loading.value || !hasMore.value)) return;
    const request = ++revision;
    const targetPage = reset ? 1 : page + 1;
    loading.value = true;
    failed.value = false;
    try {
      const result = await readPage({ page: targetPage, pageSize });
      if (revision !== request) return;
      const previous = reset ? [] : items.value;
      const merged = new Map(previous.map((item) => [item.id, item]));
      for (const item of result.items) {
        if (!merged.has(item.id)) merged.set(item.id, item);
      }
      items.value = [...merged.values()];
      page = targetPage;
      loaded.value = true;
      hasMore.value =
        result.items.length === pageSize &&
        (result.total === null || page * pageSize < result.total);
    } catch {
      if (revision !== request) return;
      failedReset = reset;
      failed.value = true;
    } finally {
      if (revision === request) loading.value = false;
    }
  }

  function loadNext() {
    return load(failed.value && failedReset);
  }

  function clear() {
    revision++;
    items.value = [];
    page = 0;
    loaded.value = false;
    loading.value = false;
    hasMore.value = false;
    failed.value = false;
  }

  return {
    clear,
    failed,
    hasMore,
    initialLoading,
    items,
    load,
    loading,
    loadNext,
  };
}
