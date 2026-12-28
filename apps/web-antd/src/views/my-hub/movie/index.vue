<script lang="ts" setup>
import type { ProgressStatus } from '#/api/core/progress-status';
import type { RankingOption } from '#/api/rankings';

import {
  computed,
  defineAsyncComponent,
  nextTick,
  onBeforeUnmount,
  ref,
  watch,
} from 'vue';

import { usePreferences } from '@vben/preferences';

import { SearchOutlined, UploadOutlined } from '@ant-design/icons-vue';
import {
  useElementBounding,
  useResizeObserver,
  useWindowSize,
} from '@vueuse/core';
import { Button, Empty, Input, Select, Spin } from 'ant-design-vue';

import { PROGRESS_STATUS } from '#/api/core/progress-status';
import { MovieApi } from '#/api/movie';
import { fetchRankings } from '#/api/rankings';
import { AppModal as Modal } from '#/components/app-modal';
import GlobalFloatBtn from '#/components/global-float-btn/index.vue';
import RankingBadges from '#/components/RankingBadges.vue';

import ImportModal from '../douban-import/import-modal.vue';
import { useTop250Route } from '../ranking/use-top250-route';
import { loadStatusFilter, saveStatusFilter } from '../status-filter-storage';
import FormDrawerDemo from './form-drawer.vue';
import MoviePoster from './movie-poster.vue';

defineOptions({ name: 'Movie' });

const Top250Ranking = defineAsyncComponent(
  () => import('../ranking/index.vue'),
);
const { closeRanking, rankingListId, rankingWorkId, showRecords } =
  useTop250Route();

const { isMobile } = usePreferences();
const STATUS_FILTER_STORAGE_KEY = 'aio-life:movie:status-filter';

const pageRef = ref<HTMLElement>();
const { top: pageTop } = useElementBounding(pageRef);
const { height: windowHeight } = useWindowSize();
const pageStyle = computed(() => ({
  height: `${Math.max(0, windowHeight.value - pageTop.value)}px`,
}));

const modalVisible = ref(false);
const importVisible = ref(false);
const currentRow = ref<any>(null);
const loading = ref(false);
const listFailed = ref(false);
let retryAppend = false;
const hasMore = ref(true);
const records = ref<MovieApi.MovieVO[]>([]);
const total = ref(0);
const gridScrollRef = ref<HTMLElement>();
let applied: MovieApi.MovieQuery | undefined;

const rankingOptions = ref<RankingOption[]>([]);
const queryForm = ref({
  rankingListId: undefined as string | undefined,
  page: 1,
  pageSize: 24,
  title: '',
  type: undefined as number | undefined,
  statuses: loadStatusFilter(STATUS_FILTER_STORAGE_KEY),
});

const getGridColumnCount = () => {
  const viewportWidth = window.innerWidth;

  if (viewportWidth >= 1536) return 9;
  if (viewportWidth >= 1280) return 7;
  if (viewportWidth >= 768) return 5;
  if (viewportWidth >= 640) return 4;
  return 3;
};

const calculatePageSize = () => {
  const container = gridScrollRef.value;
  if (!container) return queryForm.value.pageSize;

  const columns = getGridColumnCount();
  const horizontalGap = 16;
  const verticalGap = 32;
  const dateHeight = 24;
  const cardWidth =
    (container.clientWidth - horizontalGap * (columns - 1)) / columns;
  const rowHeight = (cardWidth * 4) / 3 + dateHeight + verticalGap;
  const visibleRows = Math.max(
    1,
    Math.ceil(container.clientHeight / rowHeight),
  );

  // 多取一行作为滚动缓冲，避免首屏刚填满就立即触发下一页请求。
  return Math.min(200, columns * (visibleRows + 1));
};

// 状态映射
const statusMap: Record<ProgressStatus, { color: string; label: string }> = {
  [PROGRESS_STATUS.NOT_STARTED]: { label: '想看', color: 'default' },
  [PROGRESS_STATUS.IN_PROGRESS]: { label: '在看', color: 'processing' },
  [PROGRESS_STATUS.COMPLETED]: { label: '看过', color: 'success' },
  [PROGRESS_STATUS.ON_HOLD]: { label: '搁置', color: 'warning' },
};

let listRequest = 0;
async function loadData(isLoadMore = false) {
  if (isLoadMore && (loading.value || !hasMore.value || !applied)) return;
  const revision = ++listRequest;
  const page = isLoadMore ? queryForm.value.page + 1 : 1;
  // 同一次翻页固定筛选和页大小。布局、未提交的搜索文字变化都不能改变分页边界。
  if (!isLoadMore) {
    applied = {
      ...queryForm.value,
      statuses: [...queryForm.value.statuses],
      pageSize: calculatePageSize(),
    };
  }
  const params = { ...applied, page };
  loading.value = true;
  listFailed.value = false;

  try {
    const res = await MovieApi.pageList(params);
    if (revision !== listRequest) return;
    const newRecords = res.items || [];
    total.value = res.total ?? 0;
    queryForm.value.page = page;

    if (isLoadMore) {
      const known = new Set(records.value.map((item) => item.id));
      records.value = [
        ...records.value,
        ...newRecords.filter((item) => !known.has(item.id)),
      ];
    } else {
      records.value = newRecords;
    }

    hasMore.value =
      newRecords.length > 0 &&
      (res.total === null || records.value.length < res.total);
  } catch {
    if (revision === listRequest) {
      retryAppend = isLoadMore;
      listFailed.value = true;
    }
  } finally {
    if (revision === listRequest) loading.value = false;
  }
  if (revision === listRequest && !listFailed.value) {
    await nextTick();
    if (revision === listRequest) fillViewport();
  }
}

