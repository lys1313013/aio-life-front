<script setup lang="ts">
import type { BusinessCardItem } from './business-card-data';

import { computed, ref, watch } from 'vue';

import { VbenIcon } from '@vben/common-ui';

import { useResizeObserver } from '@vueuse/core';

import BusinessCardCover from './BusinessCardCover.vue';

const props = defineProps<{
  items: BusinessCardItem[];
  kind: 'movie' | 'reading';
  loading: boolean;
  loadingMore: boolean;
  pageError: boolean;
}>();
const emit = defineEmits<{
  edit: [item: BusinessCardItem];
  more: [];
  retry: [];
}>();
const root = ref<HTMLElement>();
const movie = computed(() => props.kind === 'movie');
const noun = computed(() => (movie.value ? '影片' : '书籍'));
const initialLoading = computed(
  () => props.loading && props.items.length === 0,
);
const canBack = ref(false);
const canForward = ref(false);
function measure() {
  const el = root.value;
  if (!el) return;
  canBack.value = el.scrollLeft > 1;
  canForward.value = el.scrollWidth - el.scrollLeft - el.clientWidth > 1;
}
useResizeObserver(root, measure);
watch(() => [props.items, props.pageError, props.loadingMore], measure, {
  flush: 'post',
});
function onScroll() {
  measure();
  const el = root.value;
  if (el && el.scrollWidth - el.scrollLeft - el.clientWidth < 48) emit('more');
}
function turn(direction: number) {
  const el = root.value;
  if (el) el.scrollBy({ left: direction * el.clientWidth });
}
defineExpose({
  needsMore: () =>
    root.value && root.value.scrollWidth <= root.value.clientWidth,
});
</script>

<template>
  <div class="group relative min-w-0 shrink-0">
    <div
      ref="root"
      class="media-shelf flex gap-2 overflow-x-auto overflow-y-hidden"
      :aria-label="initialLoading ? '加载中' : movie ? '观影片单' : '阅读书架'"
      :role="initialLoading ? 'status' : 'region'"
      :tabindex="initialLoading ? undefined : 0"
      @scroll="onScroll"
    >
      <template v-if="initialLoading">
        <span
          v-for="index in 6"
          :key="index"
          class="image-loading-shimmer shelf-cover rounded-md bg-muted-foreground/10"
          aria-hidden="true"
        ></span>
      </template>
      <template v-else>
        <button
          v-for="item in items"
          :key="item.id"
          type="button"
          class="shelf-cover rounded-md hover:opacity-80 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
          :aria-label="`编辑${item.title}`"
          :title="item.title"
          @click="emit('edit', item)"
        >
          <BusinessCardCover
            :file-id="item.fileId"
            :fallback-file-id="item.coverUrl"
            :fallback-title="item.title"
            :icon="movie ? 'lucide:clapperboard' : 'lucide:book-open'"
          />
        </button>
        <span
          v-if="loadingMore"
          class="image-loading-shimmer shelf-cover rounded-md bg-muted-foreground/10"
          role="status"
          aria-label="加载更多"
        ></span>
        <button
          v-else-if="pageError"
          type="button"
          class="flex min-w-16 shrink-0 items-center justify-center gap-1 text-sm text-muted-foreground"
          :aria-label="movie ? '观影加载失败，重试' : '阅读加载失败，重试'"
          @click="emit('retry')"
        >
          <VbenIcon icon="mdi:refresh" class="size-4" />重试
        </button>
      </template>
    </div>
    <template v-if="!initialLoading">
      <button
        v-for="direction in [-1, 1]"
        v-show="direction < 0 ? canBack : canForward"
        :key="direction"
        type="button"
        class="shelf-turn absolute top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-full bg-card/90 shadow-sm"
        :class="direction < 0 ? 'left-0' : 'right-0'"
        :aria-label="(direction < 0 ? '上一屏' : '下一屏') + noun"
        @click="turn(direction)"
      >
        <VbenIcon
          :icon="direction < 0 ? 'lucide:chevron-left' : 'lucide:chevron-right'"
          class="size-5"
        />
      </button>
    </template>
  </div>
</template>

<style scoped>
.media-shelf {
  height: var(--shelf-cover-height);
  overscroll-behavior-x: contain;
  scroll-snap-type: x proximity;
  scrollbar-width: none;
}

.media-shelf::-webkit-scrollbar {
  display: none;
}

.shelf-cover {
  flex: 0 0 calc(var(--shelf-cover-height) * 2 / 3);
  min-width: 0;
  scroll-snap-align: start;
}

.shelf-turn {
  display: none;
}

@media (hover: hover) and (pointer: fine) {
  .group:hover .shelf-turn,
  .group:focus-within .shelf-turn {
    display: flex;
  }
}

@media (prefers-reduced-motion: no-preference) {
  .media-shelf {
    scroll-behavior: smooth;
  }
}
</style>
