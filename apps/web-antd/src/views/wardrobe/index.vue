<script setup lang="ts">
import type { Start } from './outfits/engine/editor';

import type { WardrobeItemSaveReq, WardrobeOutfitVO } from '#/api/payload';
import type {
  CategoryVO,
  WardrobeItemPage,
  WardrobeItemVO,
  WardrobeSort,
} from '#/api/wardrobe';

import { onMounted, ref, watch } from 'vue';

import {
  Button,
  Card,
  Col,
  Empty,
  message,
  Pagination,
  Row,
  Spin,
  Statistic,
} from 'ant-design-vue';

import {
  deleteWardrobeItem,
  getCategories,
  getWardrobeItem,
  getWardrobeItems,
  saveWardrobeItem,
  updateWardrobeItem,
} from '#/api/wardrobe';
import { outfitApi } from '#/api/wardrobe/outfits';
import GlobalFloatBtn from '#/components/global-float-btn/index.vue';
import ItemOrderButton from '#/components/ItemOrderButton.vue';

import { useRecordDeepLink } from '../my-hub/composables/useRecordDeepLink';
import FilterBar from './components/FilterBar.vue';
import ItemCard from './components/ItemCard.vue';
import ItemForm from './components/ItemForm.vue';
import { useCollection } from './outfits/engine/collection';
import OutfitEditor from './outfits/OutfitEditor.vue';
import OutfitShelf from './outfits/OutfitShelf.vue';

const outfits = ref(false);
const shelf = useCollection(outfitApi);
const studio = ref<InstanceType<typeof OutfitEditor>>();
const start = ref<null | Start>(null);
const related = ref('');
let stale = false;
function switchTab(show: boolean) {
  outfits.value = show;
  if (show && (stale || (!shelf.page && !shelf.pending))) {
    stale = false;
    void shelf.refresh();
  }
}
function relatedTo(item?: WardrobeItemVO) {
  related.value = item?.name || '';
  outfits.value = true;
  stale = false;
  shelf.filter({ itemId: item?.id, scene: undefined, season: [], keyword: '' });
}
function compose(input: Start) {
  start.value = { ...input, scenes: [...shelf.scenes] };
}
function outfitSaved(record: WardrobeOutfitVO) {
  start.value = null;
  outfits.value = true;
  shelf.saved(record, { categories: categories.value, stale });
  stale = false;
}

const loading = ref(false);
const items = ref<WardrobeItemVO[]>([]);
const categories = ref<CategoryVO[]>([]);
const stats = ref<null | Omit<WardrobeItemPage, 'items'>>(null);
const usedCategoryIds = ref<string[]>([]);
const sort = ref<WardrobeSort>();
const pageSize = 30;
const page = ref(1);
const pagePending = ref(false);
const failedPage = ref<null | number>(null);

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
let targetPage = 1;
let itemsRevision = 0;
let categoryRevision = 0;
let itemChangeRevision = 0;

watch([selectedCategoryId, selectedSeason, keyword, sort], () => loadItems(1));

function fetchPage(target: number) {
  return getWardrobeItems({
    categoryId: selectedCategoryId.value,
    keyword: keyword.value?.trim() || undefined,
    page: target,
    pageSize,
    season: selectedSeason.value,
    sort: sort.value,
  });
}

async function loadItems(target = targetPage): Promise<void> {
  targetPage = target;
  const request = ++itemsRevision;
  const startedAfter = itemChangeRevision;
  pagePending.value = true;
  failedPage.value = null;
  try {
    const result = await fetchPage(target);
    if (request !== itemsRevision) return;
    if (!Number.isSafeInteger(result.total) || result.total < 0) {
      throw new Error('衣物总数异常');
    }
    const last = Math.max(1, Math.ceil(result.total / pageSize));
    if (target > last) return loadItems(last);
    const { items: rows, ...summary } = result;
    items.value = rows
      .filter((item) => !deletedIds.has(item.id))
      .map((item) => {
        const saved = updatedItems.get(item.id);
        return saved && saved.revision > startedAfter ? saved.item : item;
      });
    if (summary.usedCategoryIds) {
      categoryRevision++;
      usedCategoryIds.value = summary.usedCategoryIds;
    }
    stats.value = summary;
    page.value = target;
  } catch {
    if (request === itemsRevision) failedPage.value = target;
  } finally {
    if (request === itemsRevision) pagePending.value = false;
  }
}

