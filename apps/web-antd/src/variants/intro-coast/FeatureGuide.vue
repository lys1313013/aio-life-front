<script setup lang="ts">
import type { Screenshot } from './ScreenshotViewer.vue';

import { nextTick, ref, shallowRef } from 'vue';

import { ChevronLeft, ChevronRight, Plus, X } from '@vben/icons';

import { useElementVisibility } from '@vueuse/core';

import { chapters } from './chapters';
import PhonePreview from './PhonePreview.vue';

defineEmits<{ preview: [screen: Screenshot] }>();

type Chapter = (typeof chapters)[number];

const gallery = ref<HTMLElement>();
const loadCovers = useElementVisibility(gallery, {
  once: true,
  rootMargin: '850px',
});
const dialog = ref<HTMLDialogElement>();
const body = ref<HTMLElement>();
const selected = shallowRef<Chapter>();

async function show(chapter: Chapter) {
  selected.value = chapter;
  await nextTick();
  if (!dialog.value?.open) dialog.value?.showModal();
  body.value?.scrollTo(0, 0);
}

function turn(step: number) {
  const index = chapters.findIndex((item) => item.id === selected.value?.id);
  const chapter = chapters[(index + step + chapters.length) % chapters.length];
  if (chapter) show(chapter);
}
</script>

<template>
  <section aria-labelledby="guide-title">
    <p class="eyebrow">功能一览</p>
    <h2 id="guide-title"><span>生活的每一面，</span><span>都有一页。</span></h2>

    <div ref="gallery" class="gallery">
      <button
        v-for="chapter in chapters"
        :key="chapter.id"
        class="cover"
        :class="chapter.id"
        aria-haspopup="dialog"
        :aria-label="`了解${chapter.label}`"
        @click="show(chapter)"
      >
        <span class="category">{{ chapter.label }}</span>
        <span class="title">{{ chapter.title }}</span>
        <span class="more" aria-hidden="true"><Plus :size="21" /></span>
        <template v-if="loadCovers">
          <img
            v-if="'photo' in chapter"
            :src="chapter.photo"
            class="photo"
            alt=""
            loading="lazy"
          />
          <span v-else class="sample">
            <img
              :src="chapter.src"
              alt=""
              width="870"
              height="1716"
              loading="lazy"
            />
          </span>
        </template>
      </button>
    </div>

    <dialog
      ref="dialog"
      class="detail"
      aria-labelledby="chapter-title"
      @click.self="dialog?.close()"
      @close="selected = undefined"
    >
      <button class="close" aria-label="关闭功能介绍" @click="dialog?.close()">
        <X :size="22" />
      </button>
      <div v-if="selected" ref="body" class="body">
        <div class="copy" aria-live="polite">
          <h3 id="chapter-title">{{ selected.label }}</h3>
          <dl>
            <div v-for="[label, description] in selected.features" :key="label">
              <dt>{{ label }}</dt>
              <dd>{{ description }}</dd>
            </div>
          </dl>
        </div>
        <button
          class="preview"
          :aria-label="`放大${selected.name}`"
          @click="$emit('preview', selected)"
        >
          <PhonePreview
            :src="selected.src"
            :night="'night' in selected"
            :alt="selected.name"
          />
        </button>
        <div class="controls">
          <button aria-label="上一组功能" @click="turn(-1)">
            <ChevronLeft :size="20" />
          </button>
          <span
            >{{ chapters.indexOf(selected) + 1 }} / {{ chapters.length }}</span
          >
          <button aria-label="下一组功能" @click="turn(1)">
            <ChevronRight :size="20" />
          </button>
        </div>
      </div>
    </dialog>
  </section>
</template>

<style scoped>
.gallery {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: clamp(16px, 1.8vw, 28px);
  margin-top: clamp(24px, 3vw, 44px);
}

