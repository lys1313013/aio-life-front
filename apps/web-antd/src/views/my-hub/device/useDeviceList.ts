import type { DeviceRecord } from '#/api/core/device';
import type { UserDictDataEntity } from '#/api/core/userDictType';
import type { DeviceStatisticsVO } from '#/api/payload';

import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue';

import dayjs from 'dayjs';

import { deleteData, getDeviceStatistics, query } from '#/api/core/device';
import { getByDictType } from '#/api/core/userDictType';

const pageSize = 30;
interface Target {
  page: number;
  type: string;
}

function withCosts(item: DeviceRecord) {
  const end = item.endDate ? dayjs(item.endDate) : dayjs().startOf('day');
  const usaDay = item.purchaseDate
    ? Math.max(1, end.diff(dayjs(item.purchaseDate), 'day'))
    : null;
  const dailyCost =
    item.purchasePrice == null || usaDay == null
      ? null
      : Number(item.purchasePrice) / usaDay;
  return { ...item, usaDay, dailyCost };
}

export function useDeviceList() {
  const typeOptions = shallowRef<UserDictDataEntity[]>([]);
  const typesFailed = ref(false);
  const statistics = shallowRef<DeviceStatisticsVO[]>([]);
  const statsFailed = ref(false);
  const current = shallowRef<Target>({ type: '', page: 1 });
  const pending = shallowRef<Target>();
  const failed = shallowRef<Target>();
  const electronics = shallowRef<ReturnType<typeof withCosts>[]>([]);
  const total = ref(0);
  const loaded = ref(false);
  const deleting = ref(new Set<string>());
  const target = computed(() => pending.value ?? current.value);
  const tabKey = computed(() => target.value.type);
  const summary = computed(() =>
    statistics.value.find((row) => row.type === tabKey.value),
  );
  const tabList = computed(() => {
    const used = new Set(statistics.value.map((row) => row.type));
    return [
      { key: '', tab: '全部' },
      ...typeOptions.value
        .filter((item) => used.has(item.id))
        .map((item) => ({ key: item.id, tab: item.dictLabel || item.label })),
    ];
  });
  let revision = 0;
  let statsRevision = 0;
  let disposed = false;

  async function loadTypes() {
    typesFailed.value = false;
    try {
      const result = await getByDictType('device_type');
      if (!disposed) typeOptions.value = result.dictDetailList;
    } catch {
      if (!disposed) typesFailed.value = true;
    }
  }

  async function loadStatistics() {
    const request = ++statsRevision;
    statsFailed.value = false;
    try {
      const result = await getDeviceStatistics();
      if (request !== statsRevision) return;
      if (!result.some((row) => row.type === ''))
        throw new Error('缺少设备总计');
      statistics.value = result;
    } catch {
      if (request === statsRevision) statsFailed.value = true;
    }
  }

  // 仅在成功时一起提交页码、分类和数据。失败后仍可重试原目标页。
  async function loadPage(next: Target) {
    const request = ++revision;
    pending.value = next;
    failed.value = undefined;
    try {
      const { page, type } = next;
      const result = await query({ page, pageSize, ...(type ? { type } : {}) });
      if (request !== revision) return;
      if (type && result.total === 0) {
        return await loadPage({ type: '', page: 1 });
      }
      const last = Math.max(1, Math.ceil(result.total / pageSize));
      if (page > last) return await loadPage({ type, page: last });
      electronics.value = result.items.map((row) => withCosts(row));
      total.value = result.total;
      current.value = next;
      loaded.value = true;
    } catch {
      if (request === revision) failed.value = next;
    } finally {
      if (request === revision) pending.value = undefined;
    }
  }

  function retry() {
    if (typesFailed.value) void loadTypes();
    if (statsFailed.value) void loadStatistics();
    if (failed.value) void loadPage(failed.value);
  }

  function refresh(deletedId?: string) {
    if (disposed) return;
    let next = target.value;
    if (deletedId && electronics.value.some((row) => row.id === deletedId)) {
      electronics.value = electronics.value.filter(
        (row) => row.id !== deletedId,
      );
      total.value--;
      // 删除末页唯一一条时直接回退，其他写入引起的页码变化由查询结果校正。
      if (!pending.value && electronics.value.length === 0) {
        next =
          total.value === 0
            ? { type: '', page: 1 }
            : { type: next.type, page: Math.max(1, next.page - 1) };
      }
    }
    return Promise.all([loadPage(next), loadStatistics()]);
  }

  async function handleDelete(item: DeviceRecord) {
    if (deleting.value.has(item.id)) return false;
    deleting.value.add(item.id);
    try {
      await deleteData(item.id);
      await refresh(item.id);
      return true;
    } catch {
      return false;
    } finally {
      deleting.value.delete(item.id);
    }
  }

  onMounted(() => {
    void loadTypes();
    void refresh();
  });
  onBeforeUnmount(() => {
    disposed = true;
    revision++;
    statsRevision++;
  });

  return {
    electronics,
    summary,
    total,
    tabKey,
    tabList,
    typeOptions,
    pageSize,
    page: computed(() => target.value.page),
    listLoading: computed(() => !!pending.value),
    showSkeleton: computed(
      () => !loaded.value || current.value.type !== tabKey.value,
    ),
    loadFailed: computed(
      () => !!failed.value || typesFailed.value || statsFailed.value,
    ),
    isDeleting: (id: string) => deleting.value.has(id),
    onTabChange: (type: string) => loadPage({ type, page: 1 }),
    onPageChange: (page: number) => loadPage({ type: tabKey.value, page }),
    refresh,
    retry,
    handleDelete,
  };
}
