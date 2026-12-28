<script setup lang="ts">
import type { Memo } from '#/api/core/memo';

import { computed, onMounted, onUnmounted, ref } from 'vue';

import {
  DeleteOutlined,
  EyeInvisibleOutlined,
  EyeOutlined,
  PlusOutlined,
  StarFilled,
  StarOutlined,
} from '@ant-design/icons-vue';
import { useIntersectionObserver } from '@vueuse/core';
import {
  Button,
  Card,
  Empty,
  message,
  Popconfirm,
  Tooltip,
} from 'ant-design-vue';
import { formatDistanceToNow } from 'date-fns';
import { zhCN } from 'date-fns/locale';

import {
  deleteMemoApi,
  getMemoApi,
  getMemoPageApi,
  updateMemoApi,
} from '#/api/core/memo';
import CardBlock from '#/components/CardBlock.vue';
import ContentLoading from '#/components/ContentLoading.vue';
import GlobalFloatBtn from '#/components/global-float-btn/index.vue';
import { cardBlocks } from '#/utils/card-blocks';

import MemoEditorModal from './MemoEditorModal.vue';

const memos = ref<Memo[]>([]);
const loading = ref(false);
const pendingMemoIds = ref(new Set<string>());
type MemoToggleField = 'favorite' | 'hiddenContent';
const syncErrors = ref(new Set<string>());
// 只跟踪当前请求期间的编辑和删除，避免页面常驻时无限保留历史 ID。
let reading:
  | undefined
  | { deleted: Set<string>; edited: Set<string>; head: boolean };
const modalOpen = ref(false);
const editingMemo = ref<Memo>();

const pageSize = 24;
const hasMore = ref(false);
const failed = ref(false);
const sentinel = ref<HTMLElement>();
let nextPage = 1;
let retryHead = false;

async function fetchMemos(head = false) {
  if (loading.value && !head) return;
  const request = {
    head,
    edited: new Set<string>(),
    deleted: new Set<string>(),
  };
  reading = request;
  const page = head ? 1 : nextPage;
  loading.value = true;
  failed.value = false;
  try {
    const result = await getMemoPageApi(page, pageSize);
    if (request !== reading) return;
    // 新增只取第一页，编辑中的正文、乐观开关和已加载的后页都以本地记录为准。
    const existing = new Map(memos.value.map((item) => [item.id, item]));
    const merged = head ? new Map<string, Memo>() : existing;
    if (head && request.edited.size > 0) {
      for (const item of memos.value)
        if (request.edited.has(item.id)) merged.set(item.id, item);
    }
    for (const item of result.items) {
      if (!request.deleted.has(item.id))
        merged.set(item.id, existing.get(item.id) ?? { ...item });
    }
    if (head) {
      for (const [id, item] of existing)
        if (!merged.has(id)) merged.set(id, item);
    }
    memos.value = [...merged.values()];
    if (request.deleted.size === 0) nextPage = Math.max(nextPage, page + 1);
    hasMore.value =
      result.items.length > 0 &&
      (result.total === null || memos.value.length < result.total);
  } catch {
    if (request !== reading) return;
    retryHead = head;
    failed.value = true;
  } finally {
    if (request === reading) {
      reading = undefined;
      loading.value = false;
    }
  }
}

useIntersectionObserver(
  sentinel,
  ([entry]) => {
    if (entry?.isIntersecting && hasMore.value && !failed.value)
      void fetchMemos();
  },
  { rootMargin: '300px 0px' },
);

async function memoSaved(
  draft: Pick<Memo, 'content' | 'favorite' | 'hiddenContent' | 'id' | 'title'>,
) {
  if (!draft.id) return fetchMemos(true);
  const item = memos.value.find((row) => row.id === draft.id);
  if (!item) return;
  // 修改正文可能改变排序；已加载集合的大小不变，继续沿用下一页。
  const { id } = draft;
  reading?.edited.add(id);
  Object.assign(item, draft);
  memos.value = [item, ...memos.value.filter((row) => row.id !== id)];
  await syncMemo(id);
}

async function syncMemo(id: string) {
  if (pendingMemoIds.value.has(id)) return;
  pendingMemoIds.value.add(id);
  try {
    const saved = await getMemoApi(id);
    syncErrors.value.delete(id);
    const current = memos.value.find((row) => row.id === id);
    if (current) Object.assign(current, saved);
  } catch {
    // 写入已经成功，保留新正文。重试仅更新这条记录的服务端字段。
    syncErrors.value.add(id);
  } finally {
    pendingMemoIds.value.delete(id);
  }
}

