<script
  setup
  lang="ts"
  generic="
    T extends {
      id: null | string;
      name: null | string;
      isPinned?: null | number;
      fileId?: null | string;
    }
  "
>
import type { OrderResource } from '#/api/core/item-order';
import type { PageResult } from '#/api/pagination';

import {
  computed,
  onDeactivated,
  onUnmounted,
  ref,
  shallowRef,
  watch,
} from 'vue';

import { useSortable } from '@vben/hooks';

import {
  ArrowDownOutlined,
  ArrowUpOutlined,
  HolderOutlined,
  OrderedListOutlined,
  PushpinFilled,
} from '@ant-design/icons-vue';
import { Button } from 'ant-design-vue';

import { moveItem, orderedItems } from '#/api/core/item-order';
import { AppModal } from '#/components/app-modal';
import AuthImage from '#/components/AuthImage.vue';

const props = defineProps<{
  disabled?: boolean;
  items: T[];
  label: string;
  loadPage?: (page: number) => Promise<PageResult<T>>;
  page?: number;
  pageSize?: number;
  resource: OrderResource;
  temporarySort?: boolean;
  total?: number;
}>();
const emit = defineEmits<{ ordered: [pageItems: T[], ids: string[]] }>();
const open = ref(false);
const container = ref<HTMLElement>();
const rows = shallowRef<T[]>([]);
const first = ref(1);
const last = ref(1);
const more = ref(false);
const failedPage = ref(0);
const loadingPage = ref(0);
const saving = ref('');
const blocked = computed(
  () => !!saving.value || loadingPage.value > 0 || props.disabled,
);
let revision = 0;

function show() {
  revision++;
  rows.value = [...props.items];
  first.value = last.value = props.page ?? 1;
  more.value =
    !!props.loadPage && last.value * (props.pageSize ?? 0) < (props.total ?? 0);
  failedPage.value = 0;
  open.value = true;
}

function close() {
  revision++;
  open.value = false;
  loadingPage.value = 0;
  saving.value = '';
}
onDeactivated(close);
onUnmounted(close);

async function expand(page: number) {
  if (blocked.value || !props.loadPage) return;
  const current = revision;
  loadingPage.value = page;
  failedPage.value = 0;
  try {
    const result = await props.loadPage(page);
    if (current !== revision) return;
    const existing = new Set(rows.value.map((row) => row.id));
    const added = result.items.filter((row) => !existing.has(row.id));
    if (page < first.value) {
      rows.value = [...added, ...rows.value];
      first.value = page;
    } else {
      rows.value = [...rows.value, ...added];
      last.value = page;
      more.value =
        result.total === null
          ? result.items.length > 0
          : page * (props.pageSize ?? 0) < result.total;
    }
  } catch {
    if (current === revision) failedPage.value = page;
  } finally {
    if (current === revision) loadingPage.value = 0;
  }
}

function sameGroup(from: number, to: number) {
  const a = rows.value[from];
  const b = rows.value[to];
  return !!a?.id && !!b?.id && (a.isPinned === 1) === (b.isPinned === 1);
}
async function move(from: number, to: number) {
  if (blocked.value || from === to || !sameGroup(from, to)) return;
  const before = rows.value;
  const item = before[from]!;
  const target = before[to]!;
  if (!item.id || !target.id) return;
  const current = revision;
  saving.value = item.id;
  const preview = [...before];
  preview.splice(from, 1);
  preview.splice(to, 0, item);
  rows.value = preview;
  try {
    const ids = await moveItem(props.resource, {
      id: item.id,
      targetId: target.id,
      after: to > from,
    });
    if (current !== revision) return;
    rows.value = orderedItems(before, ids);
    const offset = ((props.page ?? 1) - first.value) * (props.pageSize ?? 0);
    emit('ordered', rows.value.slice(offset, offset + props.items.length), ids);
  } catch {
    if (current === revision) rows.value = before;
  } finally {
    if (current === revision) saving.value = '';
  }
}

