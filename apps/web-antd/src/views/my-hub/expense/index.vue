<script lang="ts" setup>
import type { VbenFormProps } from '#/adapter/form';
import type { VxeGridProps } from '#/adapter/vxe-table';
import type { ExpenseDeviceChange } from '#/api/core/expense-device';

import type { ExpenseTag } from '#/api/core/expense-tag';
import type { ExpenseTagSummaryVO } from '#/api/payload';
import { batchTags, tagSummary } from '#/api/core/expense-tag';
import { AppModal } from '#/components/app-modal';
import { updateRowLabels } from '#/components/finance-entry/expense-tag-events';
import ExpenseTagPills from '#/components/finance-entry/ExpenseTagPills.vue';
import { useExpenseTags } from '#/components/finance-entry/use-expense-tags';
import { computed, onMounted, ref } from 'vue';

import { usePreferences } from '@vben/preferences';

import {
  ColumnWidthOutlined,
  DeleteOutlined,
  TagsOutlined,
  EditOutlined,
} from '@ant-design/icons-vue';
import {
  Button,
  Empty,
  message,
  Popconfirm,
  Radio,
  Select,
  Spin,
} from 'ant-design-vue';

import { useVbenModal } from '#/adapter/modal';
import { useVbenVxeGrid } from '#/adapter/vxe-table';
import { deleteBatch, deleteData, query } from '#/api/core/expense';
import { getByDictType } from '#/api/core/userDictType';
import FormModalDemo from '#/components/finance-entry/ExpenseFormModal.vue';
import GlobalFloatBtn from '#/components/global-float-btn/index.vue';

import {
  latestLedgerQuery,
  ledgerOrder,
  loadLedgerPage,
} from '../components/ledger-grid';
import TransactionDashboard from '../components/TransactionDashboard.vue';

interface RowType {
  id: string;
  tags: ExpenseTag[];
  category: string;
  color: string;
  price: string;
  productName: string;
  releaseDate: string;
  bookkeepingAmount: number;
  expenseTypeId: string;
  payTypeId: string;
  remark: string;
  expenseDate: string;
  expenseTime?: string;
  expenseDesc: string;
  counterparty: string;
  transactionId: string;
  createTime: string;
  updateTime: string;
}

let deviceRevision = 0;
const deviceChanges = new Map<
  string,
  ExpenseDeviceChange & { revision: number }
>();
function updateDevice(change: ExpenseDeviceChange) {
  deviceChanges.set(change.expenseId, {
    ...change,
    revision: ++deviceRevision,
  });
  const { fullData } = gridApi.grid.getTableData();
  const row = fullData.find((item) => item.id === change.expenseId);
  if (row)
    Object.assign(row, {
      deviceId: change.deviceId,
      deviceName: change.deviceName,
    });
}

const dashboardRef = ref<InstanceType<typeof TransactionDashboard>>();

const { isMobile } = usePreferences();

const dictOptions = ref<Array<any>>([]);
const payTypeOptions = ref<Array<any>>([]);

const loadExpTypes = async () => {
  try {
    const res = await getByDictType('exp_type');
    dictOptions.value = res.dictDetailList.map((item) => ({
      ...item,
      label: item.dictLabel || item.label,
      value: item.dictValue || item.value,
    }));
  } catch (error) {
    console.error('加载类型失败:', error);
  }
};

const loadPayTypes = async () => {
  try {
    const res = await getByDictType('pay_type');
    payTypeOptions.value = res.dictDetailList.map((item) => ({
      ...item,
      label: item.dictLabel || item.label,
      value: item.dictValue || item.value,
    }));
  } catch (error) {
    console.error('加载支付方式失败:', error);
  }
};

// 添加一个计算属性或方法来查找标签
const getIncomeTypeLabel = (value: any) => {
  // 将 value 转换为字符串以匹配 dictOptions 中的值
  const option = dictOptions.value.find(
    (item) => String(item.id) === String(value),
  );
  return option ? option.label : String(value);
};

// 获取支付方式标签
const getPayTypeLabel = (value: any) => {
  const option = payTypeOptions.value.find(
    (item) => String(item.id) === String(value),
  );
  return option ? option.label : String(value);
};

// 在组件挂载时加载值集数据
onMounted(async () => {
  await loadExpTypes();
  await loadPayTypes();
});

const [FormModal, formModalApi] = useVbenModal({
  connectedComponent: FormModalDemo,
});

const year = ref<number | 'all'>(new Date().getFullYear());
const batchOpen = ref(false),
  summaryOpen = ref(false),
  tagging = ref(false);
