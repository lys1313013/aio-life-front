<script setup lang="ts">
import type { PageResult } from '#/api/pagination';

import { computed, onMounted, onUnmounted, ref } from 'vue';

import {
  EyeInvisibleOutlined,
  EyeOutlined,
  PlusOutlined,
  PushpinFilled,
} from '@ant-design/icons-vue';
import { Button, Card, Empty, Tooltip } from 'ant-design-vue';
import dayjs from 'dayjs';

import { query as queryThink, update as updateThink } from '#/api/core/think';
import ContentLoading from '#/components/ContentLoading.vue';
import GlobalFloatBtn from '#/components/global-float-btn/index.vue';

import { usePagedRecords } from '../composables/usePagedRecords';
import ThinkModal from './ThinkModal.vue';

interface Thought {
  id: string;
  content: string;
  remark: string;
  createTime: string;
  isPinned: number;
  hiddenContent: boolean;
}

const togglingIds = ref(new Set<string>());
const visibilityEdits = new Map<string, { revision: number; value: boolean }>();
let visibilityRevision = 0;
const {
  failed,
  hasMore,
  initialLoading,
  items: thoughts,
  load: loadThoughts,
  loading,
  loadNext,
} = usePagedRecords<Thought>(async (params) => {
  const startedAfter = visibilityRevision;
  const page: PageResult<Thought> = await queryThink(params);
  return {
    ...page,
    items: page.items.map((item) => {
      const edit = visibilityEdits.get(item.id);
      return edit &&
        (edit.revision > startedAfter || togglingIds.value.has(item.id))
        ? { ...item, hiddenContent: edit.value }
        : item;
    }),
  };
});

const thinkModalVisible = ref(false);
const editingThoughtId = ref<null | string>(null);

function openAddModal() {
  editingThoughtId.value = null;
  thinkModalVisible.value = true;
}

function openEditModal(id: string) {
  if (togglingIds.value.has(id)) return;
  editingThoughtId.value = id;
  thinkModalVisible.value = true;
}

function onThoughtSaved(
  thought: Omit<Thought, 'createTime' | 'id'> & { id: null | string },
) {
  if (thought.id !== null) {
    thoughts.value = thoughts.value.map((row) =>
      row.id === thought.id ? { ...row, ...thought, id: row.id } : row,
    );
  }
  // 新增和正文编辑会改变服务端排序，从第一页恢复有效分页位置。
  void loadThoughts();
}

function onThoughtDeleted(id: string) {
  thoughts.value = thoughts.value.filter((t) => t.id !== id);
  visibilityEdits.delete(id);
  // 删除会移动已读页的边界，后续加载不能继续使用旧页码。
  void loadThoughts();
}

const handleToggleHide = async (item: Thought) => {
  if (togglingIds.value.has(item.id)) return;
  const hiddenContent = !item.hiddenContent;
  const updateVisibility = (hidden: boolean) => {
    visibilityEdits.set(item.id, {
      revision: ++visibilityRevision,
      value: hidden,
    });
    thoughts.value = thoughts.value.map((row) =>
      row.id === item.id ? { ...row, hiddenContent: hidden } : row,
    );
  };
  togglingIds.value.add(item.id);
  updateVisibility(hiddenContent);
  try {
    await updateThink({ id: item.id, hiddenContent });
    updateVisibility(hiddenContent);
  } catch {
    updateVisibility(item.hiddenContent);
  } finally {
    togglingIds.value.delete(item.id);
  }
};

const formatDate = (date: string) => dayjs(date).format('YYYY-MM-DD HH:mm');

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

const thoughtColumns = computed(() => {
  const cols: Thought[][] = Array.from({ length: columnCount.value }, () => []);
  thoughts.value.forEach((item, index) => {
    cols[index % columnCount.value]?.push(item);
  });
  return cols;
});

onMounted(async () => {
  window.addEventListener('resize', onResize);
  await loadThoughts();
});