// 只有第一页返回已用分类。后续页改分类或删除时保留当前页，单独同步标签。
async function refreshUsedCategories() {
  if (targetPage === 1) return;
  const revision = ++categoryRevision;
  try {
    const result = await getWardrobeItems({ page: 1, pageSize: 1 });
    if (revision === categoryRevision && result.usedCategoryIds) {
      usedCategoryIds.value = result.usedCategoryIds;
    }
  } catch {
    // 请求客户端已提示，保留已有标签。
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
    void refreshUsedCategories();
    // 删除会移动分页边界，补齐当前页并同步总数。
    void loadItems();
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
    return false;
  saving.value = true;
  try {
    if (id) {
      await updateWardrobeItem(id, data);
    } else {
      await saveWardrobeItem(data);
    }
    formVisible.value = false;
    // 价格和季节影响汇总，筛选或排序字段变更也可能让衣物移出当前页。
    if (id && shelf.page) stale = true;
    if (!id && start.value) studio.value?.reload();
    const affectsPage =
      'isPinned' in data ||
      'purchasePrice' in data ||
      'season' in data ||
      (sort.value?.startsWith('RATING') && 'rating' in data) ||
      ('categoryId' in data &&
        (targetPage === 1 || selectedCategoryId.value)) ||
      (keyword.value && ['name', 'color', 'brand'].some((key) => key in data));
    if (id) {
      if ('categoryId' in data) void refreshUsedCategories();
      if (affectsPage) void loadItems();
      else void reloadItem(id);
    } else {
      void loadItems(1);
    }
    return true;
  } catch {
    // 请求客户端已提示。
    return false;
  } finally {
    saving.value = false;
  }
};

onMounted(async () => {
  loading.value = true;
  await Promise.allSettled([
    loadItems(),
    getCategories().then((result) => {
      categories.value = result;
    }),
  ]);
  loading.value = false;
});
</script>

<template>
  <div class="wardrobe-page">
    <OutfitEditor
      v-if="start"
      ref="studio"
      :input="start"
      @back="start = null"
      @saved="outfitSaved"
      @add="handleAdd"
    />
    <div v-show="!start">
      <div class="wardrobe-switch">
        <button
          type="button"
          :aria-pressed="!outfits"
          @click="switchTab(false)"
        >
          衣物
        </button>
        <button type="button" :aria-pressed="outfits" @click="switchTab(true)">
          搭配
        </button>
      </div>
      <OutfitShelf
        v-if="outfits"
        :shelf="shelf"
        :related="related"
        @open="compose"
        @clear="relatedTo()"
      />
      <div v-show="!outfits">
        <Button v-if="deepLinkError" @click="retryDeepLink">
          重新加载详情
        </Button>
        <Spin :spinning="loading">
          <!-- 统计卡片 -->
          <Row :gutter="[16, 16]" class="stats-row">
            <Col :xs="12" :md="6">
              <Card size="small" class="h-full">
                <Statistic title="衣物总数" :value="stats?.total || 0" />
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
            v-model:sort="sort"
            :categories="categories"
            :used-category-ids="usedCategoryIds"
          >
            <template #order>
              <ItemOrderButton
                label="衣物"
                resource="/wardrobe/items"
                :items="items"
                :disabled="
                  pagePending ||
                  failedPage !== null ||
                  deletingIds.size > 0 ||
                  syncingIds.size > 0 ||
                  saving
                "
                :temporary-sort="!!sort"
                :page="page"
                :page-size="pageSize"
                :total="stats?.total"
                :load-page="fetchPage"
                @ordered="items = $event"
              >
                <template #default="{ row }">
                  {{
                    [row.brand, row.color, row.size].filter(Boolean).join(' · ')
                  }}
                </template>
              </ItemOrderButton>
            </template>
          </FilterBar>

          <div class="wardrobe-grid" :aria-busy="pagePending">
            <Button v-if="failedPage" @click="loadItems()">重试加载</Button>
            <Spin
              v-if="pagePending && !loading"
              class="absolute right-0"
              size="small"
            />
            <Empty
              v-if="items.length === 0 && !pagePending && !failedPage"
              description="暂无衣物"
            />
            <Row v-if="items.length > 0" :gutter="[16, 16]">
              <Col
                v-for="item in items"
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
                  @compose="compose({ itemId: item.id })"
                  @related="relatedTo(item)"
                  @delete="handleDelete"
                />
              </Col>
            </Row>
            <Pagination
              v-if="stats && stats.total > pageSize"
              class="mt-4 text-right"
              :current="page"
              :page-size="pageSize"
              :total="stats.total"
              :show-size-changer="false"
              @change="loadItems"
            />
          </div>
        </Spin>
      </div>
      <GlobalFloatBtn
        @click="
          outfits ? compose({ itemId: shelf.filters.itemId }) : handleAdd()
        "
      />
    </div>

    <!-- 表单弹窗 -->
    <ItemForm
      v-model:visible="formVisible"
      :item="editingItem"
      :saving="saving"
      :categories="categories"
      :save="handleSave"
    />
  </div>
</template>

<style scoped>
.wardrobe-page {
  padding: 16px;
  min-height: 100%;
}

.wardrobe-switch {
  display: inline-flex;
  padding: 3px;
  margin-bottom: 16px;
  background: hsl(var(--foreground) / 6%);
  border-radius: 12px;
}
.wardrobe-switch button {
  padding: 7px 21px;
  color: hsl(var(--muted-foreground));
  font-size: 14px;
  border-radius: 9px;
}
.wardrobe-switch button[aria-pressed='true'] {
  background: hsl(var(--card));
  color: hsl(var(--foreground));
  font-weight: 600;
  box-shadow: 0 1px 4px #0001;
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
  position: relative;
  margin-bottom: 80px;
}
</style>
