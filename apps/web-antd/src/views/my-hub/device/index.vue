<script setup lang="ts">
import type { DeviceRecord } from '#/api/core/device';

import { computed, nextTick, ref, watch } from 'vue';

import { VbenIcon } from '@vben/common-ui';

import {
  DeleteOutlined,
  ReloadOutlined,
  VerticalAlignTopOutlined,
} from '@ant-design/icons-vue';
import {
  Button as AButton,
  Card as ACard,
  Empty as AEmpty,
  Pagination as APagination,
  Popconfirm as APopconfirm,
  Spin as ASpin,
  FloatButton,
} from 'ant-design-vue';

import { getDevice } from '#/api/core/device';
import { AppModal as AModal } from '#/components/app-modal';
import GlobalFloatBtn from '#/components/global-float-btn/index.vue';
import ItemOrderButton from '#/components/ItemOrderButton.vue';
import ItemPin from '#/components/ItemPin.vue';
import ItemPreferenceStatus from '#/components/ItemPreferenceStatus.vue';
import { deviceTypeVisual } from '#/utils/device-type-visual';

import { useRecordDeepLink } from '../composables/useRecordDeepLink';
import DeviceCover from './DeviceCover.vue';
import { useDeviceCovers } from './deviceCovers';
import DeviceEditorModal from './DeviceEditorModal.vue';
import DeviceFilterBar from './DeviceFilterBar.vue';
import { useDeviceList } from './useDeviceList';

const AFloatButtonBackTop = FloatButton.BackTop;
const {
  applyFilters,
  filters,
  filtered,
  sort,
  statusFilter,
  toggleStatus,
  statsLoading,
  statsFailed,
  electronics,
  fetchPage,
  orderingDisabled,
  summary,
  total,
  tabKey,
  tabList,
  typeOptions,
  pageSize,
  page,
  listLoading,
  showSkeleton,
  loadFailed,
  isDeleting,
  onTabChange,
  onPageChange,
  refresh,
  retry,
  handleDelete,
} = useDeviceList();
const covers = useDeviceCovers();
const container = ref<HTMLElement>();
const visible = ref(false);
const selectedDevice = ref<DeviceRecord>();
const {
  deepLinkLoading,
  deepLinkError,
  deepLinkResetVersion,
  deepLinkRecord,
  cancelDeepLink,
  retryDeepLink,
} = useRecordDeepLink('/my-hub/device', getDevice);

function showModal(item?: DeviceRecord) {
  if (item && isDeleting(item.id)) return;
  selectedDevice.value = item;
  visible.value = true;
}
function handleCancel() {
  visible.value = false;
  selectedDevice.value = undefined;
}
watch(deepLinkResetVersion, handleCancel, { flush: 'sync' });
watch(deepLinkRecord, (record) => {
  if (record) showModal(record);
  else handleCancel();
});

const visuals = computed(
  () =>
    new Map(
      typeOptions.value.map((item) => [
        item.id,
        deviceTypeVisual(item.icon, item.color),
      ]),
    ),
);
function deviceVisual(type?: string) {
  return visuals.value.get(type ?? '') ?? deviceTypeVisual();
}
const statuses: Record<string, { class: string; label: string }> = {
  1: { label: '使用中', class: 'status-using' },
  2: { label: '已损坏', class: 'status-damaged' },
  3: { label: '已送人', class: 'status-processed' },
  4: { label: '吃灰中', class: 'status-idle' },
};
function status(value?: string) {
  return statuses[value ?? '1'] ?? statuses[1]!;
}
const statusOptions = [
  ['1', 'usingCount'],
  ['4', 'idleCount'],
  ['2', 'damagedCount'],
  ['3', 'givenCount'],
] as const;
function amount(value?: null | number | string) {
  return value == null ? '—' : Number(value).toFixed(2);
}
async function changePage(value: number) {
  await onPageChange(value);
  await nextTick();
  if (page.value === value && !listLoading.value)
    container.value?.scrollIntoView({ block: 'start' });
}
</script>

