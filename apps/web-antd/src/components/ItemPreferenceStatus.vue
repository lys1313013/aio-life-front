<script setup lang="ts">
import { HeartFilled, PushpinFilled } from '@ant-design/icons-vue';

defineProps<{ isPinned?: number; rating?: null | number }>();
</script>

<template>
  <span
    v-if="isPinned === 1 || (rating ?? 0) > 0"
    class="inline-flex shrink-0 items-center gap-1.5 text-sm"
  >
    <PushpinFilled
      v-if="isPinned === 1"
      class="text-primary"
      aria-label="已固定到首页"
    />
    <span
      v-if="(rating ?? 0) > 0"
      class="inline-flex items-center gap-0.5"
      :aria-label="`喜爱度 ${rating} 颗红心`"
    >
      <HeartFilled v-for="heart in rating" :key="heart" class="text-rose-500" />
    </span>
  </span>
</template>
