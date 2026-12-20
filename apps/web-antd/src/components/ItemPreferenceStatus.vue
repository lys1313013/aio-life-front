<script setup lang="ts">
import { PushpinFilled } from '@ant-design/icons-vue';

import { itemRating } from '#/constants/item-rating';

import RatingHeart from './RatingHeart.vue';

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
      role="img"
      class="inline-flex items-center gap-[3px]"
      :aria-label="`${itemRating.label} ${rating} 颗红心`"
    >
      <RatingHeart
        v-for="heart in rating"
        :key="heart"
        filled
        class="size-3.5"
      />
    </span>
  </span>
</template>
