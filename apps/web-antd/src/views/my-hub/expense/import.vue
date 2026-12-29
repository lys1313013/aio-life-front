<script lang="ts" setup>
import type { EchartsUIType } from '@vben/plugins/echarts';

import type { ParseContext, ParseResult, Transaction } from './importParser';
import type { BillDateRange } from './importValues';
import type { BillJob, BillReply } from './importWorker';

import type { VxeTableGridOptions } from '#/adapter/vxe-table';
import type { UserDictDataEntity } from '#/api/core/userDictType';
import type { ExpenseCreateReq } from '#/api/payload';

import {
  computed,
  nextTick,
  onBeforeUnmount,
  ref,
  shallowRef,
  triggerRef,
} from 'vue';

import { EchartsUI, useEcharts } from '@vben/plugins/echarts';

import { DeleteOutlined } from '@ant-design/icons-vue';
import { Button, Card, message, Popconfirm, Select } from 'ant-design-vue';

import { useVbenVxeGrid } from '#/adapter/vxe-table';
import { saveBatch } from '#/api/core/expense';
import { getByDictType } from '#/api/core/userDictType';
import { getImportRules } from '#/api/system/wechat-bill-rules';

import { BillImportError } from './importCsv';
import { includeBillTime, parseAmount } from './importValues';

type RowType = Transaction & {
  amountInput: number | string;
  previewKey: string;
};
let batch = 0;

const uploadAreaRef = ref<HTMLElement>();
const fileInputRef = ref<HTMLInputElement>();
const loading = ref(false);
const submitLoading = ref(false);
const resultsVisible = ref(false);
// 表格有独立行副本。原始预览按批次替换，金额编辑后显式更新合计和校验。
const transactions = shallowRef<RowType[]>([]);
const busy = computed(() => loading.value || submitLoading.value);
const canWrite = computed(() => !busy.value && transactions.value.length > 0);
const invalidAmount = computed(() =>
  transactions.value.some(
    (row) => parseAmount(row.amountInput, true) === undefined,
  ),
);

// 添加选中的类型过滤
const selectedCategory = ref<null | string>(null);

// 图表引用
const monthlyChartRef = ref<EchartsUIType>();
const categoryChartRef = ref<EchartsUIType>();
const { renderEcharts: renderMonthlyChart } = useEcharts(monthlyChartRef);
const { renderEcharts: renderCategoryChart } = useEcharts(categoryChartRef);

// 统计信息
const stats = ref({
  startTime: '',
  endTime: '',
  expenseCount: 0,
  totalExpense: 0,
});

// 拖放事件处理
const handleDragOver = (e: DragEvent) => {
  e.preventDefault();
  uploadAreaRef.value?.classList.add('dragover');
};

const handleDragLeave = () => {
  uploadAreaRef.value?.classList.remove('dragover');
};

const handleDrop = (e: DragEvent) => {
  e.preventDefault();
  uploadAreaRef.value?.classList.remove('dragover');

  if (e.dataTransfer?.files.length && e.dataTransfer.files[0]) {
    handleFile(e.dataTransfer.files[0]);
  }
};

// 点击上传区域
const handleUploadAreaClick = () => {
  if (!busy.value) fileInputRef.value?.click();
};

// 浏览按钮点击
const handleBrowseClick = (e: Event) => {
  e.stopPropagation();
  if (!busy.value) fileInputRef.value?.click();
};

// 文件选择变化
const handleFileChange = (e: Event) => {
  const target = e.target as HTMLInputElement;
  if (target.files?.length && target.files[0]) {
    handleFile(target.files[0]);
    target.value = '';
  }
};

let disposed = false;
let cancelParsing: (() => void) | undefined;
onBeforeUnmount(() => {
  disposed = true;
  cancelParsing?.();
});