onUnmounted(() => {
  window.removeEventListener('resize', onResize);
});
</script>

<template>
  <div class="think-page">
    <ContentLoading v-if="initialLoading" min-height="calc(100vh - 120px)" />
    <template v-else>
      <template v-if="thoughts.length === 0 && !failed">
        <div class="empty-wrap">
          <Empty description="暂无闪念">
            <Button
              type="primary"
              shape="round"
              size="large"
              @click="openAddModal"
            >
              <template #icon><PlusOutlined /></template>
              记录闪念
            </Button>
          </Empty>
        </div>
      </template>

      <div v-else class="cards-grid">
        <div
          v-for="(col, colIndex) in thoughtColumns"
          :key="colIndex"
          class="card-column"
        >
          <Card
            v-for="thought in col"
            :key="thought.id"
            hoverable
            :bordered="false"
            class="thought-card group relative"
            @click="openEditModal(thought.id)"
          >
            <div
              class="card-content"
              :class="{ 'text-muted-foreground': thought.hiddenContent }"
            >
              {{ thought.hiddenContent ? '内容已隐藏' : thought.content }}
            </div>
            <div class="card-footer">
              <span class="card-date">{{
                formatDate(thought.createTime)
              }}</span>
              <div style="display: flex; gap: 8px; align-items: center">
                <div
                  class="flex items-center opacity-0 transition-opacity duration-200 group-focus-within:opacity-100 group-hover:opacity-100 max-sm:opacity-100"
                >
                  <Tooltip
                    :title="thought.hiddenContent ? '显示内容' : '隐藏内容'"
                  >
                    <Button
                      type="text"
                      size="small"
                      shape="circle"
                      :aria-label="
                        thought.hiddenContent ? '显示内容' : '隐藏内容'
                      "
                      :disabled="togglingIds.has(thought.id)"
                      class="!text-muted-foreground hover:bg-accent"
                      @click.stop="handleToggleHide(thought)"
                    >
                      <template #icon>
                        <EyeOutlined v-if="thought.hiddenContent" />
                        <EyeInvisibleOutlined v-else />
                      </template>
                    </Button>
                  </Tooltip>
                </div>
                <PushpinFilled
                  v-if="thought.isPinned === 1"
                  class="text-primary"
                  role="img"
                  aria-label="已固定到首页"
                />
              </div>
            </div>
          </Card>
        </div>
      </div>
    </template>

    <Button
      v-if="hasMore || failed"
      class="mx-auto my-4 block"
      :loading="loading"
      @click="loadNext"
    >
      {{ failed ? '重试加载' : '加载更多' }}
    </Button>

    <GlobalFloatBtn @click="openAddModal" />

    <ThinkModal
      v-model:visible="thinkModalVisible"
      :thought-id="editingThoughtId"
      @saved="onThoughtSaved"
      @deleted="onThoughtDeleted"
    />
  </div>
</template>

<style scoped>
.think-page {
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
  display: grid;
  grid-template-columns: repeat(1, minmax(0, 1fr));
  gap: 16px;
  align-items: start;
}

@media (min-width: 640px) {
  .cards-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (min-width: 1024px) {
  .cards-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (min-width: 1280px) {
  .cards-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}

.card-column {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.thought-card {
  border-radius: 8px;
  transition: all 0.3s cubic-bezier(0.25, 0.8, 0.25, 1);
  overflow: hidden;
  box-shadow: 0 2px 8px rgb(0, 0, 0, 0.04);
}

/* Mobile Adaptation */
@media (max-width: 768px) {
  .think-page {
    padding: 12px;
  }
}

.thought-card:hover {
  box-shadow: 0 4px 16px rgb(0 0 0 / 8%);
}

.thought-card :deep(.ant-card-body) {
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
  opacity: 0.85; /* 文字颜色自适应 */
  transition: filter 0.3s ease;
}

.card-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-top: 8px;
}

.card-date {
  font-size: 13px;
  opacity: 0.45;
}
</style>
