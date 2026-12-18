<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { RouterLink } from 'vue-router';

import { ArrowUp, ChevronRight, Menu, Plus, X } from '@vben/icons';
import { usePreferences } from '@vben/preferences';

import {
  onKeyStroke,
  useEventListener,
  usePreferredReducedMotion,
} from '@vueuse/core';

import FeatureGuide from './FeatureGuide.vue';
import LifeHighlights from './LifeHighlights.vue';
import ProductHero from './ProductHero.vue';
import ReadingDemo from './ReadingDemo.vue';
import ScreenshotViewer from './ScreenshotViewer.vue';

defineOptions({ name: 'ProductIntro' });

const sections = [
  { id: 'overview', label: '产品概览' },
  { id: 'highlights', label: '功能亮点' },
  { id: 'experience', label: '使用示例' },
  { id: 'features', label: '功能一览' },
  { id: 'questions', label: '常见问题' },
];

const questions = [
  {
    title: '第一次用，从哪里开始？',
    answer:
      '从今天想记住的半小时开始。在「时迹」里选一段时间，标记为阅读、运动或休息。读书时可以关联书名，运动时可以记下每组做了多少次。到周末，切到周视图，看看这一周是怎么度过的。',
  },
  {
    title: '首页可以只保留我关心的内容吗？',
    answer:
      '可以。在首页卡片设置里选择要展示的内容，再长按拖动排序。你可以把常用的入口放进快捷导航，把惦记的待办、阅读目标和纪念日放在首页。',
  },
  {
    title: '电脑和手机上，要分别设置首页吗？',
    answer:
      '用同一个账号登录，首页卡片的开关和排序会同步。你可以在电脑上排好顺序，出门后用手机接着查看。不同设备会根据屏幕大小调整卡片布局。',
  },
  {
    title: '以前的书单、片单和账单能导入吗？',
    answer:
      '可以在阅读和观影页面导入豆瓣记录，在财务页面导入微信、支付宝账单。微信读书、扇贝、多邻国等需要先在「账号绑定」里连接对应账号。能看到的入口和内容取决于账号权限与服务开通情况。',
  },
  {
    title: '哪些内容可以单独上锁？',
    answer:
      '可以给支持加锁的菜单开启二级锁，打开时需要额外验证。闪念和笔记支持隐藏正文。需要保存账号密码时，还有单独用主密码解锁的密码库。',
  },
  {
    title: '想给自己的记录留一份副本，怎么做？',
    answer:
      '打开「个人中心」里的「数据导出」，勾选需要的内容，按提示完成验证并下载。可导出的范围、剩余次数和文件有效期都能在页面上查看。',
  },
];

const { isDark } = usePreferences();
const motion = usePreferredReducedMotion();
const viewer = ref<InstanceType<typeof ScreenshotViewer>>();
const scrolled = ref(false);
const menuOpen = ref(false);
const menuTrigger = ref<HTMLButtonElement>();
const active = ref('overview');

function goTo(id: string) {
  menuOpen.value = false;
  document.getElementById(id)?.scrollIntoView({
    behavior: motion.value === 'reduce' ? 'instant' : 'smooth',
  });
}

function closeMenu() {
  if (!menuOpen.value) return;
  menuOpen.value = false;
  menuTrigger.value?.focus();
}

function updateNavigation() {
  scrolled.value = window.scrollY > 12;
  const atEnd =
    window.innerHeight + window.scrollY >=
    document.documentElement.scrollHeight - 1;
  active.value = atEnd
    ? 'questions'
    : (sections.findLast(
        ({ id }) =>
          (document.getElementById(id)?.getBoundingClientRect().top ??
            Infinity) <=
          window.innerHeight * 0.35,
      )?.id ?? 'overview');
}

onMounted(updateNavigation);
onKeyStroke('Escape', closeMenu);
useEventListener(window, 'scroll', updateNavigation, { passive: true });
useEventListener(window, 'resize', () => {
  if (window.innerWidth > 800) menuOpen.value = false;
  updateNavigation();
});
</script>