.cover {
  --ink: #191c23;
  --offset: 0%;
  --angle: 0deg;

  position: relative;
  isolation: isolate;
  display: flex;
  flex-direction: column;
  aspect-ratio: 0.91;
  container-type: inline-size;
  padding: 0;
  overflow: hidden;
  border-radius: clamp(22px, 2vw, 32px);
  color: var(--ink);
  background: var(--panel);
  text-align: left;
  text-wrap: balance;
  transition:
    transform 0.45s,
    box-shadow 0.45s;
}

.category {
  margin: 8.8cqw 0 0 8.5cqw;
  font-size: clamp(14px, 4.45cqw, 19px);
  font-weight: 550;
  letter-spacing: 0.01em;
}

.title {
  white-space: pre-line;
  margin: 4cqw 0 0 8.5cqw;
  font-weight: 650;
  line-height: 1.26;
  font-size: 8.6cqw;
  letter-spacing: -0.045em;
}

.more {
  position: absolute;
  display: grid;
  place-items: center;
  right: 6.5cqw;
  top: 6.25cqw;
  width: max(34px, 10cqw);
  height: max(34px, 10cqw);
  border-radius: 50%;
  background: color-mix(in srgb, var(--ink) 9%, transparent);
  backdrop-filter: blur(18px);
  transition: background-color 0.25s;
}

.photo,
.sample {
  position: absolute;
  z-index: -2;
  transition: transform 0.6s cubic-bezier(0.21, 0.78, 0.28, 1);
}

