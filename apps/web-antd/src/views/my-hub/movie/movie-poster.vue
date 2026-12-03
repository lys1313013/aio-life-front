<script setup lang="ts">
import { IconifyIcon } from '@vben/icons';

import AuthImage from '#/components/AuthImage.vue';

defineProps<{
  coverUrl?: null | string;
  fileId?: null | string;
  title: string;
}>();
</script>

<template>
  <AuthImage
    :file-id="fileId"
    :fallback-file-id="coverUrl"
    :alt="title"
    class="h-full w-full object-cover"
  >
    <template #fallback>
      <div class="movie-poster-fallback" :title="title">
        <IconifyIcon
          icon="lucide:film"
          class="movie-poster-icon"
          aria-hidden="true"
        />
        <span class="movie-poster-title line-clamp-3">{{ title }}</span>
      </div>
    </template>
  </AuthImage>
</template>

<style scoped>
.movie-poster-fallback {
  --movie-poster-surface: #edf0f3;
  --movie-poster-text: #304155;
  --movie-poster-muted: #5b6775;
  --movie-poster-wash: rgb(250 249 246 / 55%);

  display: grid;
  grid-template-rows: minmax(0, 1fr) auto;
  width: 100%;
  height: 100%;
  overflow: hidden;
  color: var(--movie-poster-text);
  background-color: var(--movie-poster-surface);
  background-image: radial-gradient(
    ellipse at 24% 12%,
    var(--movie-poster-wash),
    transparent 72%
  );
  container-type: inline-size;
}

.dark .movie-poster-fallback {
  --movie-poster-surface: #363d47;
  --movie-poster-text: #e7edf1;
  --movie-poster-muted: #bdc7d2;
  --movie-poster-wash: rgb(223 232 242 / 8%);
}

.movie-poster-icon {
  place-self: center;
  width: clamp(18px, 15cqi, 24px);
  height: clamp(18px, 15cqi, 24px);
  margin-block-end: 8cqi;
  color: var(--movie-poster-muted);
}

.movie-poster-title {
  margin: 0 12% 10%;
  overflow-wrap: anywhere;
  word-break: keep-all;
  font-size: clamp(11px, 8cqi, 13px);
  font-weight: 600;
  line-height: 1.35;
  text-wrap: balance;
}
</style>
