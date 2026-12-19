<script setup lang="ts">
import type { WardrobeItemSaveReq } from '#/api/payload';
import type {
  CategoryVO,
  WardrobeItemVO,
  WardrobeStatsVO,
} from '#/api/wardrobe';

import { computed, onMounted, ref, watch } from 'vue';

import {
  Button,
  Card,
  Col,
  Empty,
  message,
  Row,
  Spin,
  Statistic,
} from 'ant-design-vue';

import {
  deleteWardrobeItem,
  getCategories,
  getWardrobeItem,
  getWardrobeItems,
  getWardrobeStats,
  saveWardrobeItem,
  updateWardrobeItem,
} from '#/api/wardrobe';
import GlobalFloatBtn from '#/components/global-float-btn/index.vue';

import { useRecordDeepLink } from '../my-hub/composables/useRecordDeepLink';
import FilterBar from './components/FilterBar.vue';
import ItemCard from './components/ItemCard.vue';
import ItemForm from './components/ItemForm.vue';

const loading = ref(false);
const items = ref<WardrobeItemVO[]>([]);
const categories = ref<CategoryVO[]>([]);
const stats = ref<null | WardrobeStatsVO>(null);

// 筛选条件
const selectedCategoryId = ref<string>();
const selectedSeason = ref<string>();
const keyword = ref<string>();

// 表单弹窗
const formVisible = ref(false);
const editingItem = ref<null | WardrobeItemVO>(null);
const saving = ref(false);
const deletingIds = ref(new Set<string>());
const syncingIds = ref(new Set<string>());
const deletedIds = new Set<string>();
const updatedItems = new Map<
  string,
  { item: WardrobeItemVO; revision: number }
>();
let statsRevision = 0;
let itemsRevision = 0;
let itemChangeRevision = 0;

const filteredItems = computed(() => {
  let result = items.value;
  if (selectedCategoryId.value) {
    result = result.filter((i) => i.categoryId === selectedCategoryId.value);
  }
  if (selectedSeason.value) {
    result = result.filter((i) => i.season?.includes(selectedSeason.value!));
  }
  if (keyword.value) {
    const k = keyword.value.toLowerCase();
    result = result.filter(
      (i) =>
        i.name.toLowerCase().includes(k) ||
        i.color?.toLowerCase().includes(k) ||
        i.brand?.toLowerCase().includes(k),
    );
  }
  return result;
});

async function loadItems() {
  const request = ++itemsRevision;
  const startedAfter = itemChangeRevision;
  try {
    const result = await getWardrobeItems({});
    if (request !== itemsRevision) return;
    items.value = result
      .filter((item) => !deletedIds.has(item.id))
      .map((item) => {
        const saved = updatedItems.get(item.id);
        return saved && saved.revision > startedAfter ? saved.item : item;
      });
  } catch {
    // 请求客户端已提示。
  }
}

async function reloadItem(id: string) {
  syncingIds.value.add(id);
  try {
    const updated = await getWardrobeItem(id);
    if (deletedIds.has(id)) return;
    updatedItems.set(id, { item: updated, revision: ++itemChangeRevision });
    items.value = items.value.map((item) => (item.id === id ? updated : item));
  } catch {
    // 请求客户端已提示。
  } finally {
    syncingIds.value.delete(id);
  }
}

const handleAdd = () => {
  if (saving.value) return;
  editingItem.value = null;
  formVisible.value = true;
};

const handleEdit = (item: WardrobeItemVO) => {
  if (
    saving.value ||
    deletingIds.value.has(item.id) ||
    syncingIds.value.has(item.id)
  )
    return;
  editingItem.value = item;
  formVisible.value = true;
};

const { deepLinkRecord, deepLinkError, retryDeepLink, deepLinkResetVersion } =
  useRecordDeepLink('/wardrobe', getWardrobeItem);
watch(deepLinkRecord, (item) => {
  if (item) handleEdit(item);
});
watch(deepLinkResetVersion, () => {
  formVisible.value = false;
  editingItem.value = null;
});

