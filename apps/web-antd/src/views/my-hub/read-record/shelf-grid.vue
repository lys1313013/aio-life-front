<script setup lang="ts">
import type { ReadRecordApi } from '#/api/readRecord';

import AuthImage from '#/components/AuthImage.vue';
import RankingBadges from '#/components/RankingBadges.vue';

defineProps<{
  columns: number;
  loading: boolean;
  placeholderCount: number;
  records: ReadRecordApi.ReadRecordVO[];
}>();

defineEmits<{ edit: [record: ReadRecordApi.ReadRecordVO] }>();
</script>

<template>
  <div
    class="grid gap-x-[var(--shelf-column-gap)] gap-y-4 [--ranking-badge-font-size:9px]"
    :style="{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }"
  >
    <div v-for="index in placeholderCount" :key="index" aria-hidden="true">
      <div
        class="aspect-[3/4] rounded bg-muted-foreground/15"
        :class="{ 'image-loading-shimmer': loading }"
      ></div>
    </div>
    <div
      v-for="item in records"
      :key="item.id"
      class="flex min-w-0 flex-col items-center"
    >
      <button
        type="button"
        :aria-label="`编辑《${item.title}》`"
        class="flex w-full flex-col items-center"
        @click="$emit('edit', item)"
      >
        <div
          class="aspect-[3/4] w-full overflow-hidden rounded bg-muted shadow-sm transition-shadow hover:shadow-md"
        >
          <AuthImage
            :file-id="item.fileId"
            :fallback-file-id="item.coverImgUrl"
            alt=""
            class="h-full w-full object-cover"
          >
            <template #fallback>
              <div
                class="flex h-full flex-col items-center justify-center gap-1 px-1 text-center text-muted-foreground"
              >
                <span aria-hidden="true" class="text-2xl">📖</span>
                <span class="line-clamp-3 text-xs">{{ item.title }}</span>
              </div>
            </template>
          </AuthImage>
        </div>
        <time
          v-if="item.finishDate"
          :datetime="item.finishDate"
          class="mt-1 self-center text-[11px] tabular-nums leading-4 text-muted-foreground"
        >
          {{ item.finishDate }}
        </time>
      </button>
      <div
        v-if="(item.rankings?.length ?? 0) > 0"
        class="flex w-full flex-col items-center"
      >
        <RankingBadges
          media="book"
          :rankings="item.rankings"
          :work-id="item.creativeWorkId"
          wrap-name
        />
      </div>
    </div>
  </div>
</template>
