import type { UpdateUserParams } from '#/api/core/user';

import { getPublicImageUrl } from '#/utils/public-image';

type UploadedAvatar = { fileUrl: string; id: string };
type AvatarItem = { response?: UploadedAvatar; status?: string };

export function avatarFileList(
  data: { avatarFileId?: null | string; avatarUrl?: null | string },
  previewUrl = getPublicImageUrl(data.avatarUrl) || '',
) {
  return data.avatarFileId
    ? [
        {
          name: 'avatar.png',
          status: 'done',
          uid: data.avatarFileId,
          url: previewUrl,
          response: { id: data.avatarFileId, fileUrl: data.avatarUrl || '' },
        },
      ]
    : [];
}

/** 上传项只用于展示，提交只取服务端返回的文件 ID；空列表显式清除。 */
export function avatarProfilePayload(values: {
  avatarFiles?: AvatarItem[];
  introduction?: null | string;
  nickname: string;
}): UpdateUserParams {
  const nickname = values.nickname?.trim();
  if (!nickname) throw new Error('请输入昵称');
  const result: UpdateUserParams = { nickname };
  if (values.introduction !== undefined) {
    result.introduction = values.introduction || null;
  }
  if (values.avatarFiles === undefined) return result;
  if (!Array.isArray(values.avatarFiles) || values.avatarFiles.length > 1)
    throw new Error('头像数据异常，请重新上传');
  const item = values.avatarFiles[0];
  if (!item) return { ...result, avatarFileId: null };
  if (item.status !== 'done') throw new Error('请等待头像上传成功后再保存');
  const id = item.response?.id;
  if (
    typeof id !== 'string' ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(
      id,
    )
  )
    throw new Error('头像上传结果异常，请重新上传');
  return { ...result, avatarFileId: id };
}