<template>
  <ACard
    class="device-page"
    style="width: 100%"
    :tab-list="tabList"
    :active-tab-key="tabKey"
    @tab-change="onTabChange"
  >
    <template #tabBarExtraContent>
      <AButton
        v-if="loadFailed"
        type="text"
        aria-label="重试加载设备"
        @click="retry"
      >
        <ReloadOutlined />
        <span v-if="statsFailed" class="ml-1 text-sm text-destructive"
          >统计加载失败</span
        >
      </AButton>
      <ASpin
        v-else-if="listLoading || statsLoading"
        size="small"
        aria-label="加载中"
      />
    </template>
    <AModal
      :open="deepLinkLoading || deepLinkError"
      :footer="null"
      aria-label="打开详情"
      @update:open="cancelDeepLink"
    >
      <div class="flex min-h-32 items-center justify-center">
        <ASpin v-if="deepLinkLoading" aria-label="加载中" />
        <AButton v-else @click="retryDeepLink">重新加载详情</AButton>
      </div>
    </AModal>
    <div ref="container" class="electronics-container">
      <DeviceEditorModal
        v-if="visible"
        v-model:open="visible"
        :record="selectedDevice"
        :initial-type="tabKey"
        @saved="refresh()"
        @deleted="refresh"
      />

      <DeviceFilterBar
        :filters="filters"
        :sort="sort"
        :status-filter="statusFilter"
        @apply="applyFilters"
      >
        <template #order>
          <ItemOrderButton
            label="设备"
            resource="/device"
            :items="electronics"
            :disabled="orderingDisabled"
            :temporary-sort="!!sort"
            :page="page"
            :page-size="pageSize"
            :total="total"
            :load-page="fetchPage"
            @ordered="electronics = $event"
          >
            <template #default="{ row }">
              {{ [row.spec, row.purchaseDate].filter(Boolean).join(' · ') }}
            </template>
          </ItemOrderButton>
        </template>
      </DeviceFilterBar>
      <div class="stats-row" :aria-busy="statsLoading">
        <div class="stat-card">
          <div class="stat-label">总资产</div>
          <div class="stat-value accent">¥ {{ amount(summary?.amount) }}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">资产数量</div>
          <div class="stat-value">{{ summary?.count ?? '—' }} 个</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">每日成本</div>
          <div class="stat-value">¥ {{ amount(summary?.dailyCost) }}</div>
        </div>
        <div class="stat-card status-card">
          <div class="stat-label">设备状态</div>
          <div class="status-tags" role="group" aria-label="设备状态筛选">
            <button
              v-for="[code, field] in statusOptions"
              :key="code"
              type="button"
              class="status-tag"
              :class="status(code).class"
              :aria-pressed="statusFilter === code"
              @click="toggleStatus(code)"
            >
              {{ status(code).label }} {{ summary?.[field] ?? '—' }}
            </button>
          </div>
        </div>
      </div>
      <AEmpty v-if="showSkeleton && !listLoading" description="设备加载失败" />
      <div
        v-else-if="showSkeleton"
        class="electronics-grid"
        :aria-busy="listLoading"
      >
        <div
          v-for="n in 10"
          :key="n"
          class="electronics-card skeleton-card"
          aria-hidden="true"
        >
          <div class="card-image image-loading-shimmer bg-secondary"></div>
          <div class="card-content">
            <div class="mb-4 h-5 w-3/4 rounded bg-secondary"></div>
            <div
              v-for="line in 4"
              :key="line"
              class="mb-3 h-4 rounded bg-secondary"
            ></div>
          </div>
        </div>
      </div>
      <AEmpty
        v-else-if="electronics.length === 0"
        :description="filtered ? '没有符合条件的设备' : '暂无设备'"
      />
      <div v-else class="electronics-grid" :aria-busy="listLoading">
        <div
          v-for="item in electronics"
          :key="item.id"
          class="electronics-card"
          @click="showModal(item)"
        >
          <div class="card-image">
            <DeviceCover
              :file-id="item.fileId"
              :name="item.name"
              :covers="covers"
            >
              <div class="default-icon" aria-hidden="true">
                <VbenIcon
                  :icon="deviceVisual(item.type).icon"
                  :style="{ color: deviceVisual(item.type).color }"
                  class="device-type-icon"
                />
              </div>
            </DeviceCover>
            <ItemPin v-if="item.isPinned === 1" />
            <APopconfirm
              title="确定要删除这个设备吗？"
              ok-text="确定"
              cancel-text="取消"
              :ok-button-props="{ loading: isDeleting(item.id) }"
              @confirm="handleDelete(item)"
            >
              <AButton
                class="delete-btn"
                type="text"
                danger
                :loading="isDeleting(item.id)"
                :aria-label="`删除设备：${item.name}`"
                @click.stop
              >
                <DeleteOutlined />
              </AButton>
            </APopconfirm>
          </div>
          <div class="card-content">
            <h3>{{ item.name }}</h3>
            <p v-if="item.spec" class="spec">{{ item.spec }}</p>
            <p class="price flex flex-wrap items-center gap-1">
              <span>¥ {{ item.purchasePrice ?? '—' }}</span>
              <ItemPreferenceStatus
                class="ml-auto"
                compact
                :rating="item.rating"
              />
            </p>
            <p class="purchase-date">
              购买时间: {{ item.purchaseDate ?? '—' }}
            </p>
            <p class="usage-days">已使用: {{ item.usaDay ?? '—' }} 天</p>
            <div class="card-footer">
              <p class="avg-cost">
                日均: {{ item.dailyCost?.toFixed(2) ?? '—' }} 元/天
              </p>
              <span class="status-badge" :class="status(item.status).class">
                {{ status(item.status).label }}
              </span>
            </div>
          </div>
        </div>
      </div>
      <APagination
        v-if="!showSkeleton && total > pageSize"
        class="mt-5 flex flex-wrap justify-center"
        :current="page"
        :page-size="pageSize"
        :total="total"
        :show-size-changer="false"
        responsive
        @change="changePage"
      />
      <GlobalFloatBtn @click="showModal()" />

      <AFloatButtonBackTop :visibility-height="400" class="global-backtop-btn">
        <template #icon>
          <VerticalAlignTopOutlined />
        </template>
      </AFloatButtonBackTop>
    </div>
  </ACard>
