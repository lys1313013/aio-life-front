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
import type { OrderResource, OrderResult } from '#/api/core/item-order';
import type { PageResult } from '#/api/pagination';

import {
  computed,
  onDeactivated,
  onUnmounted,
  ref,
  shallowRef,
  useId,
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

import { moveItem, orderedItems, planMove } from '#/api/core/item-order';
import { AppModal } from '#/components/app-modal';
import AuthImage from '#/components/AuthImage.vue';

const props = defineProps<{
  disabled?: boolean;
  items: T[];
  label: string;
  lastPage?: number;
  loadPage?: (page: number) => Promise<PageResult<T>>;
  page?: number;
  pageSize?: number;
  resource: OrderResource;
  temporarySort?: boolean;
  total?: number;
}>();
const emit = defineEmits<{ ordered: [pageItems: T[], result: OrderResult] }>();
const open = ref(false);
const container = ref<HTMLElement>();
const rows = shallowRef<T[]>([]);
const groupName = useId();
const supportsPin = computed(
  () => !['/household/items', '/wardrobe/outfits'].includes(props.resource),
);
const pinnedCount = computed(
  () => rows.value.filter((row) => row.isPinned === 1).length,
);
const groups = computed(() => {
  const split = pinnedCount.value;
  if (!supportsPin.value)
    return [{ title: '', pinned: 0, start: 0, items: rows.value }];
  return [
    { title: '已固定', pinned: 1, start: 0, items: rows.value.slice(0, split) },
    {
      title: '未固定',
      pinned: 0,
      start: split,
      items: rows.value.slice(split),
    },
  ];
});
const overPin = ref<number>();
const dragState = ref<'failed' | 'loading' | 'ready'>('loading');
const hint = computed(() => {
  if (dragState.value === 'loading') return '正在加载拖动功能，可用箭头微调';
  if (dragState.value === 'failed') return '拖动功能加载失败，请用箭头微调';
  return supportsPin.value
    ? '跨组可固定或取消固定，松开自动保存'
    : '拖动后自动保存';
});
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
  first.value = props.page ?? 1;
  // 逐页追加的列表可能已经加载了多页，继续从末页向后读。
  last.value = props.lastPage ?? first.value;
  more.value =
    !!props.loadPage && last.value * (props.pageSize ?? 0) < (props.total ?? 0);
  failedPage.value = 0;
  dragState.value = 'loading';
  open.value = true;
}

