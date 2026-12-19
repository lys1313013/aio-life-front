import { ref, watch } from 'vue';

import { retryWorkCover } from '#/api/rankings';
import { fetchAuthImageUrl } from '#/utils/file';

interface CoverSource {
  coverImgUrl?: null | string;
  fileId?: null | string;
  retryCoverWorkId?: null | string;
}

/** 自定义附件可解除关联，作品封面只用于预览。 */
export function useMediaCover() {
  const fileId = ref<null | string>(null);
  const coverUrl = ref<null | string>(null);
  const previewImg = ref('');
  const retryCoverWorkId = ref<null | string>(null);
  const retrying = ref(false);
  let removed = false;

  watch([fileId, coverUrl], async ([file, url], _, onCleanup) => {
    let active = true;
    onCleanup(() => {
      active = false;
    });
    previewImg.value = '';
    if (!file && !url) return;
    const preview = await fetchAuthImageUrl(file, url).catch(() => '');
    if (active) previewImg.value = preview;
  });

  function resetCover(record?: CoverSource) {
    removed = false;
    fileId.value = record?.fileId || null;
    coverUrl.value = record?.coverImgUrl || null;
    retryCoverWorkId.value = record?.retryCoverWorkId || null;
  }

  function applyParsedCover(result: CoverSource) {
    if (!fileId.value && !removed) fileId.value = result.fileId || null;
    coverUrl.value = result.coverImgUrl || null;
    retryCoverWorkId.value = result.retryCoverWorkId || null;
  }

  function removeCover() {
    removed = true;
    fileId.value = null;
  }

  async function retryCover() {
    const id = retryCoverWorkId.value;
    if (!id || retrying.value) return;
    retrying.value = true;
    try {
      const path = await retryWorkCover(id);
      await fetchAuthImageUrl(path);
      if (retryCoverWorkId.value === id) {
        coverUrl.value = path;
        retryCoverWorkId.value = null;
      }
    } finally {
      retrying.value = false;
    }
  }

  return {
    applyParsedCover,
    fileId,
    previewImg,
    removeCover,
    resetCover,
    retryCover,
    retryCoverWorkId,
    retrying,
  };
}
