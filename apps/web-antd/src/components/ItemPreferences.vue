<script setup lang="ts">
import { computed, ref, watch } from 'vue';

import { Switch } from 'ant-design-vue';

import { itemRating } from '#/constants/item-rating';

import RatingHeart from './RatingHeart.vue';

defineProps<{ disabled?: boolean; ratingOnly?: boolean }>();
const rating = defineModel<number>('rating', { default: itemRating.unrated });
const isPinned = defineModel<number>('isPinned', { default: 0 });
const change = ref<null | { from: number; to: number }>(null);
const paperColors = [
  '#fcad30', '#ff708d', '#ae8ef4', '#fe627a',
  '#f9bd46', '#f976ad', '#fa8255', '#ff5875',
];

// 点击的心散出整束彩纸，途经的心只散出半束。只计算一次发射方向，逐帧运动交给 CSS。
function confetti(target: boolean, delay: number) {
  const count = target ? 8 : 4;
  return Array.from({ length: count }, (_, i) => {
    const angle = ((-76 + (152 * (i + 0.3)) / (count - 0.4)) * Math.PI) / 180;
    const speed = (target ? 24 : 18) + ((i * 7) % 5);
    const x = Math.sin(angle) * speed;
    const lift = Math.cos(angle) * speed + 9;
    const start = 0.12 + (i % 3) * 0.026;
    const end = 0.9 + (i % 4) * 0.03;
    const timing = {
      animationDelay: `${delay + Math.round(start * 735)}ms`,
      animationDuration: `${Math.round((end - start) * 735)}ms`,
    };
    return {
      id: i,
      dot: i % 3 === 1,
      flight: {
        ...timing,
        transform: `translate(${(x * 0.74).toFixed(2)}px, ${(-lift).toFixed(2)}px)`,
      },
      flutter: { ...timing, left: `${(x * 0.26).toFixed(2)}px` },
      paper: {
        backgroundColor: paperColors[i + (target ? 0 : 3)],
        transform: `rotate(${i * 50}deg) scale(${target ? 1 : 0.87})`,
      },
    };
  });
}

// 动画中断后若表单被重置，旧评分不能在后续回填时重播。
watch(rating, (value) => {
  if (change.value?.to !== value) change.value = null;
});

// 仅响应主动评分，详情回填不播放。增加时从左往右，减少时反向收回。
const hearts = computed(() => {
  const current = rating.value ?? itemRating.unrated;
  const from = change.value?.to === current ? change.value.from : current;
  return itemRating.levels.map((value) => {
    const added = value > from && value <= current;
    const removed = value > current && value <= from;
    let delay = 0;
    if (added) delay = (value - from - 1) * 65;
    if (removed) delay = (from - value) * 41;
    return {
      value,
      filled: value <= current,
      added,
      removed,
      motion: { animationDelay: `${delay}ms` },
      papers: added ? confetti(value === current, delay) : [],
    };
  });
});

function rate(heart: number) {
  const from = rating.value ?? itemRating.unrated;
  const to = from === heart ? itemRating.unrated : heart;
  change.value = { from, to };
  rating.value = to;
}

function finishMotion(value: number) {
  if (!change.value) return;
  const { from, to } = change.value;
  if (value === (to > from ? to : to + 1)) change.value = null;
}
</script>

<template>
  <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
    <div role="group" :aria-label="itemRating.label" class="flex items-center">
      <span class="mr-1">{{ itemRating.label }}</span>
      <button
        v-for="heart in hearts"
        :key="heart.value"
        type="button"
        :aria-label="`${itemRating.label} ${heart.value} 颗红心`"
        :aria-pressed="rating === heart.value"
        :disabled="disabled"
        :class="ratingOnly ? 'w-11' : 'w-8'"
        class="relative flex h-11 items-center justify-center overflow-visible rounded-md hover:bg-muted"
        @click="rate(heart.value)"
      >
        <RatingHeart
          :filled="false"
          class="pointer-events-none size-6 origin-center"
          :class="{
            'heart-hidden': heart.filled,
            'heart-outline-out': heart.added,
            'heart-outline-in': heart.removed,
          }"
          :style="heart.motion"
        />
        <RatingHeart
          filled
          class="pointer-events-none absolute inset-0 m-auto size-6 origin-center"
          :class="{
            'heart-hidden': !heart.filled,
            'heart-pop': heart.added,
            'heart-fall': heart.removed,
          }"
          :style="heart.motion"
          @animationend.self="finishMotion(heart.value)"
        />
        <span
          v-for="piece in heart.papers"
          :key="piece.id"
          aria-hidden="true"
          class="paper-flight pointer-events-none absolute inset-0 flex items-center justify-center overflow-visible"
          :style="piece.flight"
        >
          <span class="paper-flutter" :style="piece.flutter">
            <span
              class="paper"
              :class="{ 'paper-dot': piece.dot }"
              :style="piece.paper"
            ></span>
          </span>
        </span>
      </button>
    </div>
    <div v-if="!ratingOnly" class="flex min-h-11 items-center gap-2">
      固定到首页
      <Switch
        :checked="isPinned === 1"
        :disabled="disabled"
        aria-label="固定到首页"
        @update:checked="isPinned = $event ? 1 : 0"
      />
    </div>
  </div>