<template>
  <main class="intro" :class="{ dark: isDark }">
    <header :class="{ solid: scrolled || menuOpen }">
      <div class="bar page-width">
        <button
          class="brand"
          aria-label="AIO Life 返回顶部"
          @click="goTo('overview')"
        >
          AIO Life
        </button>
        <RouterLink class="entry pill" to="/auth/login">登录 / 注册</RouterLink>
        <button
          ref="menuTrigger"
          class="menu"
          aria-controls="intro-menu"
          :aria-expanded="menuOpen"
          :aria-label="menuOpen ? '关闭导航' : '展开导航'"
          @click="menuOpen = !menuOpen"
        >
          <X v-if="menuOpen" :size="22" />
          <Menu v-else :size="22" />
        </button>
        <nav
          id="intro-menu"
          :class="{ open: menuOpen }"
          aria-label="介绍页导航"
        >
          <button
            v-for="item in sections"
            :key="item.id"
            :aria-current="active === item.id ? 'location' : undefined"
            @click="goTo(item.id)"
          >
            {{ item.label }}
          </button>
        </nav>
      </div>
    </header>
    <div @click="menuOpen = false" @focusin="menuOpen = false">
      <ProductHero id="overview" @preview="viewer?.open($event)" />
      <LifeHighlights
        id="highlights"
        class="section content-width"
        @preview="viewer?.open($event)"
      />
      <ReadingDemo
        id="experience"
        class="section content-width"
        @preview="viewer?.open($event)"
      />
      <FeatureGuide
        id="features"
        class="section content-width"
        @preview="viewer?.open($event)"
      />
      <section id="questions" class="section content-width questions">
        <h2>常见问题</h2>
        <div>
          <details v-for="item in questions" :key="item.title">
            <summary>
              {{ item.title }} <Plus aria-hidden="true" :size="22" />
            </summary>
            <p class="body-text">{{ item.answer }}</p>
          </details>
        </div>
      </section>
      <section class="ending">
        <h2><span>今天，</span><span>哪一刻值得记住？</span></h2>
        <RouterLink class="pill" to="/auth/login">
          开始记录 <ChevronRight :size="18" />
        </RouterLink>
      </section>
      <footer>
        <div class="page-width">
          <strong>AIO Life</strong>
          <RouterLink to="/auth/policy?kind=privacy">隐私政策</RouterLink>
          <RouterLink to="/auth/policy?kind=terms">服务条款</RouterLink>
          <button aria-label="返回顶部" @click="goTo('overview')">
            <ArrowUp :size="19" />
          </button>
        </div>
      </footer>
    </div>
    <ScreenshotViewer ref="viewer" />
  </main>
</template>

<style scoped>
:global(html:has(.intro dialog[open])) {
  overflow: hidden;
}

.intro {
  --paper: #f6f7f9;
  --panel: #fefefe;
  --text: #191a20;
  --muted: #626570;
  --accent: #2061d9;
  --edge: color-mix(in srgb, var(--text) 13%, transparent);
  --header: 68px;
  --radius: clamp(24px, 2.6vw, 40px);
  --space: clamp(76px, 8vw, 136px);

  color: var(--text);
  background: var(--paper);
  font-family:
    -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Microsoft YaHei',
    system-ui, sans-serif;
  text-wrap: pretty;
  -webkit-font-smoothing: antialiased;
}

.intro.dark {
  --paper: #0e0f13;
  --panel: #1b1c22;
  --text: #f1f2f7;
  --muted: #b2b4be;
  --accent: #81aeff;
}

.intro :deep(:where(button)),
.intro :deep(summary) {
  cursor: pointer;
}

.intro :deep(:focus-visible) {
  outline: 3px solid var(--accent);
  outline-offset: 4px;
}

.page-width {
  width: min(88%, 1416px);
  margin-inline: auto;
}

.content-width {
  width: min(86%, 1220px);
  margin-inline: auto;
}

header {
  position: fixed;
  inset: 0 0 auto;
  z-index: 5;
  transition:
    background-color 0.3s,
    box-shadow 0.3s;
}

header:not(.solid) {
  --text: #fdfdfc;
  --muted: #f8f9fce0;

  color: var(--text);
  text-shadow: 0 1px 10px #07132159;
}

header:not(.solid) .entry {
  background: #0917281f;
  color: inherit;
  border: 1px solid #fcfdff87;
  backdrop-filter: blur(16px);
}

header:not(.solid) .entry:hover {
  background: #fcfdff2b;
}

header.solid {
  backdrop-filter: saturate(160%) blur(22px);
  background: color-mix(in srgb, var(--panel) 85%, transparent);
  box-shadow: 0 1px var(--edge);
}

.bar,
nav,
.brand,
footer .page-width {
  display: flex;
  align-items: center;
}

.bar {
  height: var(--header);
  justify-content: space-between;
  position: relative;
}

.brand {
  gap: 8px;
  font:
    650 25px/1 system-ui,
    sans-serif;
  letter-spacing: -1px;
}

nav {
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
  gap: clamp(21px, 3.1vw, 54px);
  white-space: nowrap;
}

nav button {
  line-height: 44px;
  font-size: 14px;
  font-weight: 480;
  color: var(--muted);
  transition: color 0.2s;
}

nav button[aria-current],
nav button:hover {
  color: var(--text);
  font-weight: 600;
}

.menu {
  display: none;
}

.pill {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  border-radius: 100px;
  font-weight: 520;
  transition:
    filter 0.2s,
    transform 0.25s;
  color: var(--panel);
  background: var(--text);
}

