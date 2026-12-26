<script setup lang="ts">
import type { WardrobeCategorySaveReq } from '#/api/payload';
import type { CategoryVO } from '#/api/wardrobe';

import { computed, onBeforeUnmount, onMounted, ref } from 'vue';

import {
  DeleteOutlined,
  DownOutlined,
  EditOutlined,
  PlusOutlined,
  ReloadOutlined,
  RightOutlined,
  SearchOutlined,
} from '@ant-design/icons-vue';
import { useElementSize } from '@vueuse/core';
import { Button, Empty, Input, Popconfirm, Tooltip } from 'ant-design-vue';

import { deleteCategory, getCategories } from '#/api/wardrobe';
import GlobalFloatBtn from '#/components/global-float-btn/index.vue';

import { applyCategoryChange } from './category-edit';
import CategoryArt from './CategoryArt.vue';
import CategoryEditor from './CategoryEditor.vue';

const container = ref<HTMLElement>();
const { width } = useElementSize(container);
const roots = ref<CategoryVO[]>([]);
const expanded = ref(new Set<string>());
const deleting = ref(new Set<string>());
const editor = ref<{ original?: CategoryVO; parentId: string }>();
const query = ref('');
const loading = ref(true);
const loaded = ref(false);
const failed = ref(false);
let revision = 0;
let disposed = false;

const parents = computed(() =>
  roots.value.filter((root) => !deleting.value.has(root.id)),
);
// 两列分别布局，展开一组时另一列的位置保持不变。
const columns = computed(() => {
  const keyword = query.value.trim().toLowerCase();
  const groups = roots.value.flatMap((root) => {
    const match = root.name.toLowerCase().includes(keyword);
    const children = match
      ? root.children
      : root.children.filter((row) => row.name.toLowerCase().includes(keyword));
    if (!match && children.length === 0) return [];
    const open = expanded.value.has(root.id);
    return [{ root, open, entries: open ? [root, ...children] : [root], children }];
  });
  if (groups.length === 0) return [];
  if (width.value < 700) return [groups];
  return [groups.filter((_, i) => i % 2 === 0), groups.filter((_, i) => i % 2 === 1)];
});

async function load() {
  const version = ++revision;
  loading.value = true;
  failed.value = false;
  try {
    const data = await getCategories();
    if (version !== revision) return;
    // 服务端会将缺失上级的记录提升到根层，按实际返回的树展示。
    roots.value = data.map((root) => ({ ...root, parentId: null }));
    loaded.value = true;
  } catch {
    if (version === revision) failed.value = true;
  } finally {
    if (version === revision) loading.value = false;
  }
}

function openEditor(original?: CategoryVO, parentId = '') {
  if (original && deleting.value.has(original.id)) return;
  if (deleting.value.has(parentId)) return;
  editor.value = { original, parentId: original?.parentId ?? parentId };
}

function view(row: CategoryVO) {
  if (row.parentId) return openEditor(row);
  if (expanded.value.has(row.id)) expanded.value.delete(row.id);
  else expanded.value.add(row.id);
}

function saved(changes: WardrobeCategorySaveReq) {
  if (disposed) return;
  const original = editor.value?.original;
  editor.value = undefined;
  if (!original || !applyCategoryChange(roots.value, original, changes)) {
    // 创建响应没有 ID，需重新读取分类树。
    void load();
    return;
  }
  if (changes.parentId) expanded.value.delete(original.id);
  // 正在刷新的旧结果不能覆盖本次写入。
  if (loading.value) void load();
}

async function remove(row: CategoryVO) {
  if (row.preset || row.children.length > 0 || deleting.value.has(row.id)) return;
  deleting.value.add(row.id);
  try {
    await deleteCategory(row.id);
    if (disposed) return;
    expanded.value.delete(row.id);
    if (!applyCategoryChange(roots.value, row) || loading.value) void load();
  } catch {
    // 请求客户端提示关联衣物等错误，保留原行。
  } finally {
    deleting.value.delete(row.id);
  }
}

onMounted(load);
onBeforeUnmount(() => {
  disposed = true;
  revision++;
});
</script>