// 每次选择文件创建一个独立解析器，完成、失败或离页即释放工作簿占用的内存。
async function parseInWorker(file: File, context: ParseContext) {
  const failure = new BillImportError('账单解析器加载失败，请重新选择文件');
  let worker: Worker;
  try {
    worker = new Worker(new URL('importWorker.ts', import.meta.url), {
      type: 'module',
    });
  } catch {
    throw failure;
  }
  try {
    return await new Promise<ParseResult>((resolve, reject) => {
      cancelParsing = () => reject(failure);
      worker.onerror = (event) => {
        event.preventDefault();
        reject(failure);
      };
      worker.onmessageerror = cancelParsing;
      worker.onmessage = ({ data }: MessageEvent<BillReply>) => {
        if ('error' in data) reject(new BillImportError(data.error));
        else resolve(data.result);
      };
      worker.postMessage({ file, context } satisfies BillJob);
    });
  } finally {
    worker.terminate();
    cancelParsing = undefined;
  }
}

// 处理上传的文件
const handleFile = async (file: File) => {
  if (busy.value) return;
  resetPreview();
  if (!/\.(?:zip|csv|xlsx)$/i.test(file.name)) {
    message.warning('请上传ZIP文件、CSV文件或Excel文件');
    return;
  }
  loading.value = true;
  let wechatRules: ParseContext['wechatRules'];
  try {
    const [rules, expense, payment] = await Promise.all([
      /\.xlsx$/i.test(file.name) ? getImportRules() : undefined,
      getByDictType('exp_type'),
      getByDictType('pay_type'),
    ]);
    if (disposed) return;
    wechatRules = rules;
    setImportTypes(expense.dictDetailList, payment.dictDetailList);
  } catch {
    loading.value = false;
    return;
  }
  try {
    const result = await parseInWorker(file, {
      ...getParseContext(),
      wechatRules,
    });
    if (disposed) return;
    batch++;
    transactions.value = result.transactions.map((row) => ({
      ...row,
      previewKey: `${batch}-${row.sourceLine}`,
      amountInput: row.bookkeepingAmount,
    }));
    resultsVisible.value = true;
    updateStats(
      transactions.value,
      result.minDate && formatDate(result.minDate),
      result.maxDate && formatDate(result.maxDate),
    );
    gridApi.setGridOptions({
      columns: gridOptions.columns,
      data: transactions.value,
    });
  } catch (error) {
    if (disposed) return;
    resetPreview();
    message.error(
      error instanceof BillImportError
        ? error.message
        : '无法读取账单，请检查文件格式',
    );
  } finally {
    loading.value = false;
  }
};

function resetPreview() {
  selectedCategory.value = null;
  resultsVisible.value = false;
  transactions.value = [];
  gridApi.setGridOptions({ data: [] });
}

// 组装解析上下文（解析时读取最新的字典数据）
const getParseContext = (): ParseContext => ({
  dictOptions: dictOptions.value,
  payTypeOptions: payTypeOptions.value,
  defaultExpTypeId: defaultExpTypeId.value,
});

// 计算类型统计数据
const getCategoryStats = (transactions: Transaction[]) => {
  const categoryData: Record<string, number> = Object.create(null);

  transactions.forEach((transaction) => {
    if (transaction.flow === '支出') {
      const category =
        transaction.transactionType || transaction.type || '其他';
      if (category) {
        categoryData[category] =
          (categoryData[category] || 0) + transaction.bookkeepingAmount;
      }
    }
  });

  return categoryData;
};

// 更新统计信息
const updateStats = (
  transactions: Transaction[],
  globalStartTime?: string,
  globalEndTime?: string,
) => {
  let totalExpense = 0;
  let expenseCount = 0;

  const dates: BillDateRange = {};
  const recalculateDates = !globalStartTime || !globalEndTime;
  transactions.forEach((transaction) => {
    if (recalculateDates)
      includeBillTime(
        dates,
        transaction.expenseTime || transaction.createdTime,
      );
    if (transaction.flow === '支出') {
      totalExpense += Math.round(transaction.bookkeepingAmount * 100);
      expenseCount++;
    }
  });

  stats.value = {
    startTime: dates.minDate
      ? formatDate(dates.minDate)
      : globalStartTime || '',
    endTime: dates.maxDate ? formatDate(dates.maxDate) : globalEndTime || '',
    expenseCount,
    totalExpense: totalExpense / 100,
  };

  // 更新图表
  void nextTick(() => {
    if (resultsVisible.value && !invalidAmount.value)
      updateCharts(transactions);
  });
};

