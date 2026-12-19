<script setup lang="ts">
import { computed } from 'vue';

import { VbenIcon } from '@vben/common-ui';

import { anniversaryIconName } from '#/constants/anniversary';

const props = defineProps<{ icon?: string }>();
const name = computed(() => anniversaryIconName(props.icon));
</script>

<template>
  <VbenIcon
    v-if="name"
    :icon="name"
    class="anniversary-icon size-[1em]"
    aria-hidden="true"
  />
  <span v-else aria-hidden="true">{{ icon }}</span>
</template>
