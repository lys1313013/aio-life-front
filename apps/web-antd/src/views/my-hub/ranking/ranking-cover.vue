<script setup lang="ts">
import type { RankingMedia } from '#/api/rankings';

import { computed, ref } from 'vue';

import { useAppConfig } from '@vben/hooks';
import { IconifyIcon } from '@vben/icons';

import { useIntersectionObserver } from '@vueuse/core';

import { useAuthImageUrl } from '#/composables/useAuthImageUrl';
import { isSharedWorkCoverPath } from '#/utils/file';

const props = defineProps<{
  media: RankingMedia;
  path: null | string;
}>();

const host = ref<HTMLElement>();
const visible = ref(false);
const { apiURL } = useAppConfig(import.meta.env, import.meta.env.PROD);
const apiBase = (apiURL || '/api').replace(/\/+$/, '');
const { isSupported, stop } = useIntersectionObserver(host, ([entry]) => {
  if (!entry?.isIntersecting) return;
  visible.value = true;
  stop();
});
const cover = computed(() => {
  const path = props.path;
  if (!path || (!visible.value && isSupported.value)) return {};
  if (isSharedWorkCoverPath(path)) return { fileId: path };
  return { publicUrl: path.startsWith('/f/') ? apiBase + path : path };
});
const { blobUrl, loading } = useAuthImageUrl(
  () => cover.value.fileId,
  () => cover.value.publicUrl,
);
</script>

<template>
  <span
    ref="host"
    class="block h-full w-full overflow-hidden rounded bg-muted"
    :class="{ 'image-loading-shimmer': loading }"
  >
    <template v-if="visible || !isSupported">
      <img
        v-if="blobUrl"
        :src="blobUrl"
        alt=""
        class="h-full w-full object-cover"
      />
      <span
        v-else-if="!loading"
        class="flex h-full items-center justify-center text-muted-foreground"
      >
        <IconifyIcon
          :icon="media === 'book' ? 'lucide:book-open' : 'lucide:clapperboard'"
          aria-hidden="true"
        />
      </span>
    </template>
  </span>
</template>