const action = ref('ADD'),
  batchIds = ref<string[]>([]),
  chosen = ref<string[]>([]);
const tagChanges = new Map<string, { tags: ExpenseTag[]; revision: number }>();
let tagRevision = 0;
const {
  catalog,
  options,
  load: loadTags,
  loading: tagsLoading,
  failed: tagsFailed,
} = useExpenseTags((tag, removed) => {
  if (!gridApi.grid?.getTableData) return;
  updateRowLabels(gridApi.grid.getTableData().fullData, tag, removed);
  tagRevision++;
  if (removed) void removeDeletedFilter(tag.id);
});
async function removeDeletedFilter(id: string) {
  const filters = await gridApi.formApi.getValues();
  if (filters.tagIds?.includes(id)) {
    await gridApi.formApi.setFieldValue(
      'tagIds',
      filters.tagIds.filter((value: string) => value !== id),
    );
  }
}
const batchOptions = computed(() =>
  options.value.filter(
    (_, index) =>
      action.value === 'REMOVE' || catalog.value[index]?.isEnabled === 1,
  ),
);
const summary = ref<ExpenseTagSummaryVO[]>([]);
const summaryError = ref(false),
  summaryBusy = ref(false);
let summaryRequest = 0;
async function openSummary() {
  summary.value = [];
  summaryOpen.value = true;
  const current = ++summaryRequest;
  summaryBusy.value = true;
  summaryError.value = false;
  try {
    const rows = await tagSummary(
      year.value === 'all' ? undefined : year.value,
    );
    if (current === summaryRequest) summary.value = rows;
  } catch {
    if (current === summaryRequest) summaryError.value = true;
  } finally {
    if (current === summaryRequest) summaryBusy.value = false;
  }
}
function openBatch() {
  batchIds.value = gridApi.grid
    .getCheckboxRecords()
    .map((item: RowType) => item.id);
  if (!batchIds.value.length) {
    message.info('请先选择支出');
    return;
  }
  chosen.value = [];
  action.value = 'ADD';
  batchOpen.value = true;
  void loadTags();
}
async function submitBatch() {
  if (
    tagging.value ||
    !chosen.value.length ||
    tagsFailed.value ||
    tagsLoading.value
  )
    return;
  tagging.value = true;
  try {
    const changes = await batchTags({
      action: action.value,
      expenseIds: [...batchIds.value],
      tagIds: [...chosen.value],
    }).catch(() => null);
    if (!changes) return;
    const { fullData } = gridApi.grid.getTableData();
    for (const change of changes) {
      const row = fullData.find((item) => item.id === change.id);
      const tags = change.tags as ExpenseTag[];
      if (row) row.tags = tags;
      tagChanges.set(change.id!, { tags, revision: ++tagRevision });
    }
    batchOpen.value = false;
    gridApi.grid.clearCheckboxRow();
    const filters = await gridApi.formApi.getValues();
    if (
      filters.tagIds?.length ||
      ['TAGGED', 'UNTAGGED'].includes(filters.tagMatchMode)
    )
      await gridApi.query();
  } finally {
    tagging.value = false;
  }
}
const formOptions: VbenFormProps = {
  // 默认展开
  collapsed: isMobile.value,
  schema: [
    // 搜索
    {
      component: 'Select',
      componentProps: {
        placeholder: '请选择',
        options: dictOptions, // 绑定类型选项
        allowClear: true, // 添加清除选项功能
        showSearch: true, // 支持输入查询
        optionFilterProp: 'label', // 按标签过滤
        fieldNames: { label: 'label', value: 'id' }, // 指定 label 和 value 的字段名
      },
      fieldName: 'expenseTypeId',
      label: '类型',
    },
    {
      component: 'Select',
      componentProps: {
        placeholder: '请选择支付方式',
        options: payTypeOptions, // 绑定支付方式选项
        allowClear: true, // 添加清除选项功能
        showSearch: true, // 支持输入查询
        optionFilterProp: 'label', // 按标签过滤
        fieldNames: { label: 'label', value: 'id' }, // 指定 label 和 value 的字段名
      },
      fieldName: 'payTypeId',
      label: '支付方式',
    },
    {
      component: 'Select',
      fieldName: 'tagIds',
      label: '标签',
      dependencies: {
        triggerFields: ['tagMatchMode'],
        disabled: (values) =>
          ['TAGGED', 'UNTAGGED'].includes(values.tagMatchMode),
      },
      componentProps: {
        allowClear: true,
        showSearch: true,
        mode: 'multiple',
        optionFilterProp: 'label',
        placeholder: '选择标签',
        options,
        loading: tagsLoading,
        onDropdownVisibleChange: (opened: boolean) => {
          if (opened) void loadTags();
        },
      },
    },
    {
      component: 'Select',
      fieldName: 'tagMatchMode',
      label: '标签匹配',
      defaultValue: 'ANY',
      componentProps: {
        options: [
          { value: 'ANY', label: '包含任意' },
          { value: 'ALL', label: '全部包含' },
          { value: 'EXCLUDE', label: '排除所选' },
          { value: 'TAGGED', label: '有标签' },
          { value: 'UNTAGGED', label: '无标签' },
        ],
      },
    },
    {
      component: 'RangePicker',
      componentProps: {
        placeholder: ['开始日期', '结束日期'],
        format: 'YYYY-MM-DD',
        valueFormat: 'YYYY-MM-DD',
        style: { width: '100%' },
      },
      fieldName: 'expenseTimeRange',
      label: '日期区间',
    },
    {
      component: 'Input',
      fieldName: 'counterparty',
      label: '交易对方',
    },
    {
      component: 'Input',
      fieldName: 'expenseDesc',
      label: '交易描述',
    },
    {
      component: 'Input',
      fieldName: 'remark',
      label: '备注',
    },
  ],
  // 控制表单是否显示折叠按钮
  showCollapseButton: true,
  submitButtonOptions: {
    content: '查询',
  },
  // 是否在字段值改变时提交表单
  submitOnChange: true,
  // 按下回车时提交表单
  submitOnEnter: true,
};

