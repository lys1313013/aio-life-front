import type { Filters, Look, OutfitApi } from './model';

import type { WardrobeOutfitVO } from '#/api/payload';

import { computed, reactive, ref } from 'vue';

import { readLook, toggle } from './model';

export function useCollection(api: OutfitApi, pageSize = 20) {
  const rows = ref<Look[]>([]);
  const scenes = ref<string[]>([]);
  const filters = ref<Filters>({});
  const failure = ref('');
  const page = ref(0);
  const pending = ref(false);
  const retryPage = ref(0);
  const total = ref(0);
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
    rows.value = [];
    scenes.value = [];
    filters.value = {};
    removing.value = [];
    page.value = 0;
    total.value = 0;
    failure.value = '';
    pending.value = false;
  }
  async function load(requested = 1, restore = 1): Promise<void> {
    clearTimeout(searchTimer);
    const run = ++sequence;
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
            if (valid.length === 0) continue;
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
        rows.value = combined;
        page.value = target;
        total.value = result.total;
        return;
      }
    } catch (error) {
      if (run !== sequence) return;
      failure.value = error instanceof Error ? error.message : '搭配加载失败';
      retryPage.value = requested;
    } finally {
      if (run === sequence) pending.value = false;
    }
  }
  function filter(patch: Filters, debounce = false) {
    filters.value = { ...filters.value, ...patch };
    sequence++;
    clearTimeout(searchTimer);
    if (debounce) {
      pending.value = true;
      searchTimer = setTimeout(() => void load(), 250);
    } else void load();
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
    if (!pending.value)
      void load(retryPage.value, retryPage.value === 1 ? page.value : 1);
  }
  function refresh() {
    return load(1, page.value);
  }

  function saved(value: WardrobeOutfitVO) {
    const row = readLook(value);
    const old = rows.value.find((p) => p.id === row.id);
    const f = filters.value;
    if (old) rows.value = rows.value.map((p) => (p.id === row.id ? row : p));
    // 过滤字段或旧场景的最后一条引用变动，需要服务端基于完整匹配集重新判定。
    if (
      pending.value ||
      failure.value ||
      !page.value ||
      f.keyword ||
      f.season?.length ||
      f.scene?.length ||
      f.sort ||
      f.itemId ||
      (hasMore.value && old?.scene.some((s) => !row.scene.includes(s)))
    ) {
      void refresh();
      return;
    }
    rows.value = [row, ...rows.value.filter((p) => p.id !== row.id)].slice(
      0,
      page.value * pageSize,
    );
    if (!old) total.value++;
    const labels = hasMore.value
      ? [...row.scene, ...scenes.value]
      : rows.value.flatMap((p) => p.scene);
    scenes.value = [...new Set(labels)];
  }
  async function remove(row: Look) {
    if (removing.value.includes(row.id)) return;
    const run = owner;
    removing.value.push(row.id);
    try {
      await api.remove(row.id, row.version);
      if (run !== owner) return;
      const visible = rows.value.some((p) => p.id === row.id);
      rows.value = rows.value.filter((p) => p.id !== row.id);
      if (visible) total.value--;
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
    total,
    pending,
    failure,
    removing,
    hasMore,
    load,
    filter,
    toggleScene,
    more,
    retry,
    refresh,
    saved,
    remove,
    clear,
  });
}
export type Collection = ReturnType<typeof useCollection>;
