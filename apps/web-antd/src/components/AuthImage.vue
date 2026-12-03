<script setup lang="ts">
import { computed, ref, watch } from 'vue';

import { useAuthImageUrl } from '#/composables/useAuthImageUrl';

defineOptions({ inheritAttrs: false });

const props = defineProps<{
  fallbackFileId?: null | string;
  fileId?: null | string;
}>();

const { blobUrl, loading } = useAuthImageUrl(
  () => props.fileId,
  undefined,
  () => props.fallbackFileId,
);
const imageUrl = ref('');
const decoding = ref(false);
const pending = computed(() => loading.value || decoding.value);

watch(blobUrl, async (url, _, onCleanup) => {
  imageUrl.value = '';
  decoding.value = !!url;
  if (!url) return;

  let current = true;
  onCleanup(() => {
    current = false;
  });
  const image = new Image();
  image.src = url;
  try {
    await image.decode();
    if (current) imageUrl.value = url;
  } catch {
    // The fallback also covers failed image decoding.
  } finally {
    if (current) decoding.value = false;
  }
});
</script>

<template>
  <img v-if="imageUrl" :src="imageUrl" v-bind="$attrs" class="auth-image-img" />
  <slot v-else-if="!pending && $slots.fallback" name="fallback"></slot>
  <div
    v-else
    v-bind="$attrs"
    class="auth-image-placeholder"
    :class="{ 'image-loading-shimmer': pending }"
    aria-hidden="true"
  ></div>
</template>

<style scoped>
.auth-image-placeholder {
  min-height: 40px;
  background-color: hsl(var(--secondary));
}

@media (prefers-reduced-motion: no-preference) {
  .auth-image-img {
    animation: auth-image-fade-in 0.3s ease both;
  }
}

@keyframes auth-image-fade-in {
  from {
    opacity: 0;
  }

  to {
    opacity: 1;
  }
}
</style>