<template>
  <section ref="container" aria-label="衣橱分类" class="min-w-0 pb-20">
    <header class="mb-3 flex items-center gap-2">
      <Input
        v-model:value="query"
        allow-clear
        placeholder="搜索分类"
        aria-label="搜索衣橱分类"
        class="max-w-sm"
      >
        <template #prefix><SearchOutlined class="text-muted-foreground" /></template>
      </Input>
      <Button
        type="text"
        :aria-label="failed ? '重试加载衣橱分类' : '刷新衣橱分类'"
        :loading="loading"
        :danger="failed"
        @click="load"
      >
        <template #icon><ReloadOutlined /></template>
      </Button>
    </header>
    <div
      v-if="!loaded && loading"
      class="grid gap-3"
      :class="width >= 700 ? 'grid-cols-2' : 'grid-cols-1'"
      role="status"
      aria-label="正在加载衣橱分类"
    >
      <div v-for="n in (width >= 700 ? 8 : 4)" :key="n" class="category-card">
        <div class="flex min-h-[60px] items-center gap-2">
          <span class="size-11 animate-pulse rounded-xl bg-muted"></span>
          <div class="h-5 w-1/3 animate-pulse rounded bg-muted"></div>
        </div>
        <div class="ml-[52px] flex min-h-11 flex-wrap gap-2">
          <span v-for="tag in 4" :key="tag" class="h-8 w-11 animate-pulse rounded-lg bg-muted"></span>
        </div>
      </div>
    </div>
    <div v-else-if="!loaded" class="grid min-h-36 place-items-center">
      <Button @click="load">重试加载</Button>
    </div>
    <Empty v-else-if="columns.length === 0" :description="query.trim() ? '没有匹配的分类' : '暂无分类'" />
    <div v-else class="flex items-start gap-3">
      <div v-for="(column, i) in columns" :key="i" class="min-w-0 flex-1 space-y-3">
        <section
          v-for="{ root, open, entries, children } in column"
          :key="root.id"
          class="category-card"
          :aria-label="root.name"
        >
          <div
            v-for="row in entries"
            :key="row.id"
            class="flex items-center gap-1"
            :class="row.parentId ? 'ml-[52px] min-h-12' : 'min-h-[60px]'"
          >
            <button
              type="button"
              class="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-lg text-left hover:text-primary"
              :aria-label="`查看分类${row.name}`"
              :aria-expanded="row.parentId ? undefined : open"
              :disabled="deleting.has(row.id)"
              @click="view(row)"
            >
              <CategoryArt :row="row" :class="row.parentId ? 'size-8' : 'size-11'" />
              <span class="min-w-0 flex-1 break-all" :class="{ 'text-base font-semibold': !row.parentId }">
                {{ row.name }}
              </span>
              <DownOutlined v-if="!row.parentId" class="text-xs text-muted-foreground" :class="{ 'rotate-180': open }" />
              <RightOutlined v-else-if="row.preset" class="text-xs text-muted-foreground" />
            </button>
            <template v-if="!row.preset">
              <Button type="text" :disabled="deleting.has(row.id)" :aria-label="`编辑分类${row.name}`" @click="openEditor(row)">
                <template #icon><EditOutlined /></template>
              </Button>
              <Tooltip v-if="row.children.length > 0" title="请先移动或删除子分类">
                <span tabindex="0" aria-label="请先移动或删除子分类">
                  <Button type="text" disabled :aria-label="`删除分类${row.name}`">
                    <template #icon><DeleteOutlined /></template>
                  </Button>
                </span>
              </Tooltip>
              <Popconfirm
                v-else
                :title="`删除分类「${row.name}」？`"
                :disabled="deleting.has(row.id)"
                ok-text="删除"
                cancel-text="取消"
                placement="topRight"
                @confirm="remove(row)"
              >
                <Button type="text" danger :loading="deleting.has(row.id)" :aria-label="`删除分类${row.name}`">
                  <template #icon><DeleteOutlined /></template>
                </Button>
              </Popconfirm>
            </template>
          </div>
          <button
            v-if="open"
            type="button"
            class="ml-[52px] flex min-h-12 items-center gap-2 font-medium text-primary"
            :disabled="deleting.has(root.id)"
            :aria-label="`为${root.name}新增子分类`"
            @click="openEditor(undefined, root.id)"
          >
            <PlusOutlined />新增子分类
          </button>
          <div v-else-if="children.length > 0" class="flex flex-wrap gap-x-2" :class="{ 'ml-[52px]': root.icon || root.preset }">
            <button
              v-for="child in children"
              :key="child.id"
              type="button"
              class="min-h-11 min-w-11 max-w-full pb-2"
              :aria-label="`查看分类${child.name}`"
              :disabled="deleting.has(child.id)"
              @click="openEditor(child)"
            >
              <span class="block break-all rounded-lg bg-muted px-2 py-1 text-sm hover:text-primary">{{ child.name }}</span>
            </button>
          </div>
        </section>
      </div>
    </div>
    <GlobalFloatBtn v-if="loaded && !editor" aria-label="新增衣橱分类" @click="openEditor()" />
    <CategoryEditor
      v-if="editor"
      v-bind="editor"
      :parents="parents"
      @close="editor = undefined"
      @saved="saved"
    />
  </section>
</template>

<style scoped>
.category-card {
  padding: 4px 12px;
  background: hsl(var(--card));
  box-shadow: 0 1px 5px hsl(var(--foreground) / 8%);
  border-radius: 16px;
}
</style>
