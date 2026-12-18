<script setup lang="ts">
import type { Screenshot } from './ScreenshotViewer.vue';

import { computed, ref, watch } from 'vue';
import { RouterLink } from 'vue-router';

import { ChevronRight } from '@vben/icons';
import { usePreferences } from '@vben/preferences';

import {
  useDocumentVisibility,
  useElementVisibility,
  useIntervalFn,
} from '@vueuse/core';

import homeLight from './images/home-light.webp';
import home from './images/home.webp';
import prints from './images/moment-prints.webp';
import read from './images/moment-read.webp';
import ride from './images/moment-ride.webp';
import sunset from './images/moment-sunset.webp';
import readingDark from './images/reading-dark.webp';
import reading from './images/reading.webp';
import timelineDark from './images/timeline-dark.webp';
import timeline from './images/timeline.webp';
import weekDark from './images/week-dark.webp';
import week from './images/week.webp';
import { useSlideSelection } from './useSlideSelection';

const emit = defineEmits<{ preview: [screens: Screenshot[]] }>();
const { isDark } = usePreferences();

// 与 6 月 21 日时迹截图中的起始时间对应。
const moments = [
  {
    time: '07:10',
    title: '晨读',
    line: '清晨的半小时，从《海风来信》读起。',
    photo: read,
    position: '47%',
    portrait: '69%',
    description: '窗边的书翻到新的一页，晨光落在纸上。',
  },
  {
    time: '08:45',
    title: '沿海骑行',
    line: '两小时十五分的骑行，至今还带着海风。',
    photo: ride,
    position: '74%',
    portrait: '74%',
    description: '身着橙色外套的骑行者沿海岸公路迎着晨光前行。',
  },
  {
    time: '16:55',
    title: '看日落',
    line: '用一小时十五分，看太阳慢慢落进海里。',
    photo: sunset,
    position: '72%',
    portrait: '72%',
    description: '坐在山崖上，望向海平线上的一轮落日。',
  },
  {
    time: '19:00',
    title: '整理照片',
    line: '整理了八十分钟照片，又过了一遍今天。',
    photo: prints,
    position: '26%',
    portrait: '70%',
    description: '夜幕降临，桌上的照片记录着一天的海风与晚霞。',
  },
] as const;

const hero = ref<HTMLElement>();
const selected = useSlideSelection(hero, moments.length, 1, stopPlayback);
const moment = computed(() => moments[selected.value] ?? moments[1]);
const duration = 5000;
const started = ref(false);
const { isActive, pause, resume } = useIntervalFn(
  () => {
    if (selected.value < moments.length - 1) selected.value++;
    else stopPlayback();
  },
  duration,
  { immediate: false },
);

const playLabel = computed(() =>
  isActive.value ? '暂停播放' : started.value ? '继续播放' : '播放这一天',
);

function stopPlayback() {
  pause();
  started.value = false;
}

function togglePlayback() {
  if (isActive.value) {
    pause();
    return;
  }
  if (!started.value) selected.value = 0;
  started.value = true;
  resume();
}

function choose(index: number) {
  stopPlayback();
  selected.value = index;
}

function showScreens() {
  pause();
  emit('preview', [
    {
      name: '日视图',
      caption: `${moment.value.time} ${moment.value.title}`,
      detail:
        '选好起止时间，记下自己做了什么。阅读、出行、休息，在时间轴上各有各的颜色。',
      src: isDark.value ? timelineDark : timeline,
    },
    {
      name: '周视图',
      caption: '一周的节奏',
      detail:
        '把七天并排放在一起。哪天睡得早，哪天读了书，周末骑了多久，都能对照着看。',
      src: isDark.value ? weekDark : week,
    },
    {
      name: '首页',
      caption: '离目标还差半小时',
      detail:
        '这周想读满 150 分钟，已经完成了 80%。把目标、时迹和待办放在首页，随时查看进度。',
      src: isDark.value ? home : homeLight,
    },
    {
      name: '阅读记录',
      caption: '清晨读的那本书',
      detail:
        '《海风来信》还在「在读」里。合上最后一页，记下读完的日期，让它和读过的书排在一起。',
      src: isDark.value ? readingDark : reading,
    },
  ]);
}