// 格式化日期函数
const formatDate = (date: Date): string => {
  return `${date.getFullYear()}-${(date.getMonth() + 1).toString().padStart(2, '0')}-${date.getDate().toString().padStart(2, '0')}`;
};

// 更新图表
const updateCharts = (transactions: Transaction[]) => {
  const categoryData = getCategoryStats(transactions);
  const totalCategory = Object.values(categoryData).reduce(
    (sum, val) => sum + val,
    0,
  );

  // 获取按月份和分类的统计数据
  const monthlyCategoryData: Record<string, Record<string, number>> = {};
  const allMonthsSet = new Set<string>();
  const allCategoriesSet = new Set<string>();

  transactions.forEach((transaction) => {
    if (transaction.flow === '支出') {
      const dateStr = transaction.expenseTime || transaction.createdTime;
      if (dateStr) {
        const date = new Date(dateStr);
        if (!isNaN(date.getTime())) {
          const monthKey = `${date.getFullYear()}-${(date.getMonth() + 1).toString().padStart(2, '0')}`;
          const category =
            transaction.transactionType || transaction.type || '其他';

          allMonthsSet.add(monthKey);
          allCategoriesSet.add(category);

          const month = (monthlyCategoryData[monthKey] ??= Object.create(null));
          month[category] =
            (month[category] || 0) + transaction.bookkeepingAmount;
        }
      }
    }
  });

  const months = [...allMonthsSet].sort();
  const categories = [...allCategoriesSet];

  // 计算每个月的总计用于显示在柱子顶部
  const monthlyTotals = months.map((month) => {
    return categories.reduce(
      (sum, category) => sum + (monthlyCategoryData[month]?.[category] || 0),
      0,
    );
  });

  const series: any[] = [];

  categories.forEach((category) => {
    const data = months.map(
      (month) => monthlyCategoryData[month]?.[category] || 0,
    );
    series.push({
      name: category,
      type: 'bar',
      stack: 'expense',
      barMaxWidth: 120,
      emphasis: {
        focus: 'series',
      },
      data,
    });
  });

  // 添加一个透明系列用于显示每个月的总计
  series.push({
    name: '月度合计',
    type: 'bar',
    stack: '',
    data: monthlyTotals,
    barMaxWidth: 120,
    barGap: '-100%',
    z: 10,
    label: {
      show: true,
      position: 'top',
      formatter: (params: any) => {
        return params.value > 0 ? `¥${params.value.toFixed(2)}` : '';
      },
      fontSize: 12,
      color: '#333',
      fontWeight: 'bold',
    },
    itemStyle: {
      color: 'rgba(0,0,0,0)',
    },
    emphasis: {
      disabled: true,
    },
  });

  // 渲染月度柱状图
  renderMonthlyChart({
    tooltip: {
      trigger: 'axis',
      axisPointer: {
        type: 'shadow',
      },
      formatter: (params: any) => {
        let tooltip = `${params[0].name}<br/>`;
        let total = 0;

        // 计算总数
        params.forEach((item: any) => {
          if (item.seriesName !== '月度合计') {
            total += item.value || 0;
          }
        });

        // 显示各分类
        params.forEach((item: any) => {
          if (item.seriesName !== '月度合计' && item.value > 0) {
            const percentage =
              total > 0 ? ((item.value / total) * 100).toFixed(1) : 0;
            const label = String(item.seriesName)
              .replaceAll('&', '&amp;')
              .replaceAll('<', '&lt;')
              .replaceAll('>', '&gt;');
            tooltip += `${item.marker} ${label}: ¥${item.value.toFixed(2)} (${percentage}%)<br/>`;
          }
        });

        tooltip += `<div style="border-top:1px solid #eee;margin-top:5px;padding-top:5px;font-weight:bold;">
          月度合计: ¥${total.toFixed(2)}
        </div>`;
        return tooltip;
      },
    },
    legend: {
      type: 'scroll',
      bottom: 0,
      formatter: (name: string) => {
        if (name === '月度合计') return '';
        return name;
      },
    },
    grid: {
      top: '15%',
      left: '3%',
      right: '4%',
      bottom: '10%',
      containLabel: true,
    },
    xAxis: {
      type: 'category',
      data: months,
      axisLabel: {
        rotate: 45,
      },
    },
    yAxis: {
      type: 'value',
      axisLabel: {
        formatter: '¥{value}',
      },
    },
    series,
  });

  // 渲染类型饼图
  const pieData = Object.entries(categoryData)
    .map(([name, value]) => ({
      name,
      value: Number(value.toFixed(2)),
    }))
    .sort((a, b) => b.value - a.value);

  void renderCategoryChart({
    title: {
      text: `总计\n¥${totalCategory.toFixed(2)}`,
      left: '40%',
      top: '50%',
      textAlign: 'center',
      textVerticalAlign: 'middle',
      textStyle: {
        fontSize: 14,
        fontWeight: 'bold',
      },
    },
    tooltip: {
      trigger: 'item',
      formatter: '{a} <br/>{b}: ¥{c} ({d}%)',
    },
    legend: {
      orient: 'vertical',
      right: 10,
      top: 'center',
      textStyle: {
        fontSize: 12,
      },
    },
    series: [
      {
        name: '支出类型分布',
        type: 'pie',
        radius: ['40%', '70%'],
        center: ['40%', '50%'],
        avoidLabelOverlap: false,
        itemStyle: {
          borderRadius: 10,
          borderColor: '#fff',
          borderWidth: 2,
        },
        label: {
          show: true,
          formatter: '{b}: {d}%',
        },
        emphasis: {
          label: {
            show: true,
            fontSize: 14,
            fontWeight: 'bold',
          },
        },
        labelLine: {
          show: true,
        },
        data: pieData,
      },
    ],
  }).then((chart) => {
    chart?.off('click');
    chart?.on('click', (params) => {
      if (params.componentType === 'series') setFilter(params.name);
    });
  });
};

