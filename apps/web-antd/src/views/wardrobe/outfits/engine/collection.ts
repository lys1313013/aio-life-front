import type { Category, Filters, Look, OutfitApi } from './model';

import type { WardrobeOutfitVO } from '#/api/payload';

import { computed, reactive, ref } from 'vue';

import { readLook, toggle } from './model';

interface Result {
  rows: Look[];
  page: number;
  total: number;
}

function sceneKey(scene: string[] = []) {
  return JSON.stringify([...scene].sort());
}

// 与 WardrobeOutfitMapper 的 SCOPE 和 SCENE 一致，各组内任一匹配，组间同时满足。
function matches(row: Look, f: Filters, categories: Category[]) {
  if (f.scene?.length && !f.scene.some((s) => row.scene.includes(s)))
    return false;
  if (f.season?.length && !f.season.some((s) => row.season.includes(s)))
    return false;
  if (f.itemId && !row.pieces.some(({ item }) => item.id === f.itemId))
    return false;
  const keyword = f.keyword?.trim().toLowerCase();
  if (!keyword) return true;
  const contains = (text?: null | string) =>
    text?.toLowerCase().includes(keyword);
  if (contains(row.name) || row.scene.some((label) => contains(label)))
    return true;
  return row.pieces.some(({ item }) => {
    if (
      [item.name, item.brand, item.color, item.categoryName].some((text) =>
        contains(text),
      )
    )
      return true;
    // 搭配详情只有衣物自身的分类名。两端的分类目录都保留了父级的 children。
    return (
      !!item.categoryId &&
      categories.some(
        (parent) =>
          contains(parent.name) &&
          parent.children?.some((child) => child.id === item.categoryId),
      )
    );
  });
}

function removeVisible(result: Result, id: string) {
  const index = result.rows.findIndex((row) => row.id === id);
  if (index === -1) return false;
  result.rows.splice(index, 1);
  result.total--;
  return true;
}

