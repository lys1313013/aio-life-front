<script setup lang="ts">
import type { createDeviceCovers } from './deviceCovers';

import { ref, shallowRef, watch } from 'vue';

import { ReloadOutlined } from '@ant-design/icons-vue';
import { useElementVisibility } from '@vueuse/core';

type Covers = ReturnType<typeof createDeviceCovers>;
const props = defineProps<{
  covers?: Covers;
  fileId?: string;
  name: string;
}>();
const host = ref<HTMLElement>();
const visible = useElementVisibility(host);
const image = shallowRef<ReturnType<Covers['acquire']>>();
watch(
  [visible, () => props.fileId, () => props.covers],
  ([shown, id, covers], _, cleanup) => {
    const next = shown && id && covers ? covers.acquire(id) : undefined;
    image.value = next;
    if (next) cleanup(next.release);
  },
);
</script>

<template>
  <div ref="host" class="absolute inset-0 bg-secondary">
    <slot v-if="!fileId"></slot>
    <template v-else-if="image?.cover.failed">
      <slot></slot>
      <button
        type="button"
        aria-label="重试设备图片"
        class="absolute bottom-1 left-1 flex size-11 items-center justify-center rounded-full bg-background/80 text-foreground"
        @click.stop="image.retry()"
      >
        <ReloadOutlined />
      </button>
    </template>
    <img
      v-else-if="image?.cover.url"
      :key="image.cover.url"
      :src="image.cover.url"
      :alt="name"
      class="device-img h-full w-full object-contain"
      @error="image.cover.failed = true"
    />
    <div v-else class="image-loading-shimmer absolute inset-0"></div>
  </div>
</template>