function setFilter(category: null | string) {
  if (!canWrite.value) return;
  selectedCategory.value = category;
  refreshGrid();
}

function refreshGrid() {
  const data = selectedCategory.value
    ? transactions.value.filter(
        (row) =>
          (row.transactionType || row.type || '其他') ===
          selectedCategory.value,
      )
    : transactions.value;
  if (data.length === 0) selectedCategory.value = null;
  gridApi.setGridOptions({
    data: selectedCategory.value ? data : transactions.value,
  });
}

// 支出类型和支付方式
const dictOptions = shallowRef<Array<UserDictDataEntity & { label: string }>>(
  [],
);
const payTypeOptions = shallowRef<
  Array<UserDictDataEntity & { label: string }>
>([]);
const paymentsById = computed(
  () => new Map(payTypeOptions.value.map((item) => [item.id, item.label])),
);
const paymentOptions = computed(() =>
  payTypeOptions.value.map((item) => ({ value: item.id, label: item.label })),
);

const defaultExpTypeId = computed(() => {
  return dictOptions.value[0]?.id ?? '';
});

// 添加一个计算属性来确保数据格式正确
const selectOptions = computed(() => {
  return dictOptions.value.map((item) => ({
    value: item.id,
    label: item.label,
  }));
});

const setImportTypes = (
  expense: UserDictDataEntity[],
  payment: UserDictDataEntity[],
) => {
  dictOptions.value = expense.map((item) => ({
    ...item,
    label: item.dictLabel,
  }));
  payTypeOptions.value = payment.map((item) => ({
    ...item,
    label: item.dictLabel,
  }));
  const column = gridOptions.columns?.find(
    (col) => col.field === 'expenseTypeId',
  );
  if (column?.editRender) column.editRender.options = selectOptions.value;
};