</template>

<style scoped>
.device-page :deep(.ant-card-head),
.device-page :deep(.ant-tabs-nav::before) {
  border-bottom: 0;
}

.electronics-container {
  position: relative;
  container-type: inline-size;
  padding: 10px;
  margin: 0 auto;
}

.electronics-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 20px;

  /* 动态控制每行显示个数 */
}

.electronics-card {
  display: flex;
  flex-direction: column;
  min-width: 0;
  overflow: hidden;
  border: 1px solid #e0e0e0;
  border-radius: 8px;
  transition: box-shadow 0.3s ease;

  /* 添加这个属性防止内容溢出 */
}

.electronics-card:hover {
  box-shadow: 0 10px 20px rgb(0 0 0 / 10%);
}

.card-image {
  position: relative;
  width: 100%;
  padding-top: 75%;

  /* 4:3 图片区域，完整展示图片并减少卡片高度。 */
  overflow: hidden;
}

.card-image :deep(.device-img) {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  object-fit: contain;
  background-color: hsl(var(--secondary, 210 10% 96%));
  animation: img-fade-in 0.35s ease-out;
}

@keyframes img-fade-in {
  from {
    opacity: 0;
  }

  to {
    opacity: 1;
  }
}

.card-content {
  position: relative;
  display: flex;
  flex: 1;
  flex-direction: column;
  padding: 12px;
}

.card-footer {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 8px;
  align-items: center;
  justify-content: space-between;
  margin-top: auto;
}

.delete-btn {
  position: absolute;
  right: 10px;
  bottom: 10px;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  padding: 0;
  background-color: rgb(255 255 255 / 90%);
  border-radius: 50%;
  box-shadow: 0 2px 8px rgb(0 0 0 / 15%);
  opacity: 0;
  transition: all 0.3s ease;
}

.electronics-card:hover .delete-btn {
  opacity: 1;
  transform: scale(1.1);
}

.card-content h3 {
  margin: 0 0 5px;
  font-size: 16px;
  overflow-wrap: anywhere;
}

.spec {
  overflow-wrap: anywhere;
  margin: 0 0 5px;
  font-size: 12px;
  color: #888;
}

.price {
  margin: 5px 0;
  font-weight: bold;
}

.purchase-date {
  margin: 5px 0;
  font-size: 14px;
  color: #666;
}

.usage-days {
  margin: 5px 0;
  font-size: 14px;
  color: #666;
}

