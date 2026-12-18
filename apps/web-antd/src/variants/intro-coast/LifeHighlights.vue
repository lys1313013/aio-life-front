<script setup lang="ts">
import type { Screenshot } from './ScreenshotViewer.vue';

import { computed, ref } from 'vue';

import { Expand } from '@vben/icons';

import finance from './images/desktop-finance.webp';
import home from './images/desktop-home.webp';
import people from './images/desktop-people.webp';
import reading from './images/desktop-reading.webp';
import time from './images/desktop-time.webp';
import { useSlideSelection } from './useSlideSelection';

defineEmits<{ preview: [screen: Screenshot] }>();

const scenes = [
  {
    label: '首页',
    name: '网页端 · 主页',
    src: home,
    title: ['心里惦记的，', '一眼就看见。'],
    text: '要寄给朋友的明信片，读到一半的书，还有十二天后的重聚。把关注的待办、在读书目和纪念日放在首页，按自己的习惯排列。',
    color: '#b0cfff',
  },
  {
    label: '时迹',
    name: '网页端 · 时迹',
    src: time,
    title: ['时间去哪了，', '翻开就知道。'],
    text: '早起读了半小时，沿海骑了两个多小时。左边的时间轴记下每一段，右边按分类汇总时长。换到周视图，还能对照每天的作息。',
    color: '#c7bcfa',
  },
  {
    label: '阅读',
    name: '网页端 · 阅读',
    src: reading,
    title: ['读过的日子，', '排成了书架。'],
    text: '把偶然听说的书放进「想读」，翻开后移到「在读」。合上最后一页，记下读完的日期。再来找它时，搜书名或作者都可以。',
    color: '#ffcb9b',
  },
  {
    label: '收支',
    name: '网页端 · 财务概览',
    src: finance,
    title: ['小小的结余，', '慢慢攒成远方。'],
    text: '选一个年份，看看每个月的收入、支出和结余。再切回全部年份，把几年的收支放在一起，看看哪一年攒下的钱最多。',
    color: '#92dfcb',
  },
  {
    label: '关系',
    name: '网页端 · 关系图谱',
    src: people,
    title: ['每一条线，', '都是一场相遇。'],
    text: '从自己出发，添上家人、同学和朋友，也记下他们彼此的关系。搜一个名字，就能在图上找到那位许久没见的老朋友。',
    color: '#efc4db',
  },
] as const;

const swipeArea = ref<HTMLElement>();
const current = useSlideSelection(swipeArea, scenes.length);
const scene = computed(() => scenes[current.value] ?? scenes[0]);
</script>

<template>
  <section aria-labelledby="highlight-title">
    <p class="eyebrow">AIO Life 个人生活管理系统</p>
    <div class="heading">
      <h2 id="highlight-title">
        <span>把生活摊开，</span><span>慢慢看。</span>
      </h2>
      <div class="choices" role="group" aria-label="网页端功能亮点">
        <button
          v-for="(item, index) in scenes"
          :key="item.label"
          :aria-pressed="current === index"
          @click="current = index"
        >
          {{ item.label }}
        </button>
      </div>
    </div>

    <div ref="swipeArea" class="stage" :style="{ '--tint': scene.color }">
      <div class="copy" aria-live="polite" aria-atomic="true">
        <div
          v-for="(item, index) in scenes"
          :key="item.name"
          :aria-hidden="index !== current"
          :class="{ appear: index === current }"
        >
          <h3>
            <span>{{ item.title[0] }}</span
            ><br /><span>{{ item.title[1] }}</span>
          </h3>
          <p class="body-text">{{ item.text }}</p>
          <button class="enlarge" @click="$emit('preview', item)">
            <Expand :size="17" aria-hidden="true" />查看完整界面
          </button>
        </div>
      </div>
      <button
        :key="scene.src"
        class="desktop appear"
        :aria-label="`放大${scene.name}`"
        @click="$emit('preview', scene)"
      >
        <img
          :src="scene.src"
          :alt="scene.name"
          width="2000"
          height="1288"
          draggable="false"
        />
        <span class="expand-mobile" aria-hidden="true"
          ><Expand :size="16"
        /></span>
      </button>
    </div>
    <p class="caption">网页端与移动端截图中的记录均为示例。</p>
  </section>
</template>

<style scoped>
.heading,
.choices,
.enlarge {
  display: flex;
  align-items: center;
}

.heading {
  justify-content: space-between;
  gap: 24px;
  margin-bottom: clamp(24px, 3vw, 44px);
}

.choices {
  padding: 5px;
  border-radius: 99px;
  background: var(--edge);
}