const gridOptions = {
  // 合计、勾选和提交仍使用完整预览，只挂载可见行及其缓冲区。
  virtualYConfig: { enabled: true, gt: 30 },
  rowConfig: { keyField: 'previewKey' },
  border: true, // 表格是否显示边框
  stripe: true, // 是否显示斑马纹
  showFooter: true, // 显示底部合计行
  pagerConfig: { enabled: false }, // 关闭分页
  maxHeight: 700,
  minHeight: 700,
  showOverflow: true,
  editConfig: {
    // 启用单元格编辑
    beforeEditMethod: () => canWrite.value,
    mode: 'cell',
    trigger: 'click',
  },
  checkboxConfig: {
    isShiftKey: true,
  },
  columns: [
    { type: 'checkbox', title: '', width: 60 },
    { title: '原行号', field: 'sourceLine', width: 78 },
    { title: '主键', visible: false },
    {
      field: 'transactionAmount',
      title: '交易金额',
      sortable: true,
      headerAlign: 'center',
      align: 'right',
      formatter: ({ cellValue }) => {
        return parseAmount(cellValue, true)?.toFixed(2) ?? '金额有误';
      },
    },
    {
      field: 'amountInput',
      title: '记账金额',
      sortable: true,
      headerAlign: 'center',
      align: 'right',
      formatter: ({ cellValue }) => {
        return parseAmount(cellValue, true)?.toFixed(2) ?? '金额有误';
      },
      editRender: {
        name: 'input',
        attrs: {
          type: 'text',
          inputmode: 'decimal',
          placeholder: '请输入金额',
        },
      },
    },
    {
      field: 'counterparty',
      title: '交易对方',
      sortable: true,
    },
    {
      field: 'expenseDesc',
      title: '商品描述',
      sortable: true,
    },
    {
      field: 'expenseTime',
      title: '交易时间',
      sortable: true,
    },
    {
      field: 'remark',
      title: '备注',
      sortable: true,
      editRender: {
        name: 'input',
      },
    },
    {
      field: 'transactionType',
      title: '原交易分类',
      sortable: true,
    },
    {
      field: 'expenseTypeId',
      title: '支出类型',
      sortable: true,
      editRender: {
        name: 'select',
        options: dictOptions.value.map((item) => ({
          value: item.id,
          label: item.label,
        })),
      },
    },
    {
      field: 'payTypeId',
      title: '支付方式',
      minWidth: 126,
      editRender: {},
      slots: { default: 'payment', edit: 'paymentEdit' },
    },
    {
      field: 'transactionStatus',
      title: '交易状态',
      sortable: true,
    },
    {
      field: 'counterpartyAcct',
      title: '对方账号',
      sortable: true,
    },
    { title: '交易号', field: 'transactionId' },
    { title: '商家订单号', field: 'merchantOrderNo' },
    {
      field: 'action',
      slots: { default: 'action' },
      fixed: 'right',
      title: '操作',
      width: 80,
    },
  ],
  footerMethod: ({ columns, data }) => {
    const footerData = [];
    const sums: Record<string, string> = {};
    columns.forEach((column) => {
      const field = column.field;
      if (field === 'amountInput' || field === 'transactionAmount') {
        let cents = 0;
        for (const row of data) {
          const value = parseAmount(row[field], true);
          if (value === undefined) {
            sums[field] = '金额有误';
            return;
          }
          cents += Math.round(value * 100);
        }
        sums[field] = (cents / 100).toFixed(2);
      } else {
        sums[field] = '';
      }
    });
    footerData.push(sums);
    return footerData;
  },
  keepSource: false,
} satisfies VxeTableGridOptions<RowType>;

// Vben 会深拷贝表格数据。只写回本批次对应行的可编辑字段，筛选或重载后仍保留修改。
function syncEdit({ row }: { row: RowType }) {
  const target = transactions.value.find(
    (item) => item.previewKey === row.previewKey,
  );
  if (!target) return;
  target.expenseTypeId = row.expenseTypeId;
  target.payTypeId = row.payTypeId;
  target.remark = row.remark;
  if (
    target.amountInput === row.amountInput &&
    target.bookkeepingAmount === row.amountInput
  )
    return;
  const amount = parseAmount(row.amountInput, true);
  target.amountInput = amount ?? row.amountInput;
  if (amount !== undefined) target.bookkeepingAmount = amount;
  triggerRef(transactions);
  updateStats(transactions.value, stats.value.startTime, stats.value.endTime);
}

