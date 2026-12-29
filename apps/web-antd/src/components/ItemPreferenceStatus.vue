<script setup lang="ts">
import { itemRating } from '#/constants/item-rating';

import RatingHeart from './RatingHeart.vue';

defineProps<{ compact?: boolean; rating?: null | number }>();
</script>

<template>
  <span
    v-if="(rating ?? 0) > 0"
    role="img"
    class="inline-flex shrink-0 items-center"
    :class="compact ? 'gap-0.5' : 'gap-[3px]'"
    :aria-label="`${itemRating.label} ${rating} 颗红心`"
  >
    <RatingHeart
      v-for="heart in rating"
      :key="heart"
      filled
      :class="compact ? 'size-3' : 'size-3.5'"
    />
  </span>
</template>
