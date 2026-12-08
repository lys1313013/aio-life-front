import { useAppConfig } from '@vben/hooks';
import { useAccessStore } from '@vben/stores';

const ATTACHMENT_KEY =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export function isSharedWorkCoverPath(path: string) {
  return (
    typeof path === 'string' &&
    /^\/creative-works\/\d+\/(?:ranking-)?cover$/.test(path)
  );
}

function filePreviewPath(fileId: string) {
  if (isSharedWorkCoverPath(fileId)) return fileId;
  if (typeof fileId === 'string' && ATTACHMENT_KEY.test(fileId))
    return `/file/preview/${fileId}`;
  throw new Error('图片附件标识无效');
}

function imageApiUrl(path: string) {
  const { apiURL } = useAppConfig(import.meta.env, import.meta.env.PROD);
  const base = (apiURL || '/api').replace(/\/+$/, '');
  if (!base || /^\/(?!\/)[\w/-]*$/.test(base)) return base + path;
  const url = new URL(base);
  if (
    !['http:', 'https:'].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  ) {
    throw new Error('图片接口地址无效');
  }
  return base + path;
}

const MAX_IMAGE_CACHE_SIZE = 100;
const imageCache = new Map<string, string>();
const pendingImages = new Map<string, Promise<string>>();
const activeImageRequests = new Map<string, number>();
const cacheVersions = new Map<string, number>();

function getCachedImage(key: string) {
  const cached = imageCache.get(key);
  if (!cached) return undefined;
  imageCache.delete(key);
  imageCache.set(key, cached);
  return cached;
}

function cacheImage(key: string, blobUrl: string) {
  imageCache.set(key, blobUrl);
  while (imageCache.size > MAX_IMAGE_CACHE_SIZE) {
    const oldestKey = imageCache.keys().next().value;
    if (!oldestKey) break;
    const oldestUrl = imageCache.get(oldestKey);
    if (oldestUrl) URL.revokeObjectURL(oldestUrl);
    imageCache.delete(oldestKey);
  }
}

class FilePreviewError extends Error {
  constructor(readonly status: number) {
    super(`Failed to load image: ${status}`);
  }
}

async function fetchInternalImage(path: string, signal?: AbortSignal) {
  const token = useAccessStore().accessToken;
  if (!token) throw new FilePreviewError(401);

  const response = await fetch(imageApiUrl(path), {
    cache: 'no-store',
    credentials: 'omit',
    headers: { Authorization: `Bearer ${token}` },
    redirect: 'error',
    referrerPolicy: 'no-referrer',
    signal,
  });
  if (token !== useAccessStore().accessToken) throw new FilePreviewError(401);
  if (!response.ok) throw new FilePreviewError(response.status);
  const blob = await response.blob();
  if (token !== useAccessStore().accessToken) throw new FilePreviewError(401);
  if (!blob.type.startsWith('image/')) throw new Error('图片响应格式无效');
  return blob;
}

export function fetchStorageImage(key: string, signal?: AbortSignal) {
  const timeout = AbortSignal.timeout(120_000);
  return fetchInternalImage(
    `/system/storage/preview?key=${encodeURIComponent(key)}`,
    signal ? AbortSignal.any([signal, timeout]) : timeout,
  );
}

export function fetchAttachmentImage(fileId: string, signal?: AbortSignal) {
  return fetchInternalImage(filePreviewPath(fileId), signal);
}

export async function fetchAuthImageUrl(
  fileId?: null | string,
  fallbackFileId?: null | string,
): Promise<string> {
  if (!fileId && !fallbackFileId) return '';
  const token = useAccessStore().accessToken;
  try {
    return await loadAuthImageUrl(fileId || fallbackFileId);
  } catch (error) {
    if (
      fileId &&
      fallbackFileId &&
      fileId !== fallbackFileId &&
      token === useAccessStore().accessToken &&
      error instanceof FilePreviewError &&
      error.status === 404
    ) {
      return loadAuthImageUrl(fallbackFileId);
    }
    throw error;
  }
}

async function loadAuthImageUrl(fileId?: null | string): Promise<string> {
  if (!fileId) return '';
  syncImageCache();
  const key = fileId;
  const cached = getCachedImage(key);
  if (cached) return cached;

  const pending = pendingImages.get(key);
  if (pending) return pending;

  const version = cacheVersions.get(key) ?? 0;
  activeImageRequests.set(key, (activeImageRequests.get(key) ?? 0) + 1);
  const request = (async () => {
    const blobUrl = URL.createObjectURL(await fetchAttachmentImage(fileId));
    if ((cacheVersions.get(key) ?? 0) !== version) {
      URL.revokeObjectURL(blobUrl);
      return '';
    }
    cacheImage(key, blobUrl);
    return blobUrl;
  })();

  pendingImages.set(key, request);
  try {
    return await request;
  } finally {
    if (pendingImages.get(key) === request) pendingImages.delete(key);
    const activeCount = activeImageRequests.get(key) ?? 1;
    if (activeCount <= 1) {
      activeImageRequests.delete(key);
      cacheVersions.delete(key);
    } else {
      activeImageRequests.set(key, activeCount - 1);
    }
  }
}

let cacheToken: null | string | undefined;
function syncImageCache() {
  const token = useAccessStore().accessToken;
  if (token === cacheToken) return;
  cacheToken = token;
  clearImageCache();
}

export function clearImageCache(fileId?: null | string) {
  if (fileId) {
    const key = fileId;
    if (activeImageRequests.has(key)) {
      cacheVersions.set(key, (cacheVersions.get(key) ?? 0) + 1);
    }
    pendingImages.delete(key);
    const url = imageCache.get(key);
    if (url) URL.revokeObjectURL(url);
    imageCache.delete(key);
  } else {
    for (const key of activeImageRequests.keys()) {
      cacheVersions.set(key, (cacheVersions.get(key) ?? 0) + 1);
    }
    pendingImages.clear();
    for (const url of imageCache.values()) URL.revokeObjectURL(url);
    imageCache.clear();
  }
}
