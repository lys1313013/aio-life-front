<script setup lang="ts">
import type { Badge } from './model';

import { computed, ref, watch } from 'vue';

import { LockOutlined, PictureOutlined } from '@ant-design/icons-vue';
import { useIntersectionObserver } from '@vueuse/core';

import { imageApiUrl } from '#/utils/file';

const props = defineProps<{ badge: Badge; large?: boolean }>();
const root = ref<HTMLElement>();
const shouldLoad = ref(false);
const { isSupported, stop } = useIntersectionObserver(
  root,
  (entries) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    shouldLoad.value = true;
    stop();
  },
  { rootMargin: '120px' },
);
const failed = ref(false);
const url = computed(() =>
  imageApiUrl(`/achievement-badges/${props.badge.code}.png`),
);
watch(url, () => {
  failed.value = false;
});
</script>

<template>
  <span ref="root" class="badge-art" :class="{ large }" aria-hidden="true">
    <LockOutlined v-if="badge.lockedMenuPath" class="symbol" />
    <PictureOutlined v-else-if="failed" class="symbol" />
    <img
      v-else-if="shouldLoad || large || !isSupported"
      :src="url"
      :class="{ dim: !badge.unlocked }"
      alt=""
      decoding="async"
      @error="failed = true"
    />
  </span>
</template>

<style scoped>
.badge-art {
  display: grid;
  width: clamp(74px, 7vw, 94px);
  max-width: 100%;
  aspect-ratio: 1;
  place-items: center;
  transition: transform 0.25s;
}

.large {
  width: min(200px, 48vw, 30vh);
}

.symbol {
  display: grid;
  width: 84%;
  aspect-ratio: 1;
  place-items: center;
  font-size: 26px;
  color: hsl(var(--muted-foreground));
  background: hsl(var(--muted));
  border: 1px dashed hsl(var(--border));
  border-radius: 50%;
}

img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  filter: drop-shadow(0 4px 3px rgb(86 56 8 / 12%));
}

.dim {
  filter: saturate(0.25);
  opacity: 0.65;
}

@media (prefers-reduced-motion: reduce) {
  .badge-art {
    transition: none;
  }
}
</style>
