import type { FeedbackDetailVO } from '#/api/core/feedback';

import { reactive, ref, watch } from 'vue';

interface Draft {
  content: string;
  fileIds: string[];
  sending: boolean;
}

export function useFeedbackDetail(
  fetchDetail: (id: string) => Promise<FeedbackDetailVO>,
  post: (
    id: string,
    data: { content: string; fileIds?: string[] },
  ) => Promise<unknown>,
  onLoaded: (item: FeedbackDetailVO) => Promise<void>,
) {
  const drawerVisible = ref(false);
  const detailLoading = ref(false);
  const detail = ref<FeedbackDetailVO | null>(null);
  const drafts = new Map<string, Draft>();
  const draft = ref<Draft>();
  let request = 0;

  function reset() {
    request++;
    detail.value = null;
    draft.value = undefined;
    detailLoading.value = false;
  }

  watch(
    drawerVisible,
    (open) => {
      if (!open) reset();
    },
    { flush: 'sync' },
  );

  async function loadDetail(id: string) {
    reset();
    const current = request;
    drawerVisible.value = true;
    detailLoading.value = true;
    try {
      const item = await fetchDetail(id);
      if (current !== request) return;
      if (item?.id !== id) {
        drawerVisible.value = false;
        return;
      }
      detail.value = item;
      draft.value =
        drafts.get(id) ??
        reactive<Draft>({ content: '', fileIds: [], sending: false });
      drafts.set(id, draft.value);
      await onLoaded(item);
    } catch (error) {
      if (current === request && !detail.value) drawerVisible.value = false;
      console.error('加载反馈详情失败', error);
    } finally {
      if (current === request) detailLoading.value = false;
    }
  }

  async function send() {
    const id = detail.value?.id;
    const target = draft.value;
    if (!id || !target?.content.trim() || target.sending || detailLoading.value)
      return false;
    target.sending = true;
    try {
      await post(id, {
        content: target.content,
        fileIds: target.fileIds.length ? [...target.fileIds] : undefined,
      });
      drafts.delete(id);
      target.content = '';
      target.fileIds = [];
      if (draft.value === target) await loadDetail(id);
      return true;
    } finally {
      target.sending = false;
    }
  }

  return { detail, detailLoading, draft, drawerVisible, loadDetail, send };
}
