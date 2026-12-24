<script setup lang="ts">
import type { Frame, Garment } from './engine/model';

import { SkinOutlined } from '@ant-design/icons-vue';

import { useAuthImageUrl } from '#/composables/useAuthImageUrl';

import { pictureStyle } from './engine/model';

const props = defineProps<{ frame?: Frame | null; item: Garment }>();
const { blobUrl, loading } = useAuthImageUrl(() => props.item.fileId);
</script>

<template>
  <span class="outfit-image" :class="{ 'image-loading-shimmer': loading }">
    <img
      v-if="blobUrl"
      :src="blobUrl"
      :alt="item.name"
      draggable="false"
      :style="pictureStyle(frame)"
    />
    <span v-else-if="!loading" class="absent"
      ><SkinOutlined /><span>{{ item.name }}</span></span
    >
  </span>
</template>

<style scoped>
.outfit-image {
  position: relative;
  display: block;
  width: 100%;
  height: 100%;
  overflow: hidden;
  pointer-events: none;
  user-select: none;
  border-radius: inherit;
}
img {
  position: absolute;
  max-width: none;
  object-fit: contain;
}
.absent {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  gap: 4px;
  background: hsl(var(--foreground) / 6%);
  color: hsl(var(--muted-foreground));
  font-size: 12px;
}
.absent span:last-child {
  max-width: 90%;
  text-overflow: ellipsis;
  overflow: hidden;
  white-space: nowrap;
}
</style>
