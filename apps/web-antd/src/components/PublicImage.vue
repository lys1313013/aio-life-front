<script setup lang="ts">
import { computed } from 'vue';

import { getPublicImageUrl } from '#/utils/public-image';

const props = defineProps<{ src?: null | string }>();
const url = computed(() => getPublicImageUrl(props.src));
</script>

<template>
  <img v-if="url" :src="url" referrerpolicy="no-referrer" />
  <slot v-else name="fallback"></slot>
</template>