.pill:hover {
  transform: translateY(-2px);
  filter: brightness(1.25);
}

.entry {
  order: 1;
  height: 39px;
  padding: 0 20px;
  font-size: 14px;
}

.section {
  padding-top: var(--space);
  scroll-margin-top: calc(var(--header) - var(--space) * 0.55);
}

.intro :deep(h2) {
  font-size: clamp(34px, 4vw, 60px);
  line-height: 1.23;
  font-weight: 650;
  letter-spacing: -0.045em;
  text-wrap: balance;
}

.intro :deep(h2 span) {
  display: inline-block;
}

.intro :deep(.eyebrow) {
  font-size: clamp(15px, 1.3vw, 20px);
  font-weight: 580;
  color: var(--muted);
  margin-bottom: 14px;
}

.intro :deep(.body-text) {
  font-size: clamp(16px, 1.25vw, 19px);
  color: var(--muted);
  line-height: 1.8;
}

.questions {
  display: grid;
  grid-template-columns: 1fr 2fr;
  gap: 32px;
  padding-bottom: var(--space);
}

.questions h2 {
  margin-top: 10px;
  font-size: clamp(32px, 3.25vw, 46px);
}

summary {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 18px;
  padding-block: 25px;
  font-weight: 560;
  font-size: clamp(17px, 1.45vw, 22px);
  list-style: none;
}

summary::-webkit-details-marker {
  display: none;
}

summary svg {
  flex-shrink: 0;
  transition: transform 0.25s;
}

details[open] svg {
  transform: rotate(45deg);
}

details {
  border-bottom: 1px solid var(--edge);
}

details p {
  padding: 0 40px 24px 0;
}

.ending {
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: flex-start;
  min-height: clamp(400px, 36vw, 740px);
  background:
    linear-gradient(90deg, #0a111cb5, #0b14204a 50%, transparent 85%),
    url('./images/moment-sunset.webp') 72% 58% / cover;
  padding: var(--space) max(7vw, (100% - 1360px) / 2);
  color: #fbfbfc;
}

.ending a {
  color: #131d21;
  background: #fbfbfc;
  margin-top: 30px;
  height: 46px;
  padding: 0 19px 0 24px;
  font-size: 16px;
}

footer .page-width {
  gap: 22px;
  padding: 28px 0;
  font-size: 13px;
}

footer strong {
  font: 670 20px system-ui;
  margin-right: auto;
  letter-spacing: -0.04em;
}

footer a {
  color: inherit;
}

footer button {
  display: grid;
  place-items: center;
  width: 42px;
  height: 42px;
  border-radius: 50%;
  background: var(--edge);
}

footer a:hover,
summary:hover {
  color: var(--accent);
}

@media (max-width: 1000px) {
  .intro {
    --header: 62px;
  }

  .page-width,
  .content-width {
    width: 90%;
  }

  .brand {
    font-size: 21px;
    gap: 6px;
  }

  .entry {
    padding: 0 16px;
    font-size: 13px;
  }

  nav button {
    font-size: 13px;
  }

  .questions {
    grid-template-columns: 1fr;
    gap: 12px;
  }
}

@media (max-width: 800px) {
  .intro {
    --header: 58px;
    --space: 68px;
  }

  .entry {
    margin-left: auto;
    height: 34px;
  }

  .menu {
    order: 2;
    display: grid;
    place-items: center;
    width: 40px;
    height: 44px;
    margin-right: -8px;
    margin-left: 6px;
  }

  nav {
    display: none;
  }

  nav.open {
    max-height: calc(100dvh - var(--header));
    overflow: auto;
    overscroll-behavior: contain;
    display: grid;
    inset: 100% auto auto 50%;
    width: 100vw;
    background: var(--panel);
    gap: 4px;
    padding: 10px 0 24px;
    box-shadow: 0 15px 20px #132f3812;
  }

  summary {
    font-size: 16px;
    padding-block: 19px;
  }

  details p {
    padding-right: 16px;
  }

  footer .page-width {
    gap: 14px;
    font-size: 12px;
  }

  footer strong {
    font-size: 17px;
  }

  .intro :deep(.body-text) {
    font-size: 15px;
  }
}

@media (max-width: 800px) {
  .ending {
    justify-content: flex-start;
    min-height: clamp(510px, 118vw, 650px);
    background-position:
      center,
      72% center;
    background-image:
      linear-gradient(165deg, #090f1cd6, transparent 65%),
      url('./images/moment-sunset.webp');
    padding-inline: 6vw;
  }

  .ending span {
    display: block;
  }

  .ending h2 {
    font-size: clamp(30px, 8.5vw, 50px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .intro :deep(*) {
    animation: none !important;
    transition: none !important;
  }
}
</style>