const loadLatest = latestLedgerQuery<Awaited<ReturnType<typeof query>>>();
const totalAmount = ref<string>();

const gridOptions: VxeGridProps<RowType> = {
  border: true, // 表格是否显示边框
  stripe: true, // 是否显示斑马纹
  maxHeight: 800, // 表格最大高度
  checkboxConfig: {
    isShiftKey: true,
  },
  columns: [
    { type: 'checkbox', title: '', width: 60 },
    { title: '序号', type: 'seq', width: 50 },
    {
      field: 'transactionAmount',
      cellType: 'number',
      title: '交易金额',
      sortable: true,
      headerAlign: 'center',
      align: 'right',
      width: 100,
      formatter: ({ cellValue }) => {
        if (cellValue === null || cellValue === undefined) {
          return '';
        }
        return Number(cellValue).toFixed(2);
      },
    },
    {
      field: 'bookkeepingAmount',
      cellType: 'number',
      title: '记账金额',
      sortable: true,
      headerAlign: 'center',
      align: 'right',
      width: 100,
      formatter: ({ cellValue }) => {
        if (cellValue === null || cellValue === undefined) {
          return '';
        }
        return Number(cellValue).toFixed(2);
      },
    },
    {
      field: 'expenseTypeId',
      title: '类型',
      sortable: true,
      width: 100,
      formatter: ({ cellValue }) => {
        return getIncomeTypeLabel(cellValue);
      },
    },
    {
      field: 'payTypeId',
      title: '支付方式',
      sortable: true,
      width: 100,
      formatter: ({ cellValue }) => {
        return getPayTypeLabel(cellValue);
      },
    },
    {
      field: 'tags',
      title: '标签',
      width: 180,
      slots: { default: 'tags' },
    },
    {
      field: 'deviceName',
      title: '关联设备',
      width: 160,
      slots: { default: 'device' },
    },
    { field: 'remark', title: '备注', sortable: true, width: 100 },
    {
      field: 'expenseDate',
      title: '日期',
      sortable: true,
      width: 180,
      formatter: ({ row }) =>
        [row.expenseDate, row.expenseTime?.slice(0, 5)].filter(Boolean).join(' '),
    },
    { field: 'expenseDesc', title: '交易描述', sortable: true, width: 200 },
    { field: 'counterparty', title: '交易对方', sortable: true, width: 150 },
    { field: 'transactionId', title: '交易号', sortable: true, width: 200 },
    {
      field: 'transactionStatus',
      title: '交易状态',
      sortable: true,
      width: 200,
    },
    {
      field: 'merchantOrderNo',
      title: '商家订单号',
      sortable: true,
      width: 200,
    },
    {
      field: 'action',
      slots: { default: 'action' },
      fixed: 'right',
      title: '操作',
      width: 100,
    },
  ],
  sortConfig: { remote: true },
  showFooter: true,
  footerMethod: ({ columns }) =>
    totalAmount.value == null
      ? []
      : [
          columns.map((column) => {
            if (column.type === 'seq') return '合计';
            return column.field === 'bookkeepingAmount'
              ? totalAmount.value
              : '';
          }),
        ],
  keepSource: true,
  pagerConfig: {
    pageSize: 50,
    pageSizes: [10, 20, 30, 50, 100, 200],
  },
  proxyConfig: {
    sort: true,
    ajax: {
      query: async ({ page, sort }, formValues) => {
        const response = await loadLatest(async () => {
          const startedRevision = deviceRevision;
          const startedTagRevision = tagRevision;
          // 处理查询条件
          const processedCondition = processQueryCondition(formValues);
          const result = await loadLedgerPage(
            page.currentPage,
            page.pageSize,
            (current) =>
              query({
                page: current,
                pageSize: page.pageSize,
                condition: { ...processedCondition, sort: ledgerOrder(sort) },
              }),
          );

          // 绑定期间返回的旧列表不能覆盖刚保存的关联。
          for (const row of result.items) {
            const labels = tagChanges.get(row.id);
            if (labels && labels.revision > startedTagRevision)
              row.tags = labels.tags;
            else if (startedTagRevision !== tagRevision && row.tags?.length)
              row.tags = row.tags.map(
                (t: ExpenseTag) =>
                  catalog.value.find((label) => label.id === t.id) ?? t,
              );
            const change = deviceChanges.get(row.id);
            if (change && change.revision > startedRevision) {
              Object.assign(row, {
                deviceId: change.deviceId,
                deviceName: change.deviceName,
              });
            }
          }
          return result;
        });
        totalAmount.value = response.totalAmount;
        return response;
      },
    },
  },
  toolbarConfig: {
    // 是否显示搜索表单控制按钮
    // @ts-ignore 正式环境时有完整的类型声明
    search: true,
    // 隐藏默认列配置按钮，使用自定义按钮
    custom: false,
  },
};

