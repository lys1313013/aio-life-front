import { ref, watchEffect } from 'vue';

import { useAccessStore } from '@vben/stores';

import { fetchAuthImageUrl } from '#/utils/file';
import { createPublicImage } from '#/utils/public-image';

export function useAuthImageUrl(
  source: () => null | string | undefined,
  publicSource?: () => null | string | undefined,
  fallbackSource?: () => null | string | undefined,
) {
  const access = useAccessStore();
  const blobUrl = ref('');
  const loading = ref(false);
  const error = ref(false);

  watchEffect(async (onCleanup) => {
    let cancelled = false;
    onCleanup(() => {
      cancelled = true;
    });

    const id = source();
    const publicUrl = publicSource?.();
    const fallbackId = fallbackSource?.();
    blobUrl.value = '';
    error.value = false;
    if (publicUrl) {
      const source = createPublicImage(publicUrl);
      if (!source) {
        error.value = true;
        loading.value = false;
        return;
      }
      loading.value = true;
      const { image, url } = source;
      image.onload = () => {
        if (!cancelled) {
          blobUrl.value = url;
          loading.value = false;
        }
      };
      image.onerror = () => {
        if (!cancelled) {
          error.value = true;
          loading.value = false;
        }
      };
      image.src = url;
      onCleanup(() => {
        cancelled = true;
        image.onload = null;
        image.onerror = null;
      });
      return;
    }
    if ((!id && !fallbackId) || !access.accessToken) {
      blobUrl.value = '';
      loading.value = false;
      error.value = false;
      return;
    }

    loading.value = true;
    error.value = false;

    try {
      const url = await fetchAuthImageUrl(id, fallbackId);
      if (!cancelled) {
        blobUrl.value = url;
        loading.value = false;
      }
    } catch {
      if (!cancelled) {
        error.value = true;
        loading.value = false;
      }
    }
  });

  return { blobUrl, loading, error };
}
