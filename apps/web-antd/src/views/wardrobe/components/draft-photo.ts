import { ref } from 'vue';

import { useAccessStore } from '@vben/stores';

import { discardWardrobePhoto, uploadWardrobePhoto } from '#/api/wardrobe';
import { isAttachmentKey } from '#/utils/file';

interface DraftPhoto {
  file: File;
  id?: string;
  owner: string;
  state: 'draft' | 'saved' | 'saving';
  uploading: boolean;
}

export function useDraftPhoto(update: (id: null | string) => void) {
  const access = useAccessStore();
  const draft = ref<DraftPhoto>();

  function discard(photo: DraftPhoto, closing = false) {
    if (
      !photo.id ||
      photo.state !== 'draft' ||
      photo.owner !== access.accessToken
    )
      return;
    void discardWardrobePhoto(
      photo.id,
      closing ? photo.owner : undefined,
    ).catch(() => {
      // 页面内的错误由请求客户端提示，文档关闭后无法再交互。
    });
  }

  function clear(closing = false) {
    const photo = draft.value;
    draft.value = undefined;
    if (photo) discard(photo, closing);
  }

  async function upload() {
    const photo = draft.value;
    if (
      !photo ||
      photo.uploading ||
      photo.id ||
      photo.owner !== access.accessToken
    )
      return;
    photo.uploading = true;
    try {
      const result = await uploadWardrobePhoto(photo.file);
      if (!isAttachmentKey(result?.id)) return;
      photo.id = result.id;
      if (photo === draft.value && photo.owner === access.accessToken)
        update(photo.id);
      else discard(photo);
    } catch {
      // 保留本地照片，可原地重试。
    } finally {
      photo.uploading = false;
    }
  }

  function stage(file: File) {
    const owner = access.accessToken;
    if (!owner) return;
    clear();
    update(null);
    draft.value = { file, owner, state: 'draft', uploading: false };
    void upload();
  }

  // 离页可能早于保存响应，等写入结果明确后再决定是否回收。
  async function commit(write: () => Promise<boolean>) {
    const photo = draft.value;
    if (!photo) return write();
    if (
      !photo.id ||
      photo.state !== 'draft' ||
      photo.owner !== access.accessToken
    )
      return false;
    photo.state = 'saving';
    let saved = false;
    try {
      saved = await write();
      return saved;
    } finally {
      photo.state = saved ? 'saved' : 'draft';
      if (!saved && photo !== draft.value) discard(photo);
    }
  }

  return { clear, commit, draft, stage, upload };
}