function openFormModal(row: RowType) {
  formModalApi
    .setData({
      // 表单值
      values: row,
    })
    .open();
}

function openAddFormModal() {
  formModalApi
    .setData({
      // 表单值
      values: { modelname: '' },
    })
    .open();
}

const deleteIds = ref<string[]>([]);
const deletingBatch = ref(false);

function toggleDeleteConfirm(open: boolean) {
  if (deletingBatch.value) return;
  deleteIds.value = open
    ? gridApi.grid.getCheckboxRecords().map((row) => row.id)
    : [];
  if (open && !deleteIds.value.length) message.info('请先选择支出');
}

async function submitDeleteData() {
  if (deletingBatch.value || !deleteIds.value.length) return;
  deletingBatch.value = true;
  try {
    const deleted = await deleteBatch({ idList: deleteIds.value });
    if (deleted === false) return message.error('记录未删除，请重试');
    await refreshExpense();
  } catch {
    // 请求层已提示，保留现有明细和统计。
  } finally {
    deletingBatch.value = false;
    deleteIds.value = [];
  }
}

const [Grid, gridApi] = useVbenVxeGrid({ formOptions, gridOptions } as any);

const openColumnConfig = () => {
  gridApi.grid?.openCustom();
};

const deleteRow = async (row: RowType) => {
  try {
    const deleted = await deleteData({ id: row.id });
    if (deleted === false) return message.error('记录未删除，请重试');
    await refreshExpense();
  } catch (error) {
    console.error('捕获异常：', error);
  }
};

// 处理查询条件，将日期区间转换为开始时间和结束时间
const processQueryCondition = (formValues: any) => {
  const condition = { ...formValues };
  if (['TAGGED', 'UNTAGGED'].includes(condition.tagMatchMode))
    delete condition.tagIds;
  else if (!condition.tagIds?.length) {
    delete condition.tagIds;
    delete condition.tagMatchMode;
  }
  // 处理日期区间
  if (condition.expenseTimeRange && Array.isArray(condition.expenseTimeRange)) {
    const [startTime, endTime] = condition.expenseTimeRange;
    if (startTime) {
      // 确保开始时间包含完整的时间部分
      condition.startTime = startTime.includes(' ')
        ? startTime
        : `${startTime} 00:00:00`;
    }
    if (endTime) {
      // 确保结束时间包含完整的时间部分
      condition.endTime = endTime.includes(' ')
        ? endTime
        : `${endTime} 23:59:59`;
    }
    // 删除原始的日期区间字段
    delete condition.expenseTimeRange;
  }
  return condition;
};

