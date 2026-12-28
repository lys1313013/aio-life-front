<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';

// 先只渲染首段。进入一屏缓冲区后使用真实行高，离屏时保留最后实测高度。
const props = defineProps<{
  estimate: number;
  initial: boolean;
  reveal?: boolean;
}>();
const root = ref<HTMLElement>();
const mounted = ref(
  props.initial || props.reveal || typeof IntersectionObserver === 'undefined',
);
const height = ref(0);
let observer: IntersectionObserver | undefined;

function recheck() {
  const node = root.value;
  if (!node || !observer) return;
  observer.unobserve(node);
  observer.observe(node);
}

watch(
  () => props.reveal,
  (show) => {
    if (show) mounted.value = true;
    else recheck();
  },
);

onMounted(() => {
  const node = root.value;
  if (!node || typeof IntersectionObserver === 'undefined') return;
  let scroll = node.parentElement;
  while (
    scroll &&
    !/^(?:auto|scroll)$/.test(getComputedStyle(scroll).overflowY)
  )
    scroll = scroll.parentElement;
  observer = new IntersectionObserver(
    ([entry]) => {
      if (!entry || !observer) return;
      if (props.reveal || entry.isIntersecting) {
        mounted.value = true;
      } else if (node.contains(document.activeElement)) {
        // 键盘操作、弹窗返回焦点时保留所属卡片。
        node.addEventListener('focusout', recheck, { once: true });
      } else if (mounted.value && entry.boundingClientRect.height > 0) {
        height.value = entry.boundingClientRect.height;
        mounted.value = false;
      }
    },
    { root: scroll, rootMargin: `${window.innerHeight}px 0px` },
  );
  observer.observe(node);
});
onBeforeUnmount(() => {
  observer?.disconnect();
  observer = undefined;
  root.value?.removeEventListener('focusout', recheck);
});
</script>

<template>
  <div
    ref="root"
    class="card-block"
    :style="mounted ? undefined : { height: `${height || estimate}px` }"
  >
    <slot v-if="mounted"></slot>
  </div>
</template>

<style scoped>
.card-block {
  display: flex;
  flex: none;
  flex-direction: column;
  gap: inherit;
  min-width: 0;
}
</style>
