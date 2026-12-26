import {
  onActivated,
  onDeactivated,
  ref,
  shallowReactive,
  shallowRef,
  watch,
} from 'vue';

import { useAccessStore } from '@vben/stores';

import { fetchAttachmentImage } from '#/utils/file';

const MAX_DOWNLOADS = 4;
const MAX_IDLE = 30;

interface Cover {
  controller?: AbortController;
  failed: boolean;
  id: string;
  url: string;
  users: number;
}

// 设备页独立持有 Blob URL。只有离开视口、没有使用者的封面参与淘汰。
export function createDeviceCovers() {
  const covers = new Map<string, Cover>();
  const idle = new Set<Cover>();
  const queue = new Set<Cover>();
  let running = 0;

  function remove(cover: Cover) {
    covers.delete(cover.id);
    idle.delete(cover);
    queue.delete(cover);
    cover.controller?.abort();
    if (cover.url) URL.revokeObjectURL(cover.url);
    cover.url = '';
  }

  async function download(cover: Cover) {
    running++;
    const controller = new AbortController();
    cover.controller = controller;
    try {
      const blob = await fetchAttachmentImage(cover.id, controller.signal);
      if (!controller.signal.aborted) cover.url = URL.createObjectURL(blob);
    } catch {
      if (!controller.signal.aborted) cover.failed = true;
    } finally {
      cover.controller = undefined;
      running--;
      drain();
    }
  }

  function drain() {
    for (const cover of queue) {
      if (running >= MAX_DOWNLOADS) break;
      queue.delete(cover);
      void download(cover);
    }
  }

  function acquire(id: string) {
    let cover = covers.get(id);
    if (!cover) {
      cover = shallowReactive<Cover>({ id, users: 0, url: '', failed: false });
      covers.set(id, cover);
      queue.add(cover);
    }
    idle.delete(cover);
    cover.users++;
    drain();
    return {
      cover,
      release() {
        if (--cover.users > 0 || covers.get(id) !== cover) return;
        if (!cover.url || cover.failed) {
          remove(cover);
          return;
        }
        idle.add(cover);
        const oldest = idle.values().next().value;
        if (idle.size > MAX_IDLE && oldest) remove(oldest);
      },
      retry() {
        if (!cover.failed || covers.get(id) !== cover) return;
        if (cover.url) URL.revokeObjectURL(cover.url);
        cover.url = '';
        cover.failed = false;
        queue.add(cover);
        drain();
      },
    };
  }

  return {
    acquire,
    clear() {
      for (const cover of covers.values()) remove(cover);
    },
  };
}

export function useDeviceCovers() {
  const access = useAccessStore();
  const active = ref(true);
  const covers = shallowRef<ReturnType<typeof createDeviceCovers>>();
  onDeactivated(() => {
    active.value = false;
  });
  onActivated(() => {
    active.value = true;
  });
  watch(
    () => active.value && access.accessToken,
    (token, _, cleanup) => {
      const pool = token ? createDeviceCovers() : undefined;
      covers.value = pool;
      if (pool) cleanup(pool.clear);
    },
    { immediate: true, flush: 'sync' },
  );
  return covers;
}
