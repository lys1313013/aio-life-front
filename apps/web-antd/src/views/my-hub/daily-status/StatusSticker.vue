<script setup lang="ts">
import { computed } from 'vue';

import { usePreferences } from '@vben/preferences';

import { stickerSvg } from './model';

const props = defineProps<{ code: null | string; inverted?: boolean }>();
const { isDark } = usePreferences();
const src = computed(() => {
  const svg = stickerSvg(props.code, isDark.value !== !!props.inverted);
  return svg ? `data:image/svg+xml,${encodeURIComponent(svg)}` : '';
});
</script>

<template>
  <img v-if="src" :src="src" class="status-sticker" alt="" draggable="false" />
</template>

<style scoped>
.status-sticker {
  display: block;
  width: var(--sticker-size, 26px);
  height: var(--sticker-size, 26px);
  flex: none;
  margin-inline: auto;
}
</style>
