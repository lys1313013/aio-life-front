import { CanceledError, getAdapter } from '@vben/request';
import { useAccessStore } from '@vben/stores';

import { requestClient } from '#/api/request';
import { imageApiUrl } from '#/utils/file';

export interface StorageObject {
  directory: boolean;
  key: string;
  lastModified: null | string;
  previewable: boolean;
  size: number | string;
}

export interface StoragePage {
  bucket: string;
  items: StorageObject[];
  nextCursor: null | string;
  prefix: string;
}

export async function queryStorageObjects(params: {
  cursor?: string;
  pageSize?: number;
  prefix?: string;
}) {
  return requestClient.get<StoragePage>('/system/storage/objects', { params });
}

export async function deleteStorageObject(key: string) {
  return requestClient.delete<void>('/system/storage/object', {
    params: { key },
  });
}

export async function readStorageObject(
  key: string,
  download = false,
  signal?: AbortSignal,
) {
  if (!download) {
    const url = new URL(
      imageApiUrl('/system/storage/preview'),
      window.location.href,
    );
    url.searchParams.set('key', key);
    const blob = await requestClient.get<Blob>(url.href, {
      adapter: async (config) => {
        const access = useAccessStore();
        const token = access.accessToken;
        if (
          !token ||
          config.headers.get('Authorization') !== `Bearer ${token}`
        ) {
          throw new CanceledError('登录状态已变化，请重试');
        }
        try {
          return await getAdapter('fetch')(config);
        } finally {
          // 旧会话的响应也不能进入当前会话的 401 拦截器。
          if (token !== access.accessToken) {
            throw new CanceledError('登录状态已变化，请重试');
          }
        }
      },
      fetchOptions: {
        cache: 'no-store',
        redirect: 'error',
        referrerPolicy: 'no-referrer',
      },
      responseReturn: 'body',
      responseType: 'blob',
      signal,
      timeout: 120_000,
      withCredentials: false,
      withXSRFToken: false,
    });
    if (!blob.type.startsWith('image/')) throw new Error('图片响应格式无效');
    return blob;
  }

  const blob = await requestClient.get<Blob>('/system/storage/download', {
    params: { key },
    responseReturn: 'body',
    responseType: 'blob',
    signal,
    timeout: 120_000,
  });
  if (blob.type !== 'application/octet-stream') {
    throw new Error('文件读取失败');
  }
  return blob;
}
