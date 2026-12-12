import type { HomeCardPreference } from '#/api/core/home-cards';

import { computed, ref, watch } from 'vue';

import { useUserStore } from '@vben/stores';

import { defineStore } from 'pinia';

import {
  getHomeCards,
  orderHomeCards,
  resetHomeCards,
  toggleHomeCard,
} from '#/api/core/home-cards';

export const useHomeCardsStore = defineStore('home-cards', () => {
  const user = useUserStore();
  const items = ref<HomeCardPreference[]>([]);
  const ready = ref(false);
  const loading = ref(false);
  const error = ref('');
  const working = ref(new Set<string>());
  const resetting = computed(() => working.value.has('reset'));
  let accountVersion = 0;
  let readVersion = 0;
  let pending: null | Promise<void> = null;
  const identity = computed(() =>
    String(user.userInfo?.userId || user.userInfo?.id || ''),
  );

  function invalidateRead() {
    readVersion++;
    loading.value = false;
    pending = null;
  }

  function $reset() {
    accountVersion++;
    invalidateRead();
    items.value = [];
    ready.value = false;
    error.value = '';
    working.value.clear();
  }
  watch(identity, $reset, { flush: 'sync' });

  async function load() {
    if (pending) return pending;
    if (working.value.size > 0) return;
    const version = ++readVersion;
    loading.value = true;
    error.value = '';
    const task = (async () => {
      try {
        const data = await getHomeCards();
        if (version !== readVersion) return;
        items.value = data;
        ready.value = true;
      } catch (error_) {
        if (version === readVersion)
          error.value = (error_ as Error).message || '加载失败';
      } finally {
        if (version === readVersion) invalidateRead();
      }
    })();
    pending = task;
    return task;
  }

  async function write(
    key: string,
    operation: (current: () => boolean) => Promise<void>,
  ) {
    if (!ready.value || resetting.value || working.value.has(key)) return false;
    const version = accountVersion;
    const current = () => version === accountVersion;
    invalidateRead();
    working.value.add(key);
    try {
      await operation(current);
      return current();
    } finally {
      if (current()) working.value.delete(key);
    }
  }

  function setEnabled(key: string, isEnabled: number) {
    items.value = items.value.map((item) =>
      item.cardKey === key ? { ...item, isEnabled } : item,
    );
  }

  async function toggle(key: string, value: boolean) {
    const before = items.value.find((item) => item.cardKey === key)?.isEnabled;
    const next = value ? 1 : 0;
    if (before === undefined || before === next) return false;
    return write(key, async (current) => {
      setEnabled(key, next);
      try {
        await toggleHomeCard(key, value);
      } catch (error_) {
        if (current()) setEnabled(key, before);
        throw error_;
      }
    });
  }

  async function reorder(group: HomeCardPreference['group'], keys: string[]) {
    return write(group, async (current) => {
      const data = await orderHomeCards(group, keys);
      if (!current()) return;
      // 写接口返回全量快照。只接收本次保存的顺序，保留并发开关的状态。
      const saved = new Map(
        data
          .filter((item) => item.group === group)
          .map((item) => [item.cardKey, item.sortOrder]),
      );
      items.value = items.value
        .map((item) => {
          const sortOrder = saved.get(item.cardKey);
          return sortOrder === undefined ? item : { ...item, sortOrder };
        })
        .sort(
          (a, b) => a.group.localeCompare(b.group) || a.sortOrder - b.sortOrder,
        );
    });
  }

  async function reset() {
    if (working.value.size > 0) return false;
    return write('reset', async (current) => {
      const data = await resetHomeCards();
      if (current()) items.value = data;
    });
  }

  const sections = computed(() =>
    items.value.filter(
      (item) => item.group === 'section' && item.isEnabled === 1,
    ),
  );
  function enabled(key: string) {
    return (
      ready.value &&
      items.value.some((item) => item.cardKey === key && item.isEnabled === 1)
    );
  }
  function order(key: string) {
    return (
      items.value.find((item) => item.cardKey === key)?.sortOrder ??
      Number.MAX_SAFE_INTEGER
    );
  }
  return {
    $reset,
    items,
    ready,
    loading,
    error,
    working,
    resetting,
    sections,
    enabled,
    order,
    load,
    toggle,
    reorder,
    reset,
  };
});