</template>

<style scoped>
.heart-hidden { opacity: 0; }

/* 加心时先收紧再弹开，减心时轮廓留在原位，只有填色向下淡出。 */
.heart-pop { animation: heart-pop 735ms cubic-bezier(0.333, 0, 0.667, 1) backwards; }
.heart-outline-out { animation: heart-outline-out 735ms cubic-bezier(0.333, 0, 0.667, 1) backwards; }
.heart-fall { animation: heart-fall 375ms cubic-bezier(0.333, 0, 0.667, 1) backwards; }
.heart-outline-in { animation: heart-outline-in 375ms cubic-bezier(0.333, 0, 0.667, 1) backwards; }

@keyframes heart-pop {
  0% { opacity: 0; transform: translateY(0) scale(1); }
  9.5% { transform: translateY(0) scale(0.73); }
  16% { opacity: 1; }
  27% { transform: translateY(-1.83px) scale(1.28); }
  45% { transform: translateY(-0.35px) scale(0.95); }
  59% { transform: translateY(0) scale(1.05); }
  76%, 100% { opacity: 1; transform: translateY(0) scale(1); }
}
@keyframes heart-outline-out {
  0% { opacity: 1; transform: scale(1); }
  9.5% { transform: scale(0.73); }
  15% { opacity: 0; transform: scale(0.86); }
  100% { opacity: 0; }
}
@keyframes heart-fall {
  0% { opacity: 1; transform: translateY(0) rotate(0deg) scale(1, 1); }
  3% { opacity: 1; }
  94% { opacity: 0; }
  100% { opacity: 0; transform: translateY(6.2px) rotate(4deg) scale(0.82, 0.64); }
}
@keyframes heart-outline-in {
  0% { opacity: 0; }
  64%, 100% { opacity: 1; }
}

/* 外层沿各自的方向减速飞出，内层叠加重力、翻转和淡出。 */
.paper-flight {
  z-index: 1;
  animation: paper-flight cubic-bezier(0.333, 0.667, 0.667, 1) backwards;
}
.paper-flutter {
  position: relative;
  top: -5px;
  display: flex;
  opacity: 0;
  animation: paper-flutter linear backwards;
}
.paper { width: 2px; height: 4.6px; border-radius: 0.8px; }
.paper-dot { width: 2.72px; height: 2.72px; border-radius: 50%; }
@keyframes paper-flight {
  from { transform: translate(0, 0); }
}
@keyframes paper-flutter {
  0% { opacity: 1; transform: translateY(0) rotate(0deg) scale(0); }
  11% { transform: translateY(0.19px) rotate(26deg) scale(0.9, 1); }
  25% { transform: translateY(0.97px) rotate(60deg) scale(0.55, 1); }
  50% { transform: translateY(3.88px) rotate(120deg) scale(1); }
  57% { opacity: 1; }
  71% { transform: translateY(7.81px) rotate(170deg) scale(0.66, 1); }
  86% { opacity: 0.23; transform: translateY(11.46px) rotate(206deg) scale(0.4, 0.47); }
  100% { opacity: 0; transform: translateY(15.5px) rotate(240deg) scale(0); }
}
@media (prefers-reduced-motion: reduce) {
  .heart-pop, .heart-outline-out, .heart-fall, .heart-outline-in {
    animation-delay: 0ms !important;
    animation-duration: 1ms;
  }
  .paper-flight { display: none; }
}
</style>