const handleAdd = () => {
  editingMemo.value = undefined;
  modalOpen.value = true;
};

const handleEdit = (item: Memo) => {
  if (pendingMemoIds.value.has(item.id)) return;
  editingMemo.value = item;
  modalOpen.value = true;
};

async function toggleMemo(item: Memo, field: MemoToggleField) {
  const { id } = item;
  if (pendingMemoIds.value.has(id)) return;
  const previous = item[field];
  pendingMemoIds.value.add(id);
  item[field] = !previous;
  try {
    await updateMemoApi({ id, [field]: !previous });
  } catch {
    item[field] = previous;
  } finally {
    pendingMemoIds.value.delete(id);
  }
}

const handleDelete = async (id: string) => {
  if (pendingMemoIds.value.has(id)) return;
  pendingMemoIds.value.add(id);
  try {
    await deleteMemoApi(id);
    syncErrors.value.delete(id);
    // 删除使页边界前移。作废旧追加，但保留用于定位新增记录的首页请求。
    if (reading?.head) reading.deleted.add(id);
    else {
      reading = undefined;
      loading.value = false;
    }
    if (hasMore.value) nextPage = Math.max(1, nextPage - 1);
    memos.value = memos.value.filter((memo) => memo.id !== id);
    message.success('删除成功');
  } catch {
    // 请求客户端已提示。
  } finally {
    pendingMemoIds.value.delete(id);
  }
};

// 格式化时间
const formatTime = (time: string) => {
  try {
    return formatDistanceToNow(new Date(time), {
      addSuffix: true,
      locale: zhCN,
    });
  } catch {
    return time;
  }
};

const windowWidth = ref(window.innerWidth);

const onResize = () => {
  windowWidth.value = window.innerWidth;
};

const columnCount = computed(() => {
  if (windowWidth.value >= 1280) return 4;
  if (windowWidth.value >= 1024) return 3;
  if (windowWidth.value >= 640) return 2;
  return 2;
});

const memoColumns = computed(() => {
  const cols: Memo[][] = Array.from({ length: columnCount.value }, () => []);
  memos.value.forEach((item, index) => {
    cols[index % columnCount.value]?.push(item);
  });
  return cols.map((column) => cardBlocks(column));
});

onMounted(() => {
  window.addEventListener('resize', onResize);
  void fetchMemos();
});

onUnmounted(() => {
  reading = undefined;
  window.removeEventListener('resize', onResize);
});
</script>