function fillViewport() {
  const grid = gridScrollRef.value;
  if (
    grid &&
    !rankingListId.value &&
    grid.clientHeight > 0 &&
    grid.scrollHeight <= grid.clientHeight &&
    !listFailed.value
  ) {
    void loadData(true);
  }
}

const handleScroll = (e: Event) => {
  const target = e.target as HTMLElement;
  // 触底判断：滚动高度 + 视口高度 >= 实际内容高度 - 阈值（提前100px加载）
  if (
    target.scrollHeight - target.scrollTop - target.clientHeight < 100 &&
    !listFailed.value
  ) {
    void loadData(true);
  }
};

async function loadRecords() {
  await nextTick();
  void loadData();
  void fetchRankings('movie')
    .then((options) => {
      rankingOptions.value = options;
    })
    .catch(() => {
      /* 请求客户端已提示 */
    });
}

watch(
  showRecords,
  (visible) => {
    if (visible) void loadRecords();
  },
  { immediate: true },
);

useResizeObserver(gridScrollRef, fillViewport);

onBeforeUnmount(() => {
  listRequest++;
});

const handleSearch = () => {
  loadData();
};

const handleStatusChange = () => {
  saveStatusFilter(STATUS_FILTER_STORAGE_KEY, queryForm.value.statuses);
  handleSearch();
};

const openFormModal = (row?: any) => {
  currentRow.value = row;
  modalVisible.value = true;
};

const closeFormModal = () => {
  modalVisible.value = false;
  currentRow.value = null;
};

const tableReload = () => {
  loadData();
};
</script>

