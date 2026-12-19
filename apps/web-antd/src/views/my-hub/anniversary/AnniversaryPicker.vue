<script setup lang="ts">
import { computed, ref } from 'vue';

import { VbenIcon } from '@vben/common-ui';

import { Input } from 'ant-design-vue';

import { anniversaryPicker } from '#/constants/anniversary';

import AnniversaryIcon from './AnniversaryIcon.vue';

defineProps<{ color: string; icon: string }>();
const emit = defineEmits<{ back: []; select: [icon: string] }>();
const query = ref('');
const tab = ref('常用');
const preview = ref('');
const grid = ref<HTMLElement>();
const batch = 60;
const limit = ref(batch);
const matches = computed(() =>
  anniversaryPicker.search(tab.value, query.value),
);
const visible = computed(() => matches.value.slice(0, limit.value));

function changeFilter(value: string, text = '') {
  tab.value = value;
  query.value = text;
  limit.value = batch;
  preview.value = '';
  if (grid.value) grid.value.scrollTop = 0;
}
function loadMore() {
  const el = grid.value;
  if (
    el &&
    limit.value < matches.value.length &&
    el.scrollHeight - el.clientHeight - el.scrollTop < 160
  )
    limit.value += batch;
}
</script>
<template>
  <div
    data-enter-submit="ignore"
    class="flex min-h-0 flex-col gap-3"
    aria-label="纪念日图标库"
  >
    <div class="flex items-center gap-2">
      <button
        class="inline-flex size-11 items-center justify-center rounded-xl hover:bg-accent"
        type="button"
        aria-label="返回编辑"
        @click="emit('back')"
      >
        <VbenIcon icon="lucide:arrow-left" class="size-5" />
      </button>
      <h3 class="m-0 flex-1 text-base font-semibold">选择图标</h3>
      <div
        class="flex h-12 w-16 items-center justify-center rounded-xl bg-gradient-to-br text-2xl"
        :class="color"
      >
        <AnniversaryIcon :icon="preview || icon" plate />
      </div>
    </div>
    <Input
      :value="query"
      allow-clear
      class="h-11 rounded-xl"
      placeholder="搜索全部图标，如 生日、旅行、猫"
      aria-label="搜索全部图标"
      @update:value="changeFilter('全部', $event)"
    >
      <template #prefix>
        <VbenIcon
          icon="lucide:search"
          class="mr-1 size-4 text-muted-foreground"
        />
      </template>
    </Input>
    <div
      class="picker-tabs flex shrink-0 gap-1 overflow-x-auto"
      aria-label="图标分类"
      role="group"
    >
      <button
        v-for="label in anniversaryPicker.tabs"
        :key="label"
        type="button"
        class="h-11 shrink-0 rounded-xl px-3 text-sm"
        :aria-pressed="tab === label"
        :class="
          tab === label
            ? 'bg-primary/10 text-primary'
            : 'text-muted-foreground hover:bg-accent'
        "
        @click="changeFilter(label)"
      >
        {{ label
        }}<span
          v-if="label === '常用' || label === '全部'"
          class="ml-1 text-xs"
          >{{
            label === '常用'
              ? anniversaryPicker.common.length
              : anniversaryPicker.total
          }}</span
        >
      </button>
    </div>
    <div
      ref="grid"
      class="picker-grid"
      @scroll="loadMore"
      @mouseleave="preview = ''"
    >
      <button
        v-for="option of visible"
        :key="option.icon"
        type="button"
        class="flex min-w-0 flex-col items-center justify-center gap-1 rounded-xl border border-solid py-2 text-[30px] leading-none transition-colors"
        :class="
          icon === option.icon
            ? 'border-primary/60 bg-primary/10 text-primary'
            : 'border-transparent hover:bg-accent'
        "
        :aria-label="option.label"
        :title="option.label"
        :aria-pressed="icon === option.icon"
        @mouseenter="preview = option.icon"
        @focus="preview = option.icon"
        @blur="preview = ''"
        @click="emit('select', option.icon)"
      >
        <AnniversaryIcon :icon="option.icon" />
        <span class="w-full truncate px-1 text-xs">{{ option.label }}</span>
      </button>
      <div
        v-if="visible.length === 0"
        class="col-span-full py-12 text-center text-sm text-muted-foreground"
      >
        没有匹配的图标
      </div>
    </div>
  </div>
</template>
<style scoped>
.picker-tabs {
  scrollbar-width: thin;
}

.picker-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(60px, 1fr));
  gap: 6px;
  align-content: start;
  height: min(440px, 52dvh);
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
}

@media (max-width: 420px) {
  .picker-grid {
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 4px;
  }
}
</style>
