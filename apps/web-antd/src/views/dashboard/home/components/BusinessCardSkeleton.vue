<script lang="ts">
// 模块加载与数据加载两个阶段共用同一组列表占位尺寸。
export function businessSkeleton(kind: string) {
  return {
    count:
      kind === 'membership'
        ? 4
        : ['device', 'goal', 'memo', 'video', 'wardrobe'].includes(kind)
          ? 3
          : 1,
    rowHeight: kind === 'anniversary' ? 56 : 64,
  };
}
</script>

<script setup lang="ts">
withDefaults(
  defineProps<{
    count?: number;
    goal?: boolean;
    label?: string;
    media?: boolean;
    rowHeight?: number | string;
  }>(),
  {
    count: 1,
    rowHeight: 64,
    label: '加载中',
  },
);
</script>

<template>
  <div
    class="animate-pulse motion-reduce:animate-none"
    :class="{ 'media-row-grid media-skeleton': media }"
    role="status"
    :aria-label="label"
  >
    <div
      v-for="row in count"
      :key="row"
      class="box-border flex items-center px-2"
      :style="{
        height: typeof rowHeight === 'number' ? `${rowHeight}px` : rowHeight,
      }"
      :class="[media ? 'gap-2.5' : 'gap-3', goal ? 'py-1' : 'py-2']"
      aria-hidden="true"
    >
      <span
        v-if="goal"
        class="order-last size-14 shrink-0 rounded-full border-[5px] border-muted-foreground/15"
      ></span>
      <span
        v-else
        class="shrink-0 bg-muted-foreground/20"
        :class="media ? 'media-skeleton-cover rounded-md' : 'size-9 rounded-xl'"
      ></span>
      <span class="flex min-w-0 flex-1 flex-col gap-2.5">
        <span
          class="h-3 rounded bg-muted-foreground/20"
          :class="row === 2 ? 'w-2/5' : 'w-3/5'"
        ></span>
        <span class="h-2.5 w-1/3 rounded bg-muted-foreground/20"></span>
      </span>
    </div>
  </div>
</template>

<style scoped>
.media-skeleton-cover {
  width: calc((var(--media-row-height, 64px) - 16px) * 2 / 3);
  height: calc(var(--media-row-height, 64px) - 16px);
}

.media-skeleton > :nth-child(n + 4) {
  display: none;
}

@container business-card (min-width: 380px) {
  .media-skeleton > :nth-child(n + 4) {
    display: flex;
  }
}
</style>