watch(
  [useElementVisibility(hero), useDocumentVisibility()],
  ([visible, state]) => {
    if (!visible || state === 'hidden') pause();
  },
);
</script>

<template>
  <section ref="hero" class="hero" aria-labelledby="hero-title">
    <div class="landscape" :aria-label="moment.description" role="img">
      <img
        v-for="(item, index) in moments"
        :key="item.time"
        :class="{ current: selected === index }"
        :src="item.photo"
        :style="{ '--focus': item.position, '--portrait': item.portrait }"
        :fetchpriority="index === 1 ? 'high' : 'low'"
        alt=""
        draggable="false"
      />
    </div>
    <div class="intro-copy">
      <h1 id="hero-title">把时间，<br />留给喜欢的事。</h1>
      <p>
        用 AIO Life 记录时间、阅读、运动和目标。<br />
        <span aria-live="polite"
          ><span class="memory" :key="moment.time">{{
            moment.line
          }}</span></span
        >
      </p>
      <div class="actions">
        <RouterLink class="start" to="/auth/login">
          开始记录
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M4 12H20M13 5L20 12L13 19" />
          </svg>
        </RouterLink>
        <button class="review" aria-haspopup="dialog" @click="showScreens">
          查看时迹 <ChevronRight :size="18" aria-hidden="true" />
        </button>
      </div>
    </div>

    <div class="story">
      <div
        class="moments"
        role="group"
        aria-label="一日时迹示例，选择时间切换场景"
        :style="{ '--duration': `${duration}ms` }"
      >
        <button
          v-for="(item, index) in moments"
          :key="item.time"
          class="moment"
          :class="{ playing: isActive && selected === index }"
          :aria-pressed="selected === index"
          @click="choose(index)"
        >
          <span class="marker" aria-hidden="true"></span>
          <time>{{ item.time }}</time>
          <span class="title">{{ item.title }}</span>
        </button>
      </div>
      <button
        class="play"
        :aria-label="playLabel"
        :title="playLabel"
        @click="togglePlayback"
      >
        <svg
          viewBox="0 0 24 24"
          width="22"
          height="22"
          fill="currentColor"
          aria-hidden="true"
        >
          <path v-if="isActive" d="M6.5 5.5h4v13h-4zM13.5 5.5h4v13h-4z" />
          <path
            v-else
            d="M7.6 4.5c-.8-.5-1.6 0-1.6.9v13.2c0 .9.8 1.4 1.6.9l11-6.6c.7-.4.7-1.4 0-1.8z"
          />
        </svg>
      </button>
    </div>
  </section>
</template>

<style scoped>
.hero {
  --gutter: max(7vw, (100% - 1360px) / 2);
  --warm: #ffb47b;
  --ink: #fbfbfc;

  isolation: isolate;
  position: relative;
  display: grid;
  grid-template-rows: 1fr auto;
  min-height: clamp(600px, 100svh, 1260px);
  padding: var(--header) var(--gutter) clamp(42px, 6svh, 88px);
  overflow: hidden;
  background: #101c23;
  color: var(--ink);
  touch-action: pan-y pinch-zoom;
}

.landscape,
.landscape img,
.landscape::after {
  position: absolute;
  inset: 0;
}

.landscape {
  z-index: -1;
  user-select: none;
  pointer-events: none;
}

.landscape img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: var(--focus) 56%;
  opacity: 0;
  transition: opacity 0.95s;
}

.landscape img.current {
  opacity: 1;
}

