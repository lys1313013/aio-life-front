import { requestClient } from '#/api/request';
import { fetchStorageImage } from '#/utils/file';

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
  if (!download) return fetchStorageImage(key, signal);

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
