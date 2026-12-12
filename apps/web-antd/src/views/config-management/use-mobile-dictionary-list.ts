import type { PageResult } from '#/api/pagination';

import { onMounted, onScopeDispose, ref, shallowRef } from 'vue';

interface DictionaryPage {
  condition: Record<string, unknown>;
  page: number;
  pageSize: number;
}

export function useMobileDictionaryList<Row extends { id: string }>(
  fetchPage: (request: DictionaryPage) => Promise<null | PageResult<Row>>,
  isMobile: () => boolean,
) {
  const items = shallowRef<Row[]>([]);
  const loaded = ref(false);
  const loading = ref(false);
  const failedPage = shallowRef<DictionaryPage>();
  const nextPage = shallowRef<DictionaryPage>();
  let revision = 0;

  async function load(request: DictionaryPage) {
    const current = ++revision;
    loading.value = true;
    try {
      const result = await fetchPage(request);
      if (current !== revision || !isMobile()) return;
      const rows = result?.items ?? [];
      items.value = [
        ...new Map(
          [...(request.page === 1 ? [] : items.value), ...rows].map((row) => [
            row.id,
            row,
          ]),
        ).values(),
      ];
      const total = result?.total ?? null;
      nextPage.value =
        rows.length === request.pageSize &&
        (total === null || request.page * request.pageSize < total)
          ? { ...request, page: request.page + 1 }
          : undefined;
      loaded.value = true;
      failedPage.value = undefined;
    } catch {
      if (current === revision && isMobile()) failedPage.value = request;
    } finally {
      if (current === revision) loading.value = false;
    }
  }

  async function reload(
    condition: DictionaryPage['condition'],
    pageSize: number,
  ) {
    await load({ condition, page: 1, pageSize });
    // The mobile grid keeps its search form, while the cards own list state.
    return { items: items.value, total: items.value.length };
  }

  function loadMore() {
    const request = failedPage.value ?? nextPage.value;
    if (request && !loading.value) void load(request);
  }

  function handleScroll() {
    if (!isMobile() || failedPage.value || !nextPage.value) return;
    const root = document.documentElement;
    if (root.scrollTop + root.clientHeight >= root.scrollHeight - 50)
      loadMore();
  }

  onMounted(() =>
    window.addEventListener('scroll', handleScroll, { passive: true }),
  );
  onScopeDispose(() => {
    revision++;
    window.removeEventListener('scroll', handleScroll);
  });

  return { failedPage, items, loaded, loading, loadMore, nextPage, reload };
}