.choices button {
  min-width: clamp(56px, 5.25vw, 84px);
  border-radius: inherit;
  font-size: clamp(14px, 1.12vw, 17px);
  line-height: 40px;
  font-weight: 550;
  color: var(--muted);
  transition:
    color 0.25s,
    background-color 0.25s;
}

.choices button:hover {
  color: var(--text);
}

.choices [aria-pressed='true'] {
  background: var(--panel);
  box-shadow: 0 2px 6px #10193414;
  color: var(--text);
}

.stage {
  --wash: color-mix(in srgb, var(--tint) 65%, var(--panel));

  display: grid;
  position: relative;
  align-items: center;
  grid-template-columns: 29fr 71fr;
  gap: 4%;
  padding: 5.4% 4.6% 5.4% 5.8%;
  border-radius: var(--radius);
  background:
    linear-gradient(118deg, var(--panel) 12%, transparent 92%),
    radial-gradient(ellipse at 65% 100%, var(--tint), transparent 60%),
    var(--wash);
  overflow: hidden;
  touch-action: pan-y pinch-zoom;
}

.dark .stage {
  --wash: color-mix(in srgb, var(--tint) 18%, var(--panel));

  background:
    linear-gradient(118deg, var(--panel) 12%, transparent 92%),
    radial-gradient(ellipse at 60% 135%, var(--tint), transparent 60%),
    var(--wash);
}

.copy > div {
  grid-area: 1 / 1;
}

.expand-mobile {
  display: none;
}

.copy [aria-hidden='true'] {
  visibility: hidden;
}

h3 span {
  display: inline-block;
}

.copy {
  display: grid;
  align-content: center;
}

h3 {
  font-size: clamp(27px, 2.82vw, 43px);
  letter-spacing: -0.045em;
  font-weight: 630;
  line-height: 1.28;
  margin-bottom: clamp(14px, 1.6vw, 27px);
}

.enlarge {
  min-height: 44px;
  gap: 8px;
  font-size: 15px;
  font-weight: 550;
  margin-top: clamp(16px, 2vw, 36px);
}

.enlarge:hover {
  color: var(--accent);
}

.desktop {
  position: relative;
  display: block;
  width: 100%;
  aspect-ratio: 2000 / 1288;
  border-radius: clamp(10px, 1.15vw, 19px);
  box-shadow:
    0 1px 0 1px #f8fbfd91,
    0 25px 50px -12px #1b2e5b38,
    0 8px 12px -4px #1d263921;
  background: #f0f2f5;
  transition: transform 0.45s;
  cursor: zoom-in;
}

.desktop img {
  display: block;
  border-radius: inherit;
  width: 100%;
}

.appear {
  animation: reveal 0.5s cubic-bezier(0.22, 0.9, 0.3, 1);
}

@keyframes reveal {
  from {
    opacity: 0.35;
    translate: 0 14px;
  }

  to {
    opacity: 1;
    translate: 0 0;
  }
}

@media (hover: hover) {
  .desktop:hover {
    transform: translateY(-4px) scale(1.012);
  }
}

.caption {
  color: var(--muted);
  margin-top: 18px;
  text-align: center;
  font-size: 13px;
}

@media (max-width: 1060px) {
  .stage {
    grid-template-columns: 33fr 67fr;
    padding: 5% 4%;
  }

  .stage .body-text {
    font-size: 15px;
  }
}

@media (max-width: 830px) {
  .heading {
    flex-direction: column;
    align-items: flex-start;
    gap: 20px;
  }

  .choices {
    align-self: center;
    width: min(100%, 420px);
  }

  .choices button {
    flex: 1;
    min-width: 0;
  }

  .stage {
    grid-template-columns: 1fr;
    gap: 22px;
    padding: 6.5% 5% 7%;
    background: linear-gradient(170deg, var(--panel), var(--wash));
  }

  .dark .stage {
    background: linear-gradient(170deg, var(--panel), var(--wash));
  }

  h3 {
    font-size: clamp(21px, 4.4vw, 29px);
    margin-bottom: 12px;
  }

  h3 br {
    display: none;
  }

  .copy {
    padding: 0 2%;
  }

  .enlarge {
    display: none;
  }

  .expand-mobile {
    display: grid;
    position: absolute;
    bottom: 8px;
    right: 8px;
    place-items: center;
    width: 34px;
    height: 34px;
    border-radius: 50%;
    color: #fafbfd;
    background: #17191fad;
    backdrop-filter: blur(8px);
  }

  .desktop::after {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: inherit;
    box-shadow: inset 0 0 0 1px #7981992b;
  }

  .caption {
    font-size: 12px;
  }
}
</style>