.landscape::after {
  content: '';
  background:
    linear-gradient(to top, #060d14e8 0%, #09121a85 14%, transparent 36%),
    linear-gradient(180deg, #04121ea6, transparent 23%),
    linear-gradient(90deg, #07121b75 0%, #05151f5e 33%, transparent 64%);
}

.intro-copy {
  align-self: center;
  padding-block: 64px;
  animation: rise 0.85s ease-out;
}

h1 {
  font-size: clamp(56px, min(5.88vw, 9.3svh), 106px);
  line-height: 1.22;
  font-weight: 600;
  letter-spacing: -0.042em;
  margin-left: -0.035em;
}

.intro-copy p {
  font-weight: 420;
  font-size: clamp(16px, 1.35vw, 21px);
  line-height: 1.85;
  color: #fbfbfbe6;
  text-shadow: 0 2px 12px #04131880;
  margin-top: clamp(22px, 3.1svh, 36px);
}

.memory {
  display: inline-block;
  animation: rise 0.55s ease-out;
}

.actions,
.start,
.review,
.story,
.moment,
.play {
  display: flex;
  align-items: center;
}

.actions {
  gap: 32px;
  margin-top: clamp(32px, 5svh, 56px);
  font-size: 17px;
  font-weight: 550;
}

.start,
.review,
.play {
  justify-content: center;
  transition:
    color 0.25s,
    background 0.25s,
    transform 0.3s;
}

.start {
  height: 54px;
  padding: 0 27px 0 30px;
  border-radius: 99px;
  gap: 14px;
  color: #131d21;
  background: var(--ink);
}

.review {
  min-height: 46px;
  color: inherit;
  gap: 4px;
}

.review svg {
  transition: transform 0.3s;
}

.story {
  gap: 4vw;
}

.moments {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  flex: 1;
}

.moment {
  position: relative;
  height: 78px;
  padding: 22px 0 0;
  gap: 14px;
  color: #fafbfcaf;
  transition: color 0.3s;
}

.marker {
  position: absolute;
  inset: 0 0 auto;
  height: 24px;
  display: flex;
  align-items: center;
}

.marker::before {
  content: '';
  position: absolute;
  inset: 8px 14px 8px 16px;
  background: #f1f4ff66;
  mask-image: repeating-linear-gradient(
    to right,
    currentcolor,
    currentcolor 1px,
    transparent 1px,
    transparent 8px
  );
}

.playing .marker::before {
  background: linear-gradient(to right, var(--warm) 50%, #f1f4ff66 50%) right /
    200% 100%;
  animation: advance var(--duration) linear forwards;
}

@keyframes advance {
  to {
    background-position: left;
  }
}

.marker::after {
  content: '';
  width: 6px;
  height: 6px;
  margin-left: 2px;
  border-radius: 50%;
  background-color: currentcolor;
  transition:
    box-shadow 0.4s,
    background 0.4s;
}

.moment time {
  font:
    510 clamp(20px, 1.8vw, 28px)/1.1 -apple-system,
    system-ui,
    sans-serif;
  font-variant-numeric: tabular-nums;
  letter-spacing: -0.025em;
}

.title {
  font-size: clamp(15px, 1.15vw, 18px);
  font-weight: 480;
}

.moment[aria-pressed='true'] {
  color: var(--ink);
}

.moment[aria-pressed='true'] .marker::after {
  background: var(--warm);
  box-shadow:
    0 0 0 6px #ffb47b38,
    0 0 18px 4px #ffb47b80;
}

.play {
  flex: none;
  width: 52px;
  height: 52px;
  border: 1px solid #fbfdff8a;
  color: inherit;
  border-radius: 50%;
  backdrop-filter: blur(14px);
  background: #10232f14;
}

@media (hover: hover) {
  .start:hover {
    transform: translateY(-3px);
    color: #131d21;
    background: #ffe6d3;
  }

  .review:hover svg {
    transform: translateX(4px);
  }

  .moment:hover {
    color: var(--ink);
  }

  .play:hover {
    background: #fafdff29;
  }
}

@keyframes rise {
  from {
    opacity: 0;
    transform: translateY(16px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@media (max-width: 1050px) {
  .hero {
    --gutter: 5.5vw;
  }

  .moment {
    gap: 9px;
  }

  .actions {
    gap: 24px;
    font-size: 16px;
  }

  .start {
    height: 50px;
    padding-inline: 25px;
  }
}

@media (max-width: 840px) {
  .hero {
    padding-bottom: 36px;
  }

  .intro-copy p {
    font-size: 15px;
  }

  .moment {
    flex-direction: column;
    align-items: flex-start;
    justify-content: flex-end;
    height: 88px;
    gap: 6px;
  }

  .marker::before {
    inset: 8px 10px 8px 14px;
  }

  .play {
    width: 44px;
    height: 44px;
  }
}

@media (max-aspect-ratio: 1/1) {
  .hero {
    align-items: start;
  }

  .intro-copy {
    align-self: start;
    padding-block: 9svh 60px;
  }

  .landscape::after {
    background:
      linear-gradient(to top, #050c15ed, transparent 32%),
      linear-gradient(to bottom, #0b1d2ac4, transparent 57%),
      linear-gradient(95deg, #060e1675, transparent 68%);
  }

  .landscape img {
    object-position: var(--portrait) 55%;
  }
}

@media (max-width: 620px) {
  .hero {
    --gutter: 6vw;

    min-height: 100svh;
    padding-bottom: max(24px, env(safe-area-inset-bottom));
  }

  h1 {
    font-size: clamp(36px, 10.85vw, 60px);
    line-height: 1.26;
  }

  .intro-copy {
    padding-block: 5.5svh 24px;
  }

  .intro-copy p {
    font-size: clamp(13px, 3.7vw, 16px);
    line-height: 1.7;
    margin-top: 18px;
  }

  .actions {
    margin-top: 24px;
    gap: 20px;
    font-size: 15px;
  }

  .start {
    height: 44px;
    padding-inline: 20px;
    gap: 9px;
  }

  .story {
    gap: 8px;
  }

  .play {
    width: 38px;
    height: 38px;
  }

  .play svg {
    width: 18px;
    height: 18px;
  }

  .moment {
    height: 78px;
    gap: 5px;
  }

  .moment time {
    font-size: clamp(16px, 4.6vw, 22px);
  }

  .title {
    font-size: clamp(12px, 3.4vw, 16px);
  }
}

@media (max-width: 620px) and (orientation: portrait) {
  .hero {
    background: radial-gradient(
      ellipse at 100% 25%,
      #486271 0%,
      #162934 47%,
      #08111b 100%
    );
  }

  .landscape img {
    height: 79%;
    top: 18%;
    object-position: calc(var(--portrait) + 4%) center;
    mask-image: linear-gradient(
      transparent,
      #07141f 20%,
      #07141f 88%,
      transparent
    );
  }

  .landscape::after {
    background:
      linear-gradient(to top, #050c15d9 5%, transparent 31%),
      linear-gradient(to bottom, #0b1d2a75 20%, #09131c99 35%, transparent 55%);
  }
}

@media (max-width: 620px) and (max-height: 720px) {
  .intro-copy {
    padding-block: 3svh 16px;
  }

  .intro-copy p {
    margin-top: 14px;
  }

  .actions {
    margin-top: 18px;
  }

  .hero {
    padding-bottom: max(16px, env(safe-area-inset-bottom));
  }

  h1 {
    font-size: clamp(34px, 10.8vw, 6.1svh);
  }

  .moment {
    height: 72px;
  }
}

@media (max-height: 560px) and (min-aspect-ratio: 4/3) {
  .hero {
    min-height: 100svh;
    padding-bottom: 14px;
  }

  .intro-copy {
    padding-block: 16px;
  }

  h1 {
    font-size: clamp(30px, 4.5vw, 52px);
  }

  h1 br {
    display: none;
  }

  .intro-copy p {
    margin-top: 12px;
    font-size: clamp(13px, 1.65vw, 16px);
    line-height: 1.65;
  }

  .actions {
    margin-top: 16px;
    font-size: 14px;
    gap: 20px;
  }

  .start {
    height: 40px;
    padding-inline: 20px;
  }

  .review {
    min-height: 40px;
  }

  .moment {
    flex-flow: row wrap;
    align-items: center;
    justify-content: flex-start;
    gap: 7px;
    height: 54px;
    padding-top: 18px;
  }

  .moment time {
    font-size: clamp(15px, 2.35vw, 21px);
  }

  .title {
    font-size: clamp(12px, 1.75vw, 15px);
  }

  .play {
    width: 40px;
    height: 40px;
  }
}
</style>