.photo {
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.exercise,
.activity,
.people {
  --ink: #f9faff;
}

.exercise {
  background: #a23b1b;
}

.exercise .photo {
  object-position: 78% 0;
}

.activity {
  background: #152448;
}

.items {
  background: #d2b499;
}

.items .photo {
  object-position: 68% 50%;
}

.exercise::after,
.activity::after,
.items::after {
  content: '';
  z-index: -1;
  position: absolute;
  inset: 0;
  background: linear-gradient(165deg, #110e2491, transparent 65%);
}

.items::after {
  background: linear-gradient(
    166deg,
    #fae4cced,
    #fae4ccc9 30%,
    transparent 66%
  );
}

.sample {
  left: 11%;
  width: 78%;
  top: 51cqw;
  overflow: hidden;
  border-radius: 4cqw;
  box-shadow:
    0 1px 1px #fbfbff94,
    0 12px 28px #1b397c16,
    0 30px 62px #22356819;
  rotate: var(--angle);
}

.sample img {
  position: absolute;
  width: 107.3%;
  max-width: none;
  height: auto;
  left: -3.65%;
  top: 0;
  transform: translateY(var(--offset));
}

.time {
  --angle: -6deg;
  --offset: -68.95%;

  background: linear-gradient(154deg, #eef1ff, #b0c7fc);
}

.time .sample {
  aspect-ratio: 247 / 159;
}

.reading {
  --angle: 5deg;
  --offset: -33.78%;

  background: linear-gradient(148deg, #ffefd8 10%, #efc299);
}

.reading .sample {
  aspect-ratio: 247 / 167;
}

.finance {
  --offset: -39.35%;

  background: linear-gradient(145deg, #dff8ed, #9bd6ce);
}

.finance .sample {
  aspect-ratio: 247 / 278;
  top: 47cqw;
}

.notes {
  --offset: -8.1%;
  --angle: -4deg;

  background: linear-gradient(145deg, #f1eaff, #c9bdfa);
}

.notes .sample {
  aspect-ratio: 247 / 280;
  top: 49cqw;
}

.learning {
  --offset: -51.9%;
  --angle: 4deg;

  background: linear-gradient(160deg, #e8f8d8, #b2dda9);
}

.learning .sample {
  aspect-ratio: 247 / 146;
  top: 52cqw;
}

.people {
  --offset: -32%;

  background: #1e1f23;
}

.people .sample {
  top: 35cqw;
  width: 100%;
  left: 0;
  bottom: 0;
  box-shadow: none;
  mask-image: linear-gradient(transparent, #17171b 28%);
}

.people .sample img {
  width: 87%;
  left: 15%;
  mix-blend-mode: lighten;
}

@media (hover: hover) {
  .cover:hover {
    transform: translateY(-5px);
    box-shadow: 0 18px 26px -18px #26365042;
  }

  .cover:hover .photo,
  .cover:hover .sample {
    transform: scale(1.045);
  }

  .cover:hover .more {
    background: color-mix(in srgb, var(--ink) 18%, transparent);
  }
}

@media (max-width: 960px) {
  .gallery {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .people {
    grid-column: 1 / -1;
    aspect-ratio: 2.1;
  }

  .people .title {
    margin: 2cqw 0 0 5cqw;
    font-size: 4.8cqw;
  }

  .people .category {
    margin: 10cqw 0 0 5cqw;
    font-size: 2.5cqw;
  }

  .people .sample {
    --offset: -6.8%;

    inset: -16cqw 0 auto auto;
    width: 63%;
    height: 85cqw;
  }

  .people .more {
    top: 3cqw;
    right: 3cqw;
    width: 5.5cqw;
    height: 5.5cqw;
  }
}

@media (max-width: 600px) {
  .gallery {
    grid-template-columns: minmax(0, 1fr);
  }

  .cover {
    aspect-ratio: 1.1;
  }

  .category,
  .people .category {
    margin: 7cqw 0 0 7.5cqw;
    font-size: clamp(14px, 4.2cqw, 18px);
  }

  .title,
  .people .title {
    margin: 3cqw 0 0 7.5cqw;
    font-size: 7.5cqw;
  }

  .more,
  .people .more {
    right: 5cqw;
    top: 5cqw;
    width: 36px;
    height: 36px;
  }

  .cover .sample {
    top: 42cqw;
    width: 68%;
    left: 16%;
  }

  .people .sample {
    --offset: -33%;

    inset: 31cqw 0 0;
    width: 100%;
    height: auto;
  }
}

.detail {
  margin: auto;
  border-radius: var(--radius);
  background: var(--panel);
  color: var(--text);
  width: min(94vw, 984px);
  max-width: none;
  max-height: none;
  padding: 0;
  border: 0;
  overflow: hidden;
}

.detail::backdrop {
  background: #0f142180;
  backdrop-filter: blur(12px);
}

.close,
.controls button {
  display: grid;
  place-items: center;
  width: 42px;
  height: 42px;
  border-radius: 50%;
  background: var(--paper);
  color: var(--text);
}

.close:hover,
.controls button:hover {
  background: var(--edge);
}

.close {
  position: absolute;
  z-index: 1;
  right: 22px;
  top: 22px;
}

.body {
  display: grid;
  grid-template-columns: minmax(0, 0.7fr) 1.15fr;
  align-items: center;
  max-height: 90dvh;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 56px 7% 28px;
  gap: 26px 8%;
}

.copy {
  grid-area: 1 / 2;
}

.preview {
  width: min(100%, 259px);
  aspect-ratio: 1 / 2.05;
  border-radius: 16% / 8%;
  grid-area: 1 / 1;
  justify-self: center;
  cursor: zoom-in;
}

h3 {
  font-size: clamp(29px, 3vw, 40px);
  line-height: 1.24;
  letter-spacing: -0.04em;
  margin: 0 20px 30px 0;
  font-weight: 650;
}

dl {
  display: grid;
  gap: 22px;
}

dt {
  font-size: 18px;
  font-weight: 610;
  margin-bottom: 5px;
}

dd {
  color: var(--muted);
  font-size: 16px;
  line-height: 1.7;
}

.controls {
  grid-column: 1 / -1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 20px;
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}

@media (max-width: 740px) {
  .body {
    padding: 32px 7% 26px;
    gap: 28px;
    grid-template-columns: 1fr;
  }

  .close {
    top: 15px;
    right: 15px;
  }

  h3 {
    margin: 0 32px 22px 0;
    font-size: clamp(24px, 6vw, 32px);
  }

  .copy,
  .preview {
    grid-area: auto;
  }

  .preview {
    width: min(85%, 240px);
  }

  dt {
    font-size: 17px;
  }

  dd {
    font-size: 15px;
  }
}
</style>