watch(
  container,
  async (el, _, onCleanup) => {
    if (!el) return;
    let active = true;
    let dispose: (() => void) | undefined;
    onCleanup(() => {
      active = false;
      dispose?.();
    });
    let dragged: T[] | undefined;
    const sortable = await useSortable(el, {
      draggable: '[data-order-item]',
      handle: '.order-handle',
      delay: 0,
      ghostClass: 'opacity-40',
      animation: window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 0
        : 150,
      onStart() {
        dragged = rows.value;
      },
      onMove({ dragged, related }) {
        return dragged.dataset.pin === related.dataset.pin;
      },
      onEnd({ oldIndex, newIndex, item }) {
        if (oldIndex === undefined || newIndex === undefined || !active) return;
        // 将 Sortable 的直接 DOM 修改复位，再由 Vue 按字符串 key 换序。
        item.remove();
        el.insertBefore(item, el.children[oldIndex] ?? null);
        if (dragged === rows.value) void move(oldIndex, newIndex);
      },
    }).initializeSortable();
    if (!active) {
      sortable.destroy();
      return;
    }
    const stop = watch(
      blocked,
      (value) => sortable.option('disabled', !!value),
      { immediate: true },
    );
    dispose = () => {
      stop();
      sortable.destroy();
    };
  },
  { flush: 'post' },
);
</script>

<template>
  <Button
    :aria-label="`调整${label}顺序`"
    :title="temporarySort ? '请先取消价格或喜爱度排序' : '拖动调整顺序'"
    :disabled="disabled || temporarySort || (total ?? items.length) < 2"
    @click="show"
  >
    <template #icon><OrderedListOutlined /></template>
    调整顺序
  </Button>
  <AppModal
    v-if="open"
    :open="open"
    @cancel="close"
    :title="`调整${label}顺序`"
    :width="480"
    :footer="null"
    :busy="!!saving"
    :submit-on-enter="false"
  >
    <p class="mb-3 text-sm text-muted-foreground">
      拖动后自动保存。<span v-if="rows.some((row) => row.isPinned === 1)"
        >已固定项单独排序。</span
      >
    </p>
    <Button
      v-if="first > 1"
      block
      type="text"
      :loading="loadingPage === first - 1"
      :disabled="blocked"
      @click="expand(first - 1)"
    >
      {{ failedPage === first - 1 ? '重试上一页' : '加载上一页' }}
    </Button>
    <div
      ref="container"
      role="list"
      aria-label="调整顺序"
      :aria-busy="!!saving"
    >
      <div
        v-for="(row, index) in rows"
        :key="row.id!"
        role="listitem"
        data-order-item
        :data-pin="row.isPinned === 1"
        :class="{ 'bg-primary/10': saving === row.id }"
        class="flex min-h-14 items-center gap-2 rounded-lg text-card-foreground hover:bg-muted"
      >
        <button
          type="button"
          :aria-label="`拖动排序：${row.name}`"
          :aria-disabled="!!blocked"
          class="order-handle flex min-h-11 min-w-0 flex-1 cursor-grab touch-none items-center gap-2 rounded-lg px-2 text-left focus-visible:outline-primary active:cursor-grabbing"
          @keydown.up.stop.prevent="move(index, index - 1)"
          @keydown.down.stop.prevent="move(index, index + 1)"
        >
          <HolderOutlined class="text-lg text-muted-foreground" />
          <slot name="cover" :row="row">
            <AuthImage
              v-if="row.fileId"
              :file-id="row.fileId"
              alt=""
              class="size-9 shrink-0 rounded-md object-cover"
            />
          </slot>
          <span class="min-w-0">
            <span class="block truncate text-sm" :title="row.name ?? ''">{{
              row.name
            }}</span>
            <span class="block truncate text-xs text-muted-foreground"
              ><slot :row="row"></slot
            ></span>
          </span>
          <PushpinFilled
            v-if="row.isPinned === 1"
            class="text-primary"
            aria-label="已固定"
          />
        </button>
        <div class="flex shrink-0">
          <Button
            type="text"
            :aria-label="`上移：${row.name}`"
            :disabled="blocked || !sameGroup(index, index - 1)"
            @click="move(index, index - 1)"
          >
            <template #icon><ArrowUpOutlined /></template>
          </Button>
          <Button
            type="text"
            :aria-label="`下移：${row.name}`"
            :disabled="blocked || !sameGroup(index, index + 1)"
            @click="move(index, index + 1)"
          >
            <template #icon><ArrowDownOutlined /></template>
          </Button>
        </div>
      </div>
    </div>
    <Button
      v-if="more"
      block
      type="text"
      :loading="loadingPage === last + 1"
      :disabled="blocked"
      @click="expand(last + 1)"
    >
      {{ failedPage === last + 1 ? '重试下一页' : '加载下一页' }}
    </Button>
  </AppModal>
</template>
