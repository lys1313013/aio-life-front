<script setup lang="ts">
import type { Component } from 'vue';

import { computed, ref, watch } from 'vue';

import { VbenIcon } from '@vben/common-ui';

import { useAuthImageUrl } from '#/composables/useAuthImageUrl';

const props = defineProps<{
  fileId?: string;
  icon: Component | string;
  naturalRatio?: boolean;
  url?: string;
}>();
const sharedCover = () =>
  props.url && /^\/creative-works\/\d+\/cover$/.test(props.url)
    ? props.url
    : undefined;
const { blobUrl, loading } = useAuthImageUrl(
  () => props.fileId,
  () => (props.fileId || sharedCover() ? undefined : props.url),
  sharedCover,
);
const failed = ref(false);
const loaded = ref(false);
const aspectRatio = ref(2 / 3);
const imagePending = computed(
  () => loading.value || (!!blobUrl.value && !failed.value && !loaded.value),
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
    class="flex shrink-0 items-center justify-center overflow-hidden"
    :class="[
      { 'image-loading-shimmer': imagePending },
      naturalRatio
        ? {
            'bg-muted-foreground/10': imagePending,
            'bg-secondary/55 text-muted-foreground/65':
              !loading && (!blobUrl || failed),
          }
        : 'h-12 w-8 rounded-md bg-secondary text-muted-foreground',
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
    <VbenIcon
      v-else-if="!naturalRatio || !loading"
      :icon="icon"
      :class="naturalRatio ? 'size-4' : 'size-5'"
      aria-hidden="true"
    />
  </span>
</template>
