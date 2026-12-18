<script setup lang="ts">
import type { Screenshot } from './ScreenshotViewer.vue';

import { computed, ref } from 'vue';

import { Expand } from '@vben/icons';

import editor from './images/editor.webp';
import goals from './images/goals.webp';
import reading from './images/reading.webp';
import records from './images/records.webp';
import PhonePreview from './PhonePreview.vue';
import { useSlideSelection } from './useSlideSelection';

defineEmits<{ preview: [screen: Screenshot] }>();

const steps = [
  {
    name: '移动端 · 阅读记录',
    src: reading,
    label: '选书',
    title: '选一本正在读的书',
    text: '清晨七点十分，翻开《海风来信》。在「阅读记录」里，把这本书的状态设为「在读」，它就出现在书架的第一栏。',
  },
  {
    name: '移动端 · 编辑时迹',
    src: editor,
    label: '记录',
    title: '把书名写进这半小时',
    text: '打开「时迹」，选好起止时间，分类选「阅读」，关联《海风来信》。也可以在描述里留一句，写下今天读到哪一页。',
  },
  {
    name: '移动端 · 时迹卡片视图',
    src: records,
    label: '回看',
    title: '再看这一天，书就在早餐前',
    text: '切到卡片视图，《海风来信》正好排在睡眠和早餐之间。什么时候开始、读了多久，都写在同一行。',
  },
  {
    name: '移动端 · 目标',
    src: goals,
    label: '目标',
    title: '离这周的目标，还差半小时',
    text: '这周想读 150 分钟，在「目标」里把已读时长手动填为 120 分钟，进度就是 80%。再读一个这样的清晨，刚好。',
  },
] as const;

const swipeArea = ref<HTMLElement>();
const selected = useSlideSelection(swipeArea, steps.length);
const step = computed(() => steps[selected.value] ?? steps[0]);
</script>

<template>
  <section aria-labelledby="reading-title">
    <div class="heading">
      <p class="eyebrow">使用示例 · 记录一次晨读</p>
      <h2 id="reading-title"><span>给清晨，</span><span>留半小时。</span></h2>
    </div>
    <div ref="swipeArea" class="illustration">
      <button
        class="preview"
        :aria-label="`放大${step.name}`"
        @click="$emit('preview', step)"
      >
        <PhonePreview :src="step.src" :alt="step.name" />
      </button>
      <button
        class="expand"
        aria-label="查看当前步骤大图"
        @click="$emit('preview', step)"
      >
        <Expand :size="19" />
      </button>
    </div>
    <div class="steps" role="group" aria-label="晨读步骤">
      <button
        v-for="(item, index) in steps"
        :key="item.name"
        :aria-pressed="selected === index"
        aria-controls="step-text"
        @click="selected = index"
      >
        <span class="number" aria-hidden="true">0{{ index + 1 }}</span>
        <span class="full-title">{{ item.title }}</span>
        <span class="short-title">{{ item.label }}</span>
      </button>
      <div id="step-text" :style="{ gridRow: selected + 2 }" aria-live="polite">
        <div
          v-for="(item, index) in steps"
          :key="item.name"
          :aria-hidden="index !== selected"
        >
          <h3>{{ item.title }}</h3>
          <p class="body-text">{{ item.text }}</p>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
section {
  display: grid;
  grid-template-columns: 1.1fr 1fr;
  grid-template-rows: auto 1fr;
  align-items: start;
  column-gap: 8%;
}

.illustration {
  display: grid;
  place-items: center;
  grid-area: 1 / 1 / 3 / 2;
  position: relative;
  isolation: isolate;
  border-radius: var(--radius);
  overflow: hidden;
  height: 100%;
  background: #816140 url('./images/library.webp') 44% center / cover;
  touch-action: pan-y pinch-zoom;
  padding-block: 9%;
}

.illustration::before {
  content: '';
  position: absolute;
  z-index: -1;
  inset: 0;
  backdrop-filter: blur(3px);
  background: linear-gradient(160deg, #fdedce26, #38250821);
}

.preview {
  width: min(50%, 286px);
  aspect-ratio: 1 / 2.05;
  border-radius: 16% / 8%;
  box-shadow: 0 20px 48px #35250a40;
  transition: transform 0.4s;
  cursor: zoom-in;
}

.expand {
  position: absolute;
  right: 5%;
  bottom: 5%;
  width: 44px;
  height: 44px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: #fcfbf9c2;
  color: #1b1c1f;
  backdrop-filter: blur(16px);
}

@media (hover: hover) {
  .preview:hover {
    transform: translateY(-4px);
  }

  .expand:hover {
    background: #fcfbf9;
  }
}

.heading {
  padding-top: clamp(12px, 3vw, 42px);
}

.heading h2 {
  font-size: clamp(32px, 3.15vw, 48px);
}

.steps {
  display: grid;
  align-content: start;
  margin-top: clamp(26px, 3vw, 48px);
  padding-bottom: 24px;
}

.steps button {
  display: flex;
  gap: 20px;
  align-items: center;
  padding-block: clamp(18px, 1.65vw, 26px);
  font-weight: 550;
  font-size: clamp(18px, 1.55vw, 24px);
  color: var(--muted);
  text-align: left;
  border-top: 1px solid var(--edge);
  transition: color 0.25s;
}

.steps button[aria-pressed='true'],
.steps button:hover {
  color: var(--text);
}

.number {
  font:
    500 0.84em/1 system-ui,
    sans-serif;
  font-variant-numeric: tabular-nums;
}

.steps [aria-pressed='true'] .number {
  color: var(--accent);
}

.short-title,
#step-text h3 {
  display: none;
}

#step-text > div {
  grid-area: 1 / 1;
}

#step-text [aria-hidden='true'] {
  visibility: hidden;
}

#step-text {
  display: grid;
  padding-bottom: 26px;
}

@media (max-width: 1000px) {
  section {
    column-gap: 6%;
    grid-template-columns: 1fr 1.06fr;
  }

  .preview {
    width: min(65%, 248px);
  }

  .steps button {
    gap: 12px;
  }

  .heading {
    padding-top: 6px;
  }
}

@media (max-width: 760px) {
  section {
    display: flex;
    flex-direction: column;
    align-items: stretch;
  }

  .illustration {
    margin-top: 24px;
    height: auto;
    padding-block: 26px;
  }

  .preview {
    width: clamp(144px, 50%, 224px);
  }

  .expand {
    width: 40px;
    height: 40px;
  }

  .steps {
    margin-top: 12px;
    grid-template-columns: repeat(4, 1fr);
    padding: 0;
  }

  .steps button {
    justify-content: center;
    padding-block: 14px;
    font-size: 15px;
    gap: 6px;
    border-top: 0;
    border-bottom: 2px solid var(--edge);
  }

  .steps [aria-pressed='true'] {
    border-color: var(--accent);
  }

  .full-title {
    display: none;
  }

  .short-title,
  #step-text h3 {
    display: block;
  }

  #step-text h3 {
    font-size: 21px;
    font-weight: 580;
    margin-bottom: 10px;
  }

  #step-text {
    grid-column: 1 / -1;
    grid-row: 2 !important;
    padding: 22px 0 0;
  }
}
</style>