.default-icon {
  position: absolute;
  top: 0;
  left: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  color: hsl(var(--muted-foreground, 215 14% 53%));
  background-color: hsl(var(--secondary, 210 10% 96%));
}

.default-icon .device-type-icon {
  width: 64px;
  height: 64px;
}

/* 添加新的样式 */
.avg-cost {
  margin: 5px 0;
  font-size: 12px;
  font-weight: 500;
  color: hsl(var(--muted-foreground));
}

.status-badge {
  flex-shrink: 0;
  padding: 2px 8px;
  margin-left: auto;
  font-size: 12px;
  white-space: nowrap;
  border-radius: 10px;
}

/* 与 Mobile devices.uvue 的状态色一致，卡片与统计共用。 */
.status-using {
  color: #389367;
  background-color: rgb(56 147 103 / 14%);
}

.status-idle {
  color: #aa801a;
  background-color: rgb(170 128 26 / 14%);
}

.status-damaged {
  color: #bd5050;
  background-color: rgb(189 80 80 / 14%);
}

.status-processed {
  color: #687385;
  background-color: rgb(104 115 133 / 14%);
}

.stats-row {
  display: flex;
  gap: 16px;
  margin-bottom: 20px;
}

.stat-card {
  flex: 1;
  min-width: 0;
  background: hsl(var(--card));
  border: 1px solid hsl(var(--border));
  border-radius: 8px;
  padding: 16px 20px;
  transition: box-shadow 0.3s;
}

.stat-card:hover {
  box-shadow: 0 2px 12px hsl(var(--foreground) / 5%);
}

.stat-card .stat-label {
  font-size: 13px;
  color: hsl(var(--muted-foreground));
  margin-bottom: 6px;
}

.stat-card .stat-value {
  overflow-wrap: anywhere;
  font-size: 22px;
  font-weight: 600;
  color: hsl(var(--foreground));
}

.stat-card .stat-value.accent {
  color: hsl(var(--primary));
}

.stat-card.status-card {
  flex: 1.3;
}

.status-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.status-tag {
  display: inline-block;
  min-height: 28px;
  padding: 2px 9px;
  font-size: 12px;
  cursor: pointer;
  border: 1px solid transparent;
  border-radius: 10px;
  white-space: nowrap;
}

.status-tag:hover,
.status-tag[aria-pressed='true'] {
  border-color: currentcolor;
}

.status-tag[aria-pressed='true'] {
  box-shadow: inset 0 0 0 1px currentcolor;
}

.status-tag:focus-visible {
  outline: 2px solid currentcolor;
  outline-offset: 2px;
}

@container (max-width: 760px) {
  .stats-row {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
  }

  .stat-card {
    padding: 10px 12px;
  }

  .stat-card .stat-value {
    font-size: 18px;
  }
}

@media screen and (max-width: 1024px) {
  .electronics-grid {
    grid-template-columns: repeat(auto-fill, minmax(160px, 190px));
    justify-content: center;
  }
}

@media screen and (max-width: 768px) {
  /* 覆盖 Ant Design Card 样式 */
  :deep(.ant-card-body) {
    padding: 12px !important;
  }

  :deep(.ant-card-head) {
    min-height: 46px;
    padding: 0 12px !important;
  }

  :deep(.ant-tabs-tab) {
    padding: 8px 0 !important;
    margin: 0 12px 0 0 !important;
  }

  .skeleton-card:nth-child(n + 5) {
    display: none;
  }

  .electronics-grid {
    gap: 12px;
  }

  .electronics-container {
    padding: 0;
  }

  .stats-row {
    margin-bottom: 12px;
  }

  .status-tag {
    font-size: 11px;
  }

  .card-content {
    padding: 8px;
  }

  .card-content h3 {
    margin-bottom: 5px;
    font-size: 14px;
  }

  .price,
  .purchase-date,
  .usage-days,
  .avg-cost {
    margin: 2px 0;
    font-size: 12px;
  }

  /* 隐藏部分不重要的信息以节省空间，或者调整显示 */
  .purchase-date {
    display: none;
  }

  .status-badge {
    padding: 1px 6px;
    font-size: 10px;
  }

  .delete-btn {
    display: none;
  }
}

@media screen and (max-width: 480px) {
  .electronics-grid {
    grid-template-columns: repeat(2, minmax(0, 190px));
  }
}
</style>