async function submitData() {
  if (!canWrite.value) return;
  submitLoading.value = true;
  try {
    await gridApi.grid.clearEdit();
    const rows: ExpenseCreateReq[] = [];
    const seen = new Map<string, number>();
    const typeIds = new Set(dictOptions.value.map((item) => item.id));
    for (const row of transactions.value) {
      const first = seen.get(row.transactionId);
      if (first !== undefined) {
        message.warning(
          `第 ${first}、${row.sourceLine} 行交易号重复，请核对后删除重复记录`,
        );
        return;
      }
      if (row.transactionId) seen.set(row.transactionId, row.sourceLine);
      const amount = parseAmount(row.amountInput, true);
      if (amount === undefined) {
        message.warning(
          `第 ${row.sourceLine} 行记账金额有误，请检查金额范围和小数位数`,
        );
        return;
      }
      if (!row.expenseTypeId || !typeIds.has(row.expenseTypeId)) {
        message.warning(`第 ${row.sourceLine} 行请选择支出类型`);
        return;
      }
      if (!paymentsById.value.has(row.payTypeId)) {
        message.warning(`第 ${row.sourceLine} 行请选择可用的支付方式`);
        return;
      }
      rows.push({
        ...row,
        expenseDate: row.expenseTime.slice(0, 10),
        expenseTime: row.expenseTime.slice(11),
        expenseTypeId: row.expenseTypeId,
        bookkeepingAmount: amount,
        refundAmount: row.successfulRefund,
      });
    }
    await saveBatch(rows);
    resetPreview();
    message.success('数据提交成功');
  } catch {
    // 请求客户端已提示错误，保留全部预览和编辑供重试。
  } finally {
    submitLoading.value = false;
  }
}

function deleteRows(rows: RowType[]) {
  if (!canWrite.value) return;
  const keys = new Set(rows.map((row) => row.previewKey));
  const remaining = transactions.value.filter(
    (row) => !keys.has(row.previewKey),
  );
  if (remaining.length === transactions.value.length) {
    message.warning('请先选择要删除的记录');
    return;
  }
  if (remaining.length === 0) {
    resetPreview();
    return;
  }
  transactions.value = remaining;
  refreshGrid();
  updateStats(remaining);
}

const [Grid, gridApi] = useVbenVxeGrid<RowType>({
  gridOptions,
  gridEvents: { editClosed: syncEdit },
});
</script>