function close() {
  revision++;
  open.value = false;
  overPin.value = undefined;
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

function changesGroup(index: number, direction: number) {
  return (
    supportsPin.value && index === pinnedCount.value - (direction > 0 ? 1 : 0)
  );
}

function stepLabel(index: number, direction: number) {
  if (changesGroup(index, direction))
    return direction < 0 ? '固定到首页' : '取消固定';
  return direction < 0 ? '上移' : '下移';
}

function step(index: number, direction: number) {
  if (changesGroup(index, direction))
    return move(index, index, direction < 0 ? 1 : 0);
  return move(index, index + direction, rows.value[index]?.isPinned ?? 0);
}

async function move(from: number, to: number, pinned: number) {
  if (blocked.value) return;
  const current = revision;
  const source = rows.value[from];
  if (!source?.id) return;

  // 空组可能在已加载页之外。补齐到分界处，避免移动后当前页漏行或出现重复。
  if (
    supportsPin.value &&
    props.loadPage &&
    (source.isPinned ?? 0) !== pinned
  ) {
    while (
      pinned === 1
        ? pinnedCount.value === 0 && first.value > 1
        : pinnedCount.value === rows.value.length && more.value
    ) {
      await expand(pinned ? first.value - 1 : last.value + 1);
      if (current !== revision || failedPage.value || blocked.value) return;
      from = rows.value.indexOf(source);
      to = pinnedCount.value - (pinned ? 0 : 1);
    }
  }

  const before = rows.value;
  const plan = planMove(
    before,
    from,
    to,
    supportsPin.value ? pinned : undefined,
  );
  if (!plan) return;
  saving.value = source.id;
  rows.value = plan.preview;
  try {
    const result = await moveItem(props.resource, plan.move, plan.pinChanged);
    if (current !== revision) return;
    rows.value = orderedItems(before, result);
    const offset = ((props.page ?? 1) - first.value) * (props.pageSize ?? 0);
    emit(
      'ordered',
      rows.value.slice(offset, offset + props.items.length),
      result,
    );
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
    const disposers: (() => void)[] = [];
    onCleanup(() => {
      active = false;
      disposers.forEach((dispose) => dispose());
    });
    let dragged: T[] | undefined;
    for (const list of el.querySelectorAll<HTMLElement>('[data-order-group]')) {
      const sortable = await useSortable(list, {
        group: groupName,
        disabled: true,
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
        onMove({ from, to }) {
          overPin.value =
            from === to ? undefined : Number(to.dataset.orderGroup);
        },
        onEnd({ oldIndex, newDraggableIndex, item, from, to }) {
          overPin.value = undefined;
          if (oldIndex === undefined || !active) return;
          // 将 Sortable 的直接 DOM 修改复位，再由 Vue 按字符串 key 换序。
          item.remove();
          from.insertBefore(item, from.children[oldIndex] ?? null);
          if (dragged !== rows.value || newDraggableIndex == null) return;
          const source = rows.value.findIndex(
            (row) => row.id === item.dataset.orderItem,
          );
          const pinned = Number(to.dataset.orderGroup);
          const start = pinned
            ? 0
            : pinnedCount.value - (source < pinnedCount.value ? 1 : 0);
          void move(source, start + newDraggableIndex, pinned);
        },
      })
        .initializeSortable()
        .catch(() => null);
      if (!sortable) {
        if (active) dragState.value = 'failed';
        return;
      }
      if (!active) {
        sortable.destroy();
        return;
      }
      const stop = watch(
        [blocked, dragState],
        ([busy, state]) =>
          sortable.option('disabled', !!busy || state !== 'ready'),
        { immediate: true },
      );
      disposers.push(() => {
        stop();
        sortable.destroy();
      });
    }
    // 异步加载完所有分组才能接收拖动，避免首次打开时漏掉第一个手势。
    dragState.value = 'ready';
  },
  { flush: 'post' },
);
</script>

<template>
  <Button
    :aria-label="`调整${label}顺序`"
    :title="temporarySort ? '请先恢复列表顺序' : '拖动调整顺序'"
    :disabled="
      disabled ||
      temporarySort ||
      (total ?? items.length) < (supportsPin ? 1 : 2)
    "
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
    <p class="mb-3 text-sm text-muted-foreground" aria-live="polite">
      {{ hint }}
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
      <div v-for="group in groups" :key="group.pinned" class="mb-2">
        <div
          v-if="supportsPin"
          class="mb-1 flex h-8 items-center gap-2 px-2 text-xs font-medium text-muted-foreground"
        >
          <PushpinFilled v-if="group.pinned" class="text-primary" />
          <span>{{ group.title }}</span>
          <span class="h-px flex-1 bg-border"></span>
          <span v-if="overPin === group.pinned" class="text-primary">
            {{ group.pinned ? '松开即可固定到首页' : '松开即可取消固定' }}
          </span>
        </div>
        <div
          :data-order-group="group.pinned"
          :data-empty="group.pinned ? '拖到这里固定到首页' : '拖到这里取消固定'"
          class="order-group min-h-14 rounded-lg text-muted-foreground"
          :class="{ 'bg-primary/5': overPin === group.pinned }"
        >
          <div
            v-for="(row, index) in group.items"
            :key="row.id!"
            role="listitem"
            :data-order-item="row.id"
            :class="{ 'bg-primary/10': saving === row.id }"
            class="flex min-h-14 items-center gap-2 rounded-lg text-card-foreground hover:bg-muted"
          >
            <button
              type="button"
              :aria-label="`拖动排序：${row.name}`"
              :disabled="dragState !== 'ready'"
              :aria-disabled="!!blocked || dragState !== 'ready'"
              class="order-handle flex min-h-11 min-w-0 flex-1 cursor-grab touch-none items-center gap-2 rounded-lg px-2 text-left focus-visible:outline-primary active:cursor-grabbing disabled:cursor-default"
              @keydown.up.stop.prevent="step(group.start + index, -1)"
              @keydown.down.stop.prevent="step(group.start + index, 1)"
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
            </button>
            <div class="flex shrink-0">
              <Button
                type="text"
                :aria-label="`${stepLabel(group.start + index, -1)}：${row.name}`"
                :title="stepLabel(group.start + index, -1)"
                :disabled="
                  blocked || (group.start + index === 0 && !changesGroup(0, -1))
                "
                @click="step(group.start + index, -1)"
              >
                <template #icon><ArrowUpOutlined /></template>
              </Button>
              <Button
                type="text"
                :aria-label="`${stepLabel(group.start + index, 1)}：${row.name}`"
                :title="stepLabel(group.start + index, 1)"
                :disabled="
                  blocked ||
                  (group.start + index === rows.length - 1 &&
                    !changesGroup(group.start + index, 1))
                "
                @click="step(group.start + index, 1)"
              >
                <template #icon><ArrowDownOutlined /></template>
              </Button>
            </div>
          </div>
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

<style scoped>
.order-group:empty {
  display: grid;
  place-items: center;
  border: 1px dashed hsl(var(--border));
}

.order-group:empty::before {
  font-size: 0.875rem;
  content: attr(data-empty);
}
</style>
