import { provide, shallowRef, watch } from 'vue';

import { menuSearchKey } from '@vben/layouts';
import { useAccessStore } from '@vben/stores';

import { getMenuSearchKeywordsApi } from '#/api/core/menu';

export function useMenuSearch() {
  const access = useAccessStore();
  const keywords = shallowRef<Map<string, string[]> | null>(null);
  let version = '';
  let generation = 0;
  watch(
    () => access.accessToken,
    () => {
      generation++;
      version = '';
      keywords.value = null;
    },
    { flush: 'sync' },
  );

  async function refresh() {
    const current = ++generation;
    try {
      const data = await getMenuSearchKeywordsApi(version);
      if (current !== generation || !data.version || !Array.isArray(data.items))
        return;
      const next = new Map<string, string[]>();
      for (const row of data.items) {
        if (
          typeof row.menuId !== 'string' ||
          !Array.isArray(row.searchKeywords)
        )
          return;
        next.set(row.menuId, row.searchKeywords);
      }
      keywords.value = next;
      version = data.version;
    } catch {
      // 请求层已提示。保留已加载的菜单，下次打开时重试。
    }
  }

  provide(menuSearchKey, { keywords, refresh });
}
