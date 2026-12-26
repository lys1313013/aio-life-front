<script setup lang="ts">
import type { CategoryVO } from '#/api/wardrobe';

import { computed, ref, watch } from 'vue';

import { CloseOutlined, SearchOutlined } from '@ant-design/icons-vue';
import { Button, Input } from 'ant-design-vue';

import { AppModal } from '#/components/app-modal';

import CategoryArt from '../categories/CategoryArt.vue';

const props = defineProps<{
  categories: CategoryVO[];
  selectedId?: string;
  selection?: string;
}>();
const emit = defineEmits<{ choose: [id: string]; close: [] }>();

const search = ref('');
const query = computed(() => search.value.trim().toLowerCase());
const flat = computed(() =>
  props.categories.every((root) => !root.children?.length),
);
const browsing = computed(
  () => !query.value && !flat.value && props.categories.length > 1,
);
const groups = computed(() =>
  props.categories.flatMap((root) => {
    const matches = root.name.toLowerCase().includes(query.value);
    const children = (root.children ?? []).flatMap((row) => {
      const path = `${root.name} / ${row.name}`;
      return matches || path.toLowerCase().includes(query.value)
        ? [{ row, path }]
        : [];
    });
    if (!matches && children.length === 0) return [];
    const heading = matches && !flat.value;
    return [
      {
        root,
        heading,
        options: flat.value ? [{ row: root, path: root.name }] : children,
      },
    ];
  }),
);

const list = ref<HTMLElement>();
const navigation = ref<HTMLElement>();
const current = ref(0);

function jump(index: number) {
  const area = list.value;
  const group = area?.querySelectorAll<HTMLElement>('[role="group"]')[index];
  if (area && group) area.scrollTop = group.offsetTop;
}

function syncNavigation() {
  const area = list.value;
  if (!area || !browsing.value) return;
  const sections = area.querySelectorAll<HTMLElement>('[role="group"]');
  let active = 0;
  for (const section of sections) {
    if (section.offsetTop > area.scrollTop + 1) break;
    active++;
  }
  current.value = Math.max(0, active - 1);
}

watch(
  current,
  (index) => {
    navigation.value?.children[index]?.scrollIntoView({ block: 'nearest' });
  },
  { flush: 'post' },
);

// 打开和退出搜索时定位已选项，搜索时从第一条结果开始。
watch(
  [list, groups],
  () => {
    const area = list.value;
    if (!area) return;
    area.scrollTop = 0;
    if (query.value) return;
    const selected = area.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (selected) {
      const group = selected.closest<HTMLElement>('[role="group"]');
      if (group && browsing.value) area.scrollTop = group.offsetTop;
      selected.scrollIntoView({ block: 'nearest' });
    }
    syncNavigation();
  },
  { flush: 'post' },
);
</script>

<template>
  <AppModal
    open
    title="选择衣物分类"
    :width="500"
    :footer="false"
    :submit-on-enter="false"
    :body-style="{ padding: '16px' }"
    @cancel="emit('close')"
  >
    <div class="mb-2 flex items-center gap-3">
      <strong class="text-base">分类</strong>
      <span
        class="min-w-0 flex-1 truncate text-muted-foreground"
        :title="selection"
      >
        {{ selection }}
      </span>
      <Button type="text" aria-label="关闭" @click="emit('close')">
        <template #icon><CloseOutlined /></template>
      </Button>
    </div>
    <Input
      v-model:value="search"
      aria-label="搜索分类"
      placeholder="搜索分类"
      allow-clear
    >
      <template #prefix><SearchOutlined /></template>
    </Input>
    <div
      class="picker-main mt-2 flex gap-2"
      :class="{ compact: flat && categories.length <= 4 }"
    >
      <nav
        v-if="browsing"
        ref="navigation"
        aria-label="衣物分类导航"
        class="w-[72px] shrink-0 overflow-y-auto overscroll-contain"
      >
        <button
          v-for="(root, index) in categories"
          :key="root.id"
          type="button"
          class="min-h-11 w-full break-all rounded-lg px-1 text-sm hover:text-primary"
          :aria-current="current === index"
          :class="
            current === index
              ? 'bg-primary/10 font-semibold text-primary'
              : 'text-muted-foreground'
          "
          @click="jump(index)"
        >
          {{ root.name }}
        </button>
      </nav>
      <div
        ref="list"
        class="choices relative min-w-0 flex-1 overflow-y-auto overscroll-contain"
        :class="{ browsing, flat }"
        @scroll="syncNavigation"
      >
        <div
          v-for="{ root, heading, options } in groups"
          :key="root.id"
          role="group"
          :aria-label="root.name"
          class="group-options"
        >
          <button
            v-if="heading"
            type="button"
            class="heading col-span-full flex min-h-11 items-center justify-between gap-1"
            :aria-label="root.name"
            :aria-pressed="selectedId === root.id"
            @click="emit('choose', root.id)"
          >
            <span
              class="flex min-h-8 items-center gap-1.5 break-all rounded-2xl border border-transparent px-2 text-left font-semibold"
            >
              <CategoryArt :row="root" class="size-5" />
              {{ root.name }}
            </span>
            <span
              v-if="options.length > 0"
              class="shrink-0 pr-1 text-xs text-muted-foreground"
              :class="{ invisible: selectedId === root.id }"
              >仅选此类</span
            >
          </button>
          <button
            v-for="{ row, path } in options"
            :key="row.id"
            type="button"
            class="choice flex items-center gap-1 break-all rounded-xl border border-transparent"
            :class="
              query || row.name.length > 8
                ? 'col-span-full min-h-[60px] px-3 text-left'
                : 'min-h-[78px] flex-col justify-center p-1 text-[13px]'
            "
            :aria-label="path"
            :aria-pressed="selectedId === row.id"
            @click="emit('choose', row.id)"
          >
            <CategoryArt :row="row" class="size-11" />
            <span>{{ query ? path : row.name }}</span>
          </button>
        </div>
        <p
          v-if="groups.length === 0"
          role="status"
          class="col-span-full py-6 text-center text-muted-foreground"
        >
          {{ categories.length > 0 ? '没有匹配的分类' : '暂无分类' }}
        </p>
      </div>
    </div>
  </AppModal>
</template>

<style scoped>
.picker-main {
  height: min(572px, 65dvh, 100dvh - 156px);
}

.picker-main.compact {
  height: min(160px, 100dvh - 156px);
}

.group-options,
.flat {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  align-content: start;
}

@media (max-width: 432px) {
  .browsing .group-options {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (max-width: 354px) {
  .browsing .group-options {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.group-options + .group-options {
  margin-top: 8px;
}

.flat .group-options {
  display: contents;
}

.browsing .group-options:last-child {
  min-height: 100%;
}

.choice:hover,
.heading:hover > span:first-child {
  background: hsl(var(--muted) / 60%);
}

.choice[aria-pressed='true'],
.heading[aria-pressed='true'] > span:first-child {
  color: hsl(var(--primary));
  border-color: currentColor;
}
</style>