export function useCollection(api: OutfitApi, pageSize = 20) {
  const scenes = ref<string[]>([]);
  const filters = ref<Filters>({});
  const failure = ref('');
  // 仅保留最近一次成功查询下的各单场景和最后一个组合，切换时同步匹配整份分页结果。
  const scope = computed(() => {
    const f = filters.value;
    return JSON.stringify([
      f.itemId,
      f.keyword?.trim().toLowerCase() || '',
      f.sort,
      [...(f.season ?? [])].sort(),
    ]);
  });
  const loadedScope = ref('');
  const results = reactive(new Map<string, Result>());
  const key = computed(() => sceneKey(filters.value.scene));
  const current = computed(() =>
    loadedScope.value === scope.value ? results.get(key.value) : undefined,
  );
  const rows = computed(() => current.value?.rows ?? []);
  const page = computed(() => current.value?.page ?? 0);
  const total = computed(() => current.value?.total ?? 0);
  // 仅有的已加载记录移出筛选后，尚有后页待补时不能显示空态。
  const loaded = computed(
    () => !!current.value && (rows.value.length > 0 || total.value === 0),
  );
  const pending = ref(false);
  const requestPage = ref(1);
  const appending = computed(() => pending.value && requestPage.value > 1);
  const appendFailure = computed(
    () => !!failure.value && requestPage.value > 1,
  );
  let retryRestore = 1;
  let combination = '';
  function sceneRows(scene: string) {
    if (loadedScope.value !== scope.value) return;
    return results.get(sceneKey(scene ? [scene] : []))?.rows;
  }
  function invalidate() {
    for (const id of results.keys()) {
      if (!current.value || id !== key.value) results.delete(id);
    }
  }
  const removing = ref<string[]>([]);
  const hasMore = computed(
    () => page.value > 0 && page.value * pageSize < total.value,
  );
  let owner = 0;
  let sequence = 0;
  let searchTimer: ReturnType<typeof setTimeout> | undefined;
  function clear() {
    owner++;
    sequence++;
    clearTimeout(searchTimer);
    results.clear();
    loadedScope.value = '';
    combination = '';
    scenes.value = [];
    filters.value = {};
    removing.value = [];
    failure.value = '';
    pending.value = false;
  }
  async function load(requested = 1, restore = 1): Promise<void> {
    if (requested > 1 && (!hasMore.value || requested !== page.value + 1))
      return;
    clearTimeout(searchTimer);
    const run = ++sequence;
    requestPage.value = requested;
    pending.value = true;
    failure.value = '';
    let target = requested;
    try {
      let combined = requested === 1 ? ([] as Look[]) : rows.value.slice();
      let labels = scenes.value;
      for (;;) {
        const result = await api.page({
          ...filters.value,
          page: target,
          pageSize,
        });
        if (run !== sequence) return;
        if (
          !Array.isArray(result.items) ||
          !Number.isInteger(result.total) ||
          result.total < 0
        )
          throw new Error('搭配列表异常');
        if (target === 1) {
          if (!Array.isArray(result.scenes)) throw new Error('搭配场景异常');
          labels = result.scenes;
          const selected = filters.value.scene ?? [];
          const valid = selected.filter((s) => labels.includes(s));
          if (valid.length !== selected.length) {
            filters.value = {
              ...filters.value,
              scene: valid.length > 0 ? valid : undefined,
            };
            // 任一匹配时，移除部分失效选项不改变结果；全部失效才需重查。
            if (valid.length === 0) {
              restore = 1;
              continue;
            }
          }
        }
        const seen = new Set(combined.map((row) => row.id));
        combined = [
          ...combined,
          ...result.items
            .map((row) => readLook(row))
            .filter((row) => !seen.has(row.id)),
        ];
        if (
          target < restore &&
          result.items.length > 0 &&
          target * pageSize < result.total
        ) {
          target++;
          continue;
        }
        scenes.value = labels;
        if (loadedScope.value !== scope.value) {
          results.clear();
          loadedScope.value = scope.value;
        }
        if ((filters.value.scene?.length ?? 0) > 1) {
          if (combination && combination !== key.value)
            results.delete(combination);
          combination = key.value;
        }
        results.set(key.value, {
          rows: combined,
          page: target,
          total: result.total,
        });
        return;
      }
    } catch (error) {
      if (run !== sequence) return;
      failure.value =
        (error instanceof Error && error.message) || '搭配加载失败';
      retryRestore = restore;
    } finally {
      if (run === sequence) pending.value = false;
    }
  }
  function filter(patch: Filters, debounce = false) {
    filters.value = { ...filters.value, ...patch };
    if (debounce) {
      sequence++;
      clearTimeout(searchTimer);
      failure.value = '';
      requestPage.value = 1;
      pending.value = true;
      searchTimer = setTimeout(() => void load(1, page.value), 250);
    } else void load(1, page.value);
  }
  function toggleScene(label: string) {
    const selected = filters.value.scene ?? [];
    const scene = label ? toggle(selected, label) : [];
    if (label || selected.length > 0)
      filter({ scene: scene.length > 0 ? scene : undefined });
  }
  function more() {
    if (pending.value || failure.value || !hasMore.value) return;
    void load(page.value + 1);
  }
  function retry() {
    if (!pending.value && failure.value)
      void load(requestPage.value, retryRestore);
  }
  function refresh() {
    invalidate();
    return load(1, page.value);
  }

  function ordered(next: Look[]) {
    if (!current.value || filters.value.sort) return;
    // 移动可能跨过其他场景已加载的页边界，只保留当前筛选的连续结果。
    invalidate();
    current.value.rows = next;
  }

  function saved(
    value: WardrobeOutfitVO,
    options: { categories?: Category[]; stale?: boolean } = {},
  ) {
    const row = readLook(value);
    invalidate();
    const result = current.value;
    if (!result) {
      void refresh();
      return;
    }
    const old = rows.value.find((p) => p.id === row.id);
    const f = filters.value;
    if (old) {
      if (matches(row, f, options.categories ?? [])) {
        result.rows = result.rows.map((p) => (p.id === row.id ? row : p));
      } else {
        // 写入已成功，先从当前快照移除，再从第一页补齐，刷新失败也不能恢复旧行。
        removeVisible(result, row.id);
      }
    }
    // 过滤字段或旧场景的最后一条引用变动，需要服务端基于完整匹配集重新判定。
    if (
      options.stale ||
      pending.value ||
      failure.value ||
      f.keyword ||
      f.season?.length ||
      f.scene?.length ||
      f.sort ||
      f.itemId ||
      (!old && value.hasCustomOrder) ||
      (hasMore.value && old?.scene.some((s) => !row.scene.includes(s)))
    ) {
      void refresh();
      return;
    }
    if (!value.hasCustomOrder) {
      result.rows = [row, ...rows.value.filter((p) => p.id !== row.id)].slice(
        0,
        page.value * pageSize,
      );
    }
    if (!old) result.total++;
    // 场景按最近使用排列，不能从手动调整过的卡片顺序反推。
    const labels = [...new Set([...row.scene, ...scenes.value])];
    const used = hasMore.value
      ? null
      : new Set(rows.value.flatMap((p) => p.scene));
    scenes.value = used ? labels.filter((label) => used.has(label)) : labels;
  }
  async function remove(row: Look) {
    if (removing.value.includes(row.id)) return;
    const run = owner;
    removing.value.push(row.id);
    try {
      await api.remove(row.id, row.version);
      if (run !== owner) return;
      invalidate();
      const result = current.value;
      const visible = result && removeVisible(result, row.id);
      if (
        pending.value ||
        failure.value ||
        !visible ||
        filters.value.scene?.length ||
        total.value > rows.value.length
      ) {
        await refresh();
      } else {
        const used = new Set(rows.value.flatMap((p) => p.scene));
        scenes.value = scenes.value.filter((s) => used.has(s));
      }
    } finally {
      if (run === owner)
        removing.value = removing.value.filter((id) => id !== row.id);
    }
  }
  return reactive({
    rows,
    scenes,
    filters,
    page,
    pageSize,
    total,
    pending,
    failure,
    removing,
    hasMore,
    loaded,
    appending,
    appendFailure,
    sceneRows,
    invalidate,
    load,
    filter,
    toggleScene,
    more,
    retry,
    refresh,
    ordered,
    saved,
    remove,
    clear,
  });
}
export type Collection = ReturnType<typeof useCollection>;