<template>
  <div class="memo-page">
    <ContentLoading
      v-if="loading && memos.length === 0"
      min-height="calc(100vh - 120px)"
    />
    <template v-else>
      <template v-if="memos.length === 0 && !loading && !failed">
        <div class="empty-wrap">
          <Empty description="暂无笔记">
            <Button
              type="primary"
              shape="round"
              size="large"
              @click="handleAdd"
            >
              <template #icon><PlusOutlined /></template>
              新建笔记
            </Button>
          </Empty>
        </div>
      </template>

      <div v-else class="cards-grid">
        <div
          v-for="(col, colIndex) in memoColumns"
          :key="colIndex"
          class="card-column"
        >
          <CardBlock
            v-for="block in col"
            :key="block.key"
            :initial="block.start === 0"
            :estimate="block.rows.length * 172"
          >
            <Card
              v-for="item in block.rows"
              :key="item.id"
              hoverable
              :bordered="false"
              class="memo-card group relative"
              @click="handleEdit(item)"
            >
              <div
                class="card-content"
                :class="{ 'is-hidden': item.hiddenContent }"
              >
                <h3
                  v-if="item.title"
                  class="mb-1 truncate text-lg font-bold text-slate-800 dark:text-slate-200"
                >
                  {{ item.title }}
                </h3>
                {{ item.content }}
              </div>

              <div class="card-footer">
                <Button
                  type="text"
                  shape="circle"
                  :aria-label="item.favorite ? '取消收藏' : '收藏笔记'"
                  :aria-pressed="item.favorite"
                  :disabled="pendingMemoIds.has(item.id)"
                  @click.stop="toggleMemo(item, 'favorite')"
                >
                  <template #icon>
                    <StarFilled
                      v-if="item.favorite"
                      class="text-yellow-600 dark:text-yellow-400"
                    /><StarOutlined v-else />
                  </template>
                </Button>
                <Button
                  v-if="syncErrors.has(item.id)"
                  type="link"
                  size="small"
                  :loading="pendingMemoIds.has(item.id)"
                  aria-label="重试同步笔记"
                  @click.stop="syncMemo(item.id)"
                >
                  重试
                </Button>
                <span v-else class="card-date">{{
                  formatTime(item.updateTime)
                }}</span>
                <div
                  class="flex items-center opacity-0 transition-opacity duration-200 group-hover:opacity-100"
                >
                  <Tooltip
                    :title="item.hiddenContent ? '显示内容' : '隐藏内容'"
                  >
                    <Button
                      type="text"
                      size="small"
                      shape="circle"
                      class="!text-slate-500 hover:bg-white/50 dark:hover:bg-black/20"
                      :aria-label="
                        item.hiddenContent ? '显示笔记内容' : '隐藏笔记内容'
                      "
                      :disabled="pendingMemoIds.has(item.id)"
                      @click.stop="toggleMemo(item, 'hiddenContent')"
                    >
                      <template #icon>
                        <EyeOutlined v-if="item.hiddenContent" />
                        <EyeInvisibleOutlined v-else />
                      </template>
                    </Button>
                  </Tooltip>
                  <Popconfirm
                    title="确定要删除这条记录吗？"
                    ok-text="是"
                    cancel-text="否"
                    @confirm="handleDelete(item.id)"
                    @click.stop
                  >
                    <Tooltip title="删除">
                      <Button
                        type="text"
                        size="small"
                        shape="circle"
                        class="!text-slate-500 hover:bg-white/50 hover:!text-red-500 dark:hover:bg-black/20"
                      >
                        <template #icon><DeleteOutlined /></template>
                      </Button>
                    </Tooltip>
                  </Popconfirm>
                </div>
              </div>
            </Card>
          </CardBlock>
        </div>
      </div>
      <div v-if="failed" class="py-3 text-center" role="alert">
        <Button @click="fetchMemos(retryHead)">重试加载</Button>
      </div>
      <div v-else-if="loading" role="status" class="py-3 text-center">
        加载中
      </div>
      <div v-else-if="hasMore" ref="sentinel" class="py-3 text-center">
        <Button @click="fetchMemos()">加载更多</Button>
      </div>
    </template>

    <MemoEditorModal
      v-model:open="modalOpen"
      :memo="editingMemo"
      @saved="memoSaved"
    />

    <GlobalFloatBtn @click="handleAdd" />
  </div>
</template>

<style scoped>
.memo-page {
  max-width: 1400px;
  padding: 16px;
  margin: 0 auto;
}

.empty-wrap {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 60vh;
  padding: 60px 20px;
  background: transparent;
}

.cards-grid {
  display: flex;
  align-items: flex-start;
  gap: 16px;
}

.card-column {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}

.memo-card {
  border-radius: 8px;
  transition: all 0.3s cubic-bezier(0.25, 0.8, 0.25, 1);
  overflow: hidden;
  box-shadow: 0 2px 8px rgb(0, 0, 0, 0.04);
}

/* Mobile Adaptation */
@media (max-width: 768px) {
  .cards-grid {
    gap: 12px;
  }

  .card-column {
    gap: 12px;
  }

  .memo-card :deep(.ant-card-body) {
    padding: 12px;
  }
}

.memo-card:hover {
  box-shadow: 0 4px 16px rgb(0 0 0 / 8%);
}

.memo-card :deep(.ant-card-body) {
  display: flex;
  flex-direction: column;
  height: 100%;
  padding: 16px 16px 12px;
}

.card-content {
  display: -webkit-box;
  flex: 1;
  margin-bottom: 12px;
  overflow: hidden;
  font-size: 15px;
  line-height: 1.7;
  -webkit-line-clamp: 10;
  -webkit-box-orient: vertical;
  word-break: break-word;
  white-space: pre-wrap;
  opacity: 0.85;
  transition: filter 0.3s ease;
}

.card-content.is-hidden {
  filter: blur(5px);
  user-select: none;
}

.card-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-top: 4px;
}

.card-date {
  font-size: 13px;
  opacity: 0.45;
}
</style>
