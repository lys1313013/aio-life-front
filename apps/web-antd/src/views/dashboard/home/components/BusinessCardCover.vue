<script setup lang="ts">
import type { Component } from 'vue';

import { computed, ref, watch } from 'vue';

import { VbenIcon } from '@vben/common-ui';

import { useIntersectionObserver } from '@vueuse/core';

import { useAuthImageUrl } from '#/composables/useAuthImageUrl';

const props = defineProps<{
  fallbackFileId?: null | string;
  fallbackTitle?: string;
  fileId?: null | string;
  icon: Component | string;
  naturalRatio?: boolean;
  publicUrl?: string;
}>();
const host = ref<HTMLElement>();
const ready = ref(!props.fallbackTitle);
if (!ready.value) {
  // 横滑列表只预取视口附近的封面，滑出后保留已加载图片。
  const { isSupported, stop } = useIntersectionObserver(
    host,
    ([entry]) => {
      if (!entry?.isIntersecting) return;
      ready.value = true;
      stop();
    },
    { rootMargin: '160px' },
  );
  if (!isSupported.value) ready.value = true;
}
const { blobUrl, loading } = useAuthImageUrl(
  () => (ready.value ? props.fileId : undefined),
  () => props.publicUrl,
  () => (ready.value ? props.fallbackFileId : undefined),
);
const failed = ref(false);
const loaded = ref(false);
const aspectRatio = ref(2 / 3);
const imagePending = computed(
  () =>
    !ready.value ||
    loading.value ||
    (!!blobUrl.value && !failed.value && !loaded.value),
);
watch(blobUrl, () => {
  failed.value = false;
  loaded.value = false;
  aspectRatio.value = 2 / 3;
});
function onLoad(event: Event) {
  loaded.value = true;
  const image = event.target as HTMLImageElement;
  if (image.naturalWidth > 0 && image.naturalHeight > 0) {
    aspectRatio.value = image.naturalWidth / image.naturalHeight;
  }
}
function onError() {
  failed.value = true;
  aspectRatio.value = 2 / 3;
}
</script>

<template>
  <span
    ref="host"
    class="flex shrink-0 items-center justify-center overflow-hidden"
    :class="[
      { 'image-loading-shimmer': imagePending },
      naturalRatio
        ? {
            'bg-muted-foreground/10': imagePending,
            'bg-secondary/55 text-muted-foreground/65':
              !loading && (!blobUrl || failed),
          }
        : [
            'rounded-md bg-secondary text-muted-foreground',
            fallbackTitle ? 'size-full' : 'h-12 w-8',
          ],
    ]"
    :style="naturalRatio ? { aspectRatio } : undefined"
  >
    <img
      v-if="blobUrl && !failed"
      :src="blobUrl"
      alt=""
      class="h-full w-full"
      :class="naturalRatio ? 'object-contain' : 'object-cover'"
      @load="onLoad"
      @error="onError"
    />
    <span
      v-else-if="fallbackTitle && ready && !loading"
      class="flex min-w-0 flex-col items-center gap-2 px-2 text-xs"
    >
      <VbenIcon :icon="icon" class="size-5" aria-hidden="true" />
      <span class="line-clamp-2 break-all">{{ fallbackTitle }}</span>
    </span>
    <VbenIcon
      v-else-if="!fallbackTitle && (!naturalRatio || !loading)"
      :icon="icon"
      :class="naturalRatio ? 'size-4' : 'size-5'"
      aria-hidden="true"
    />
  </span>
</template>