async function refreshStats() {
  const revision = ++statsRevision;
  try {
    const result = await getWardrobeStats();
    if (revision === statsRevision) stats.value = result;
  } catch {
    // 请求客户端已提示。
  }
}

const handleDelete = async (id: string) => {
  if (
    deletingIds.value.has(id) ||
    (saving.value && editingItem.value?.id === id)
  )
    return;
  deletingIds.value.add(id);
  try {
    await deleteWardrobeItem(id);
    deletedIds.add(id);
    updatedItems.delete(id);
    items.value = items.value.filter((item) => item.id !== id);
    message.success('删除成功');
    void refreshStats();
  } catch {
    // 请求客户端已提示。
  } finally {
    deletingIds.value.delete(id);
  }
};

const handleSave = async (data: WardrobeItemSaveReq, id?: string) => {
  if (
    saving.value ||
    (id && (deletingIds.value.has(id) || syncingIds.value.has(id)))
  )
    return;
  saving.value = true;
  try {
    if (id) {
      await updateWardrobeItem(id, data);
    } else {
      await saveWardrobeItem(data);
    }
    formVisible.value = false;
    void refreshStats();
    // 创建响应没有 ID，单独补读衣物列表；编辑只刷新对应记录。
    if (id) void reloadItem(id);
    else void loadItems();
  } catch {
    // 请求客户端已提示。
  } finally {
    saving.value = false;
  }
};

onMounted(async () => {
  loading.value = true;
  await Promise.allSettled([
    loadItems(),
    refreshStats(),
    getCategories().then((result) => {
      categories.value = result;
    }),
  ]);
  loading.value = false;
});
</script>

<template>
  <div class="wardrobe-page">
    <Button v-if="deepLinkError" @click="retryDeepLink">重新加载详情</Button>
    <Spin :spinning="loading">
      <!-- 统计卡片 -->
      <Row :gutter="[16, 16]" class="stats-row">
        <Col :xs="12" :md="6">
          <Card size="small" class="h-full">
            <Statistic title="衣物总数" :value="stats?.totalCount || 0" />
          </Card>
        </Col>
        <Col :xs="12" :md="8">
          <Card size="small" class="h-full">
            <Statistic
              title="总价值"
              :value="stats?.totalValue || 0"
              prefix="¥"
              :precision="2"
            />
          </Card>
        </Col>
        <Col :xs="24" :md="10">
          <Card size="small" class="h-full">
            <div class="season-stat">
              <span class="stat-label">季节分布:</span>
              <span
                v-for="(count, season) in stats?.seasonCount"
                :key="season"
                class="season-item bg-muted"
              >
                {{ season }}:{{ count }}
              </span>
            </div>
          </Card>
        </Col>
      </Row>

      <!-- 筛选栏 -->
      <FilterBar
        v-model:selected-category-id="selectedCategoryId"
        v-model:selected-season="selectedSeason"
        v-model:keyword="keyword"
        :categories="categories"
      />

      <!-- 设备墙 -->
      <div class="wardrobe-grid">
        <Empty v-if="filteredItems.length === 0" description="暂无衣物" />
        <Row v-else :gutter="[16, 16]">
          <Col
            v-for="item in filteredItems"
            :key="item.id"
            :xs="12"
            :sm="8"
            :md="6"
            :lg="4"
          >
            <ItemCard
              :item="item"
              :deleting="deletingIds.has(item.id)"
              :syncing="syncingIds.has(item.id)"
              @edit="handleEdit"
              @delete="handleDelete"
            />
          </Col>
        </Row>
      </div>
    </Spin>

    <GlobalFloatBtn @click="handleAdd" />

    <!-- 表单弹窗 -->
    <ItemForm
      v-model:visible="formVisible"
      :item="editingItem"
      :saving="saving"
      :categories="categories"
      @save="handleSave"
    />
  </div>
</template>

<style scoped>
.wardrobe-page {
  padding: 16px;
  min-height: 100%;
}

.stats-row {
  margin-bottom: 16px;
}

.season-stat {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.stat-label {
  font-weight: 500;
}

.season-item {
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 12px;
}

.wardrobe-grid {
  margin-bottom: 80px;
}
</style>