<template>
  <div
    ref="pageRef"
    :class="
      rankingListId
        ? 'h-full'
        : 'min-h-0 p-4 transition-colors duration-300 md:p-8'
    "
    :style="rankingListId ? undefined : pageStyle"
  >
    <Top250Ranking
      v-if="rankingListId"
      :key="rankingListId"
      :list-id="rankingListId"
      :work-id="rankingWorkId"
      media="movie"
      @back="closeRanking"
    />
    <div
      v-if="showRecords"
      v-show="!rankingListId"
      class="mx-auto flex h-full min-h-0 max-w-7xl flex-col"
    >
      <!-- 搜索过滤 -->
      <div class="mb-6 flex shrink-0 flex-wrap items-center gap-3">
        <Input
          v-model:value="queryForm.title"
          placeholder="搜索影视名称或导演"
          allow-clear
          class="min-w-40 flex-1 sm:max-w-96"
          @press-enter="handleSearch"
        >
          <template #prefix>
            <SearchOutlined class="text-gray-400" />
          </template>
        </Input>
        <Select
          v-model:value="queryForm.type"
          placeholder="类型"
          allow-clear
          class="w-28"
          @change="handleSearch"
        >
          <Select.Option :value="1">电影</Select.Option>
          <Select.Option :value="2">剧集</Select.Option>
          <Select.Option :value="3">动漫</Select.Option>
          <Select.Option :value="4">纪录片</Select.Option>
          <Select.Option :value="5">其他</Select.Option>
        </Select>
        <Select
          v-model:value="queryForm.statuses"
          placeholder="状态"
          allow-clear
          class="status-filter min-w-32 max-w-full shrink-0"
          mode="multiple"
          @change="handleStatusChange"
        >
          <Select.Option :value="PROGRESS_STATUS.NOT_STARTED">
            想看
          </Select.Option>
          <Select.Option :value="PROGRESS_STATUS.IN_PROGRESS">
            在看
          </Select.Option>
          <Select.Option :value="PROGRESS_STATUS.COMPLETED">
            看过
          </Select.Option>
          <Select.Option :value="PROGRESS_STATUS.ON_HOLD">搁置</Select.Option>
        </Select>
        <Select
          v-model:value="queryForm.rankingListId"
          placeholder="榜单"
          allow-clear
          class="w-32"
          @change="handleSearch"
        >
          <Select.Option
            v-for="list in rankingOptions"
            :key="list.id"
            :value="list.id"
          >
            {{ list.name }}
          </Select.Option>
        </Select>
        <Button type="primary" @click="handleSearch">搜索</Button>
        <Button @click="importVisible = true">
          <template #icon><UploadOutlined /></template>
          导入豆瓣
        </Button>
        <span
          class="self-center text-xs text-gray-400"
          :title="`共 ${total} 条记录`"
        >
          {{ total }} 条
        </span>
      </div>

      <!-- 影视网格 -->
      <div
        ref="gridScrollRef"
        class="min-h-0 flex-1 overflow-y-auto pb-10"
        @scroll="handleScroll"
      >
        <Spin
          :spinning="loading && records.length === 0"
          :class="{ 'initial-loading-area': loading && records.length === 0 }"
          size="large"
        >
          <div
            v-if="!loading && !listFailed && records.length === 0"
            class="mt-20 flex flex-col items-center justify-center"
          >
            <Empty description="空空如也，快去添加观影记录吧" />
          </div>

          <!-- 影视网格 -->
          <div
            v-if="records.length > 0"
            class="grid grid-cols-3 gap-x-4 gap-y-8 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-5 xl:grid-cols-7 2xl:grid-cols-9"
          >
            <div
              v-for="(item, index) in records"
              :key="item.id"
              class="movie-card-enter group relative flex cursor-pointer flex-col items-center"
              :style="
                index < 8 ? { animationDelay: `${index * 20}ms` } : undefined
              "
              @click="openFormModal(item)"
            >
              <!-- 封面图部分 -->
              <div
                class="relative aspect-[3/4] w-full overflow-hidden rounded shadow-sm transition-shadow duration-300 hover:shadow-md"
              >
                <MoviePoster
                  :file-id="item.fileId"
                  :cover-url="item.coverImgUrl"
                  :title="item.title"
                />

                <!-- 状态角标 (右上方) -->
                <div
                  v-if="item.status !== undefined && item.status !== null"
                  class="absolute right-0 top-0 z-10 rounded-bl px-1.5 py-0.5 text-[9px] font-medium text-white shadow-sm"
                  :class="[
                    item.status === PROGRESS_STATUS.NOT_STARTED
                      ? 'bg-gray-400'
                      : '',
                    item.status === PROGRESS_STATUS.IN_PROGRESS
                      ? 'bg-blue-500'
                      : '',
                    item.status === PROGRESS_STATUS.COMPLETED
                      ? 'bg-green-500'
                      : '',
                    item.status === PROGRESS_STATUS.ON_HOLD
                      ? 'bg-orange-500'
                      : '',
                  ]"
                >
                  {{ statusMap[item.status]?.label || '未知' }}
                </div>
              </div>

              <RankingBadges
                media="movie"
                :rankings="item.rankings"
                :work-id="item.creativeWorkId"
              />

              <!-- 日期信息 -->
              <time
                v-if="item.finishDate"
                class="mt-2 w-full truncate px-1 text-center text-[11px] text-gray-400"
                :datetime="item.finishDate"
                :title="item.finishDate"
              >
                {{ item.finishDate }}
              </time>
            </div>
          </div>
        </Spin>

        <!-- 加载更多提示 -->
        <div
          v-if="records.length > 0 && loading"
          class="py-4 text-center text-sm text-gray-400"
        >
          <span>加载中</span>
        </div>
        <Button
          v-else-if="listFailed"
          class="mx-auto my-4 block"
          @click="loadData(retryAppend)"
        >
          重试加载
        </Button>
      </div>
    </div>

    <!-- 悬浮新增按钮 -->
    <GlobalFloatBtn v-if="!rankingListId" @click="openFormModal()" />

    <!-- 表单模态框 -->
    <Modal
      v-if="!rankingListId"
      v-model:open="modalVisible"
      :width="isMobile ? 'calc(100vw - 32px)' : 560"
      :footer="null"
      :closable="false"
      :destroy-on-close="true"
      centered
    >
      <FormDrawerDemo
        :values="currentRow"
        @table-reload="tableReload"
        @close="closeFormModal"
      />
    </Modal>

    <Modal
      v-if="!rankingListId"
      v-model:open="importVisible"
      :submit-on-enter="false"
      title="导入豆瓣观影记录"
      :width="isMobile ? 'calc(100vw - 32px)' : 820"
      :footer="null"
      :destroy-on-close="true"
      centered
    >
      <ImportModal @close="importVisible = false" @imported="loadData()" />
    </Modal>
  </div>
</template>

<style scoped>
@keyframes movie-card-enter {
  0% {
    opacity: 0;
    transform: translateY(14px) scale(0.9);
  }

  70% {
    opacity: 1;
    transform: translateY(-2px) scale(1.025);
  }

  100% {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

.movie-card-enter:nth-child(-n + 8) {
  animation: movie-card-enter 0.25s cubic-bezier(0.22, 1, 0.36, 1) backwards;
}

.initial-loading-area {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100%;
  max-height: none;
}

@media (prefers-reduced-motion: reduce) {
  .movie-card-enter:nth-child(-n + 8) {
    animation: none;
  }
}

.status-filter :deep(.ant-select-selection-item) {
  padding-inline-start: 2px;
  color: inherit;
  background: transparent;
  border-color: transparent;
}

.status-filter :deep(.ant-select-selection-item-remove) {
  color: currentcolor;
  opacity: 0.45;
}

.line-clamp-2 {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
}
</style>