<template>
  <div class="page-container">
    <div
      ref="uploadAreaRef"
      class="upload-area"
      @dragover="handleDragOver"
      @dragleave="handleDragLeave"
      @drop="handleDrop"
      @click="handleUploadAreaClick"
    >
      <p class="upload-text">拖放ZIP、CSV或Excel文件到此处，或点击上传</p>
      <p class="upload-hint">支持支付宝 CSV、ZIP 文件或微信账单 Excel 文件</p>
      <div class="browse-btn" @click="handleBrowseClick">选择文件</div>
      <input
        ref="fileInputRef"
        type="file"
        accept=".zip,.csv,.xlsx"
        @change="handleFileChange"
      />
    </div>

    <div v-if="loading" class="loading">正在处理文件，请稍候...</div>

    <div v-show="resultsVisible" class="results">
      <h2>交易记录概览</h2>
      <div class="stats">
        <div class="stat-card">
          <div class="stat-label">开始时间</div>
          <div class="stat-value">{{ stats.startTime || '暂无数据' }}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">结束时间</div>
          <div class="stat-value">{{ stats.endTime || '暂无数据' }}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">支出笔数</div>
          <div class="stat-value expense">{{ stats.expenseCount }}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">总支出</div>
          <div class="stat-value expense">
            {{ invalidAmount ? '金额有误' : stats.totalExpense.toFixed(2) }}
          </div>
        </div>
      </div>

      <!-- 图表区域 -->
      <div v-show="!invalidAmount" class="charts-container">
        <Card class="chart-card" title="月度支出统计">
          <EchartsUI ref="monthlyChartRef" style="height: 300px" />
        </Card>
        <Card class="chart-card" title="支出类型分布">
          <EchartsUI ref="categoryChartRef" style="height: 300px" />
        </Card>
      </div>
    </div>

    <div class="w-full">
      <Grid>
        <template #toolbar-tools>
          <div class="toolbar-buttons">
            <Button
              type="primary"
              :disabled="!canWrite"
              @click="submitData"
              :loading="submitLoading"
            >
              {{ selectedCategory ? '提交全部' : '提交' }}
            </Button>
            <Popconfirm
              title="确定要删除选中的记录吗？"
              ok-text="确定"
              cancel-text="取消"
              :disabled="!canWrite"
              @confirm="deleteRows(gridApi.grid.getCheckboxRecords())"
            >
              <Button type="primary" :disabled="!canWrite" danger>删除</Button>
            </Popconfirm>
            <Button
              type="default"
              :disabled="busy"
              @click="setFilter(null)"
              v-if="selectedCategory"
            >
              重置过滤
            </Button>
          </div>
        </template>
        <template #payment="{ row }">
          <span v-if="paymentsById.has(row.payTypeId)">{{
            paymentsById.get(row.payTypeId)
          }}</span>
          <span v-else class="text-destructive">请选择支付方式</span>
        </template>
        <template #paymentEdit="{ row }">
          <Select
            v-model:value="row.payTypeId"
            class="w-full"
            aria-label="支付方式"
            show-search
            option-filter-prop="label"
            :options="paymentOptions"
          />
        </template>
        <template #action="{ row }">
          <Popconfirm
            title="是否确认删除?"
            ok-text="是"
            cancel-text="否"
            :disabled="!canWrite"
            @confirm="deleteRows([row])"
          >
            <Button
              type="link"
              size="small"
              :disabled="!canWrite"
              :aria-label="`删除第 ${row.sourceLine} 行`"
              danger
            >
              <template #icon><DeleteOutlined /></template>
            </Button>
          </Popconfirm>
        </template>
      </Grid>
    </div>
  </div>
</template>

<style scoped>
.page-container {
  @apply w-full rounded-xl bg-white p-4 shadow-sm md:p-6 dark:bg-[#141414];
}

h1 {
  @apply mb-5 text-center font-semibold text-blue-600 dark:text-blue-500;
}

.upload-area {
  @apply mb-6 cursor-pointer rounded-lg border-2 border-dashed border-blue-500 bg-blue-50 p-4 text-center transition-all duration-300 md:p-6 dark:border-blue-700 dark:bg-blue-900/20;
}

.upload-area:hover,
.upload-area.dragover {
  @apply -translate-y-0.5 bg-blue-100 dark:bg-blue-900/40;
}

.upload-text {
  @apply mb-1 font-medium text-gray-800 dark:text-gray-200;
}

.upload-hint {
  @apply mb-2 text-xs text-gray-500 dark:text-gray-400;
}

.browse-btn {
  @apply inline-block cursor-pointer rounded-md bg-blue-600 px-4 py-2 text-white transition-colors duration-300 hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-500;
}

input[type='file'] {
  display: none;
}

.results {
  @apply mt-6;
}

.results h2 {
  @apply mb-4 text-lg font-semibold text-gray-800 dark:text-gray-200;
}

.stats {
  @apply mb-5 flex flex-wrap justify-around gap-3;
}

.stat-card {
  @apply min-w-[140px] flex-1 rounded-lg border border-gray-100 bg-white p-4 text-center shadow-sm md:min-w-[160px] dark:border-[#303030] dark:bg-[#1f1f1f];
}

.stat-value {
  @apply my-2 text-xl font-bold text-blue-600 md:text-2xl dark:text-blue-400;
}

.stat-label {
  @apply text-sm text-gray-500 dark:text-gray-400;
}

.expense {
  @apply text-red-500 dark:text-red-400;
}

.loading {
  @apply p-5 text-center text-blue-600 dark:text-blue-400;
}

.charts-container {
  @apply mb-6 mt-6 grid grid-cols-1 gap-4 md:grid-cols-2;
}

.chart-card {
  @apply h-[400px];
}

.toolbar-buttons {
  @apply flex items-center gap-2;
}

.toolbar-buttons :deep(.ant-btn) {
  @apply h-8 px-3 text-sm;
}
</style>
