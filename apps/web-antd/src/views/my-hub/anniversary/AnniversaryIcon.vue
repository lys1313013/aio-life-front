<script setup lang="ts">
import { computed } from 'vue';

import { VbenIcon } from '@vben/common-ui';

import { anniversaryOption } from '#/constants/anniversary';

const props = defineProps<{ icon?: string; plate?: boolean }>();
const option = computed(() => anniversaryOption(props.icon));
</script>

<template>
  <span
    v-if="option"
    class="anniversary-glyph"
    :class="{ 'anniversary-plate': plate }"
    aria-hidden="true"
  >
    <VbenIcon
      :icon="option.name"
      local-only
      class="anniversary-icon size-[1em]"
      :style="{ color: option.color }"
    />
  </span>
  <span v-else aria-hidden="true">{{ icon }}</span>
</template>

<style scoped>
.anniversary-glyph {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 1em;
  height: 1em;
  vertical-align: middle;
}

.anniversary-plate {
  width: 1.4em;
  height: 1.4em;
  background: #fff;
  border-radius: 30%;
}

:global(.dark .anniversary-glyph:not(.anniversary-plate) .anniversary-icon) {
  filter: brightness(1.48) saturate(0.94);
}
</style>