// 支出写入只返回成功标志，明细分页和看板统计各自按当前筛选更新。
async function refreshExpense(_record?: unknown, tagsOnly = false) {
  await Promise.all([
    gridApi.query(),
    tagsOnly ? undefined : dashboardRef.value?.refreshData(),
  ]);
}

const handleYearChange = (value: 'all' | number) => {
  year.value = value;
};
</script>

<template>
  <div class="vp-raw w-full">
    <FormModal
      @table-reload="refreshExpense()"
      @update-success="refreshExpense"
      @device-updated="updateDevice"
    />

    <AppModal
      v-model:open="batchOpen"
      :title="'已选 ' + batchIds.length + ' 笔'"
      :width="440"
      :confirm-loading="tagging"
      :ok-button-props="{
        disabled: !chosen.length || tagsFailed || tagsLoading,
      }"
      @ok="submitBatch"
    >
      <Radio.Group
        :disabled="tagging"
        v-model:value="action"
        class="mb-3"
        @change="chosen = []"
        ><Radio value="ADD">追加标签</Radio
        ><Radio value="REMOVE">移除标签</Radio></Radio.Group
      >
      <Select
        v-model:value="chosen"
        :disabled="tagging || tagsLoading"
        class="w-full"
        aria-label="批量选择标签"
        mode="multiple"
        :options="batchOptions"
        :loading="tagsLoading"
        option-filter-prop="label"
        placeholder="选择已有标签"
      />
      <Button v-if="tagsFailed" @click="loadTags">重试</Button>
    </AppModal>
    <AppModal
      v-model:open="summaryOpen"
      :title="(year === 'all' ? '全部年份' : year + ' 年') + ' · 标签统计'"
      :width="480"
      :footer="null"
    >
      <div class="mb-3 text-xs text-muted-foreground">
        同一笔记账金额可计入多个标签
      </div>
      <Button v-if="summaryError" @click="openSummary">重试</Button>
      <Spin v-else :spinning="summaryBusy">
        <div class="min-h-28">
          <Empty
            v-if="!summaryBusy && !summary.length"
            description="暂无标签支出"
          />
          <div
            v-for="item in summary"
            :key="item.tagId!"
            class="flex items-center gap-3 py-2"
          >
            <span class="min-w-0 flex-1 truncate">{{ item.name }}</span>
            <span class="text-muted-foreground"
              >{{ item.expenseCount }} 笔</span
            >
            <span class="tabular-nums">¥{{ item.totalAmount }}</span>
          </div>
        </div>
      </Spin>
    </AppModal>
    <!-- 支出看板 -->
    <TransactionDashboard
      ref="dashboardRef"
      type="expense"
      @year-change="handleYearChange"
    />
    <!-- 表格区域 -->
    <Grid :separator="false" viewport-fill="section">
      <template #toolbar-tools>
        <Button class="mr-2" type="primary" @click="openAddFormModal">
          新增
        </Button>
        <Popconfirm
          :open="deleteIds.length > 0"
          :title="`确认删除选中的 ${deleteIds.length} 笔支出？`"
          description="删除后无法撤销，关联的设备将解除绑定。"
          ok-text="删除"
          cancel-text="取消"
          :ok-button-props="{ danger: true, loading: deletingBatch }"
          @open-change="toggleDeleteConfirm"
          @confirm="submitDeleteData"
        >
          <Button class="mr-2" type="primary" danger>删除</Button>
        </Popconfirm>
        <Button type="text" aria-label="批量设置标签" @click="openBatch"
          ><TagsOutlined
        /></Button>
        <Button type="text" @click="openSummary">标签统计</Button>
        <Button class="ml-auto" type="text" @click="openColumnConfig">
          <ColumnWidthOutlined />
        </Button>
      </template>
      <template #tags="{ row }"><ExpenseTagPills :tags="row.tags" /></template>
      <template #device="{ row }">
        <span>{{ row.deviceName }}</span>
      </template>
      <template #action="{ row }">
        <Button
          type="link"
          size="small"
          aria-label="编辑支出"
          @click="openFormModal(row)"
        >
          <template #icon><EditOutlined /></template>
        </Button>
        <Popconfirm
          title="是否确认删除?"
          ok-text="是"
          cancel-text="否"
          @confirm="deleteRow(row)"
        >
          <Button type="link" size="small" danger>
            <template #icon><DeleteOutlined /></template>
          </Button>
        </Popconfirm>
      </template>
    </Grid>
    <GlobalFloatBtn @click="openAddFormModal" />
  </div>
</template>

<style scoped></style>
