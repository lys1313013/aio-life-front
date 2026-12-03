import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import { getTabKey } from '@vben/stores';

export function useTop250Route() {
  const route = useRoute();
  const router = useRouter();
  const sourcePath = route.path;
  const tabKey = getTabKey(route);
  const isCurrent = computed(
    () => route.path === sourcePath && getTabKey(route) === tabKey,
  );
  const rankingListId = computed(() => {
    const id = route.query.top250;
    return isCurrent.value && typeof id === 'string' && /^\d+$/.test(id)
      ? id
      : '';
  });
  const rankingWorkId = computed(() =>
    typeof route.query.workId === 'string' ? route.query.workId : '',
  );
  // 首次进入记录列表时才加载，切换到榜单后保留书架和分页状态。
  const showRecords = ref(!rankingListId.value);
  watch([isCurrent, rankingListId], ([current, listId]) => {
    if (current && !listId) showRecords.value = true;
  });

  function closeRanking() {
    const query = { ...route.query };
    delete query.top250;
    delete query.workId;
    if (query.pageKey === sourcePath) delete query.pageKey;
    const source = router.resolve({ path: sourcePath, query });
    if (router.options.history.state.back === source.fullPath) {
      router.back();
    } else {
      void router.replace(source);
    }
  }

  return { closeRanking, rankingListId, rankingWorkId, showRecords };
}
