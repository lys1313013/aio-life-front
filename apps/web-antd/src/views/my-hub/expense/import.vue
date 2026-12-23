<script lang="ts" setup>
import type { EchartsUIType } from '@vben/plugins/echarts';

import type { ParseContext, Transaction } from './importParser';

import type { VxeGridProps } from '#/adapter/vxe-table';
import type { UserDictDataEntity } from '#/api/core/userDictType';

import { computed, ref } from 'vue';

import { EchartsUI, useEcharts } from '@vben/plugins/echarts';

import { DeleteOutlined } from '@ant-design/icons-vue';
import { Button, Card, message, Popconfirm, Select } from 'ant-design-vue';
import JSZip from 'jszip';

import { useVbenVxeGrid } from '#/adapter/vxe-table';
import { saveBatch } from '#/api/core/expense';
import { getByDictType } from '#/api/core/userDictType';
import { getImportRules } from '#/api/system/wechat-bill-rules';

import {
  matchExpTypeId,
  parseCSV,
  parseMobileCSV,
  parseWechatExcel,
} from './importParser';

// 表格行类型
type RowType = Transaction;

const uploadAreaRef = ref<HTMLElement>();
const fileInputRef = ref<HTMLInputElement>();
const loading = ref(false);
const submitLoading = ref(false);
const resultsVisible = ref(false);
const transactions = ref<Transaction[]>([]);

// 添加选中的类型过滤
const selectedCategory = ref<null | string>(null);

// 图表引用
const monthlyChartRef = ref<EchartsUIType>();
const categoryChartRef = ref<EchartsUIType>();
const { renderEcharts: renderMonthlyChart } = useEcharts(monthlyChartRef);
const {
  renderEcharts: renderCategoryChart,
  getChartInstance: getCategoryChartInstance,
} = useEcharts(categoryChartRef);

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
  fileInputRef.value?.click();
};

// 浏览按钮点击
const handleBrowseClick = (e: Event) => {
  e.stopPropagation();
  fileInputRef.value?.click();
};

// 文件选择变化
const handleFileChange = (e: Event) => {
  const target = e.target as HTMLInputElement;
  if (target.files?.length && target.files[0]) {
    handleFile(target.files[0]);
    target.value = '';
  }
};

// 处理上传的文件
const handleFile = async (file: File) => {
  if (loading.value || submitLoading.value) return;
  // 检查文件类型
  if (
    !file.name.endsWith('.zip') &&
    !file.name.endsWith('.csv') &&
    !file.name.endsWith('.xlsx')
  ) {
    message.warning('请上传ZIP文件、CSV文件或Excel文件');
    return;
  }

  loading.value = true;
  let wechatRules: ParseContext['wechatRules'];
  try {
    const [rules, expense, payment] = await Promise.all([
      file.name.endsWith('.xlsx') ? getImportRules() : undefined,
      getByDictType('exp_type'),
      getByDictType('pay_type'),
    ]);
    wechatRules = rules;
    setImportTypes(expense.dictDetailList, payment.dictDetailList);
  } catch {
    loading.value = false;
    return;
  }
  selectedCategory.value = null;
  resultsVisible.value = false;

  try {
    let parsedTransactions: Transaction[] = [];
    let fileMinDate: Date | undefined;
    let fileMaxDate: Date | undefined;

    if (file.name.endsWith('.zip')) {
      // 处理ZIP文件
      const arrayBuffer = await readFileAsArrayBuffer(file);
      const zip = await JSZip.loadAsync(arrayBuffer);

      // 查找ZIP中的CSV文件
      const csvFilename = Object.keys(zip.files).find((name) =>
        name.endsWith('.csv'),
      );

      if (!csvFilename) {
        throw new Error('ZIP文件中未找到CSV文件');
      }

      // 读取CSV文件为ArrayBuffer
      const csvFile = zip.file(csvFilename);
      if (!csvFile) {
        throw new Error('ZIP文件中未找到CSV文件');
      }
      const csvArrayBuffer = await csvFile.async('arraybuffer');

      // 解决中文乱码问题 - 支付宝CSV通常使用GBK编码
      try {
        // 尝试使用GBK解码
        const decoder = new TextDecoder('gbk');
        const csvText = decoder.decode(csvArrayBuffer);
        // 检测文件类型并解析CSV内容
        const isMobileCSV = file.name.includes('支付宝交易明细');
        const result = isMobileCSV
          ? parseMobileCSV(csvText, getParseContext())
          : parseCSV(csvText, getParseContext());
        parsedTransactions = result.transactions;
        fileMinDate = result.minDate;
        fileMaxDate = result.maxDate;
      } catch {
        // 如果GBK解码失败，尝试使用UTF-8
        const decoder = new TextDecoder('utf-8');
        const csvText = decoder.decode(csvArrayBuffer);
        // 检测文件类型并解析CSV内容
        const isMobileCSV = file.name.includes('支付宝交易明细');
        const result = isMobileCSV
          ? parseMobileCSV(csvText, getParseContext())
          : parseCSV(csvText, getParseContext());
        parsedTransactions = result.transactions;
        fileMinDate = result.minDate;
        fileMaxDate = result.maxDate;
      }
    } else if (file.name.endsWith('.csv')) {
      // 处理CSV文件
      const arrayBuffer = await readFileAsArrayBuffer(file);

      // 解决中文乱码问题
      try {
        // 尝试使用GBK解码
        const decoder = new TextDecoder('gbk');
        const csvText = decoder.decode(arrayBuffer);
        // 检测文件类型并解析CSV内容
        const isMobileCSV = file.name.includes('支付宝交易明细');
        const result = isMobileCSV
          ? parseMobileCSV(csvText, getParseContext())
          : parseCSV(csvText, getParseContext());
        parsedTransactions = result.transactions;
        fileMinDate = result.minDate;
        fileMaxDate = result.maxDate;
      } catch {
        // 如果GBK解码失败，尝试使用UTF-8
        const decoder = new TextDecoder('utf-8');
        const csvText = decoder.decode(arrayBuffer);
        // 检测文件类型并解析CSV内容
        const isMobileCSV = file.name.includes('支付宝交易明细');
        const result = isMobileCSV
          ? parseMobileCSV(csvText, getParseContext())
          : parseCSV(csvText, getParseContext());
        parsedTransactions = result.transactions;
        fileMinDate = result.minDate;
        fileMaxDate = result.maxDate;
      }
    } else if (file.name.endsWith('.xlsx')) {
      // 处理Excel文件
      const arrayBuffer = await readFileAsArrayBuffer(file);
      // 解析器校验微信表头，允许用户重命名导出的文件。
      const result = parseWechatExcel(arrayBuffer, {
        ...getParseContext(),
        wechatRules,
      });
      parsedTransactions = result.transactions;
      fileMinDate = result.minDate;
      fileMaxDate = result.maxDate;
    }

    // 支付宝电脑端解析器只预填默认值，按原交易分类补全。微信规则只在解析时应用一次。
    if (!file.name.endsWith('.xlsx')) {
      const context = getParseContext();
      for (const row of parsedTransactions) {
        if (!row.transactionType)
          row.expenseTypeId = matchExpTypeId(row.type, context);
      }
    }
    transactions.value = parsedTransactions;

    let globalStartTime = '';
    let globalEndTime = '';
    if (fileMinDate && fileMaxDate) {
      globalStartTime = formatDate(fileMinDate);
      globalEndTime = formatDate(fileMaxDate);
    }
    updateStats(parsedTransactions, globalStartTime, globalEndTime);

    // 更新表格数据
    gridApi.setState({
      gridOptions: {
        columns: gridOptions.columns,
        data: transactions.value,
      },
    });

    loading.value = false;
    resultsVisible.value = true;
    message.success('文件导入成功');
  } catch (error) {
    console.error('Error:', error);
    message.error(`处理文件时出错: ${(error as Error).message}`);
    loading.value = false;
  }
};

// 读取文件为ArrayBuffer
const readFileAsArrayBuffer = (file: File): Promise<ArrayBuffer> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener('load', (e) =>
      resolve(e.target?.result as ArrayBuffer),
    );
    reader.onerror = reject;
    reader.readAsArrayBuffer(file);
  });
};

// 组装解析上下文（解析时读取最新的字典数据）
const getParseContext = (): ParseContext => ({
  dictOptions: dictOptions.value,
  payTypeOptions: payTypeOptions.value,
  defaultExpTypeId: defaultExpTypeId.value,
});

// 计算类型统计数据
const getCategoryStats = (transactions: Transaction[]) => {
  const categoryData: Record<string, number> = {};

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

  // 计算开始时间和结束时间
  let startTime = globalStartTime || '';
  let endTime = globalEndTime || '';

  if ((!startTime || !endTime) && transactions.length > 0) {
    // 提取所有有效的时间
    const validTimes = transactions
      .map((t) => t.expenseTime || t.createdTime)
      .filter((time) => time && time.trim() !== '')
      .map((time) => new Date(time))
      .filter((date) => !isNaN(date.getTime()));

    if (validTimes.length > 0) {
      // 找到最早和最晚的时间
      const earliest = new Date(
        Math.min(...validTimes.map((d) => d.getTime())),
      );
      const latest = new Date(Math.max(...validTimes.map((d) => d.getTime())));

      // 格式化时间显示
      startTime = formatDate(earliest);
      endTime = formatDate(latest);
    }
  }

  transactions.forEach((transaction) => {
    if (transaction.flow === '支出') {
      totalExpense += transaction.bookkeepingAmount;
      expenseCount++;
    }
  });

  stats.value = {
    startTime,
    endTime,
    expenseCount,
    totalExpense,
  };

  // 更新图表
  updateCharts(transactions);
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

          if (!monthlyCategoryData[monthKey]) {
            monthlyCategoryData[monthKey] = {};
          }
          monthlyCategoryData[monthKey][category] =
            (monthlyCategoryData[monthKey][category] || 0) +
            transaction.bookkeepingAmount;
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
            tooltip += `${item.marker} ${item.seriesName}: ¥${item.value.toFixed(2)} (${percentage}%)<br/>`;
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

  renderCategoryChart({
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
  });

  // 添加饼图点击事件
  setTimeout(() => {
    const chartInstance = getCategoryChartInstance();
    if (chartInstance) {
      chartInstance.off('click'); // 移除之前的事件监听器
      chartInstance.on('click', (params: any) => {
        if (params.componentType === 'series' && params.data) {
          // 点击饼图扇区时过滤数据
          selectedCategory.value = params.data.name;

          // 更新表格数据
          gridApi.setState({
            gridOptions: {
              data: filteredTransactions.value,
            },
          });
        }
      });
    }
  }, 100);
};

// 添加重置过滤的方法
const resetFilter = () => {
  selectedCategory.value = null;
  gridApi.setState({
    gridOptions: {
      data: transactions.value,
    },
  });
};

// 计算过滤后的交易数据
const filteredTransactions = computed(() => {
  if (!selectedCategory.value) {
    return transactions.value;
  }
  return transactions.value.filter(
    (transaction) => transaction.transactionType === selectedCategory.value,
  );
});

// 支出类型和支付方式
const dictOptions = ref<Array<any>>([]);
const payTypeOptions = ref<Array<UserDictDataEntity & { label: string }>>([]);
const paymentsById = computed(() => new Map(payTypeOptions.value.map(item => [item.id, item.label])));
const paymentOptions = computed(() => payTypeOptions.value.map(item => ({ value: item.id, label: item.label })));

const defaultExpTypeId = computed(() => {
  return dictOptions.value.length > 0 ? dictOptions.value[0].id : '';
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

const gridOptions: VxeGridProps<RowType> = {
  border: true, // 表格是否显示边框
  stripe: true, // 是否显示斑马纹
  showFooter: true, // 显示底部合计行
  pagerConfig: { enabled: false }, // 关闭分页
  maxHeight: 700,
  minHeight: 700,
  showOverflow: true,
  editConfig: {
    // 启用单元格编辑
    mode: 'cell',
    trigger: 'click',
  },
  checkboxConfig: {
    isShiftKey: true,
  },
  columns: [
    { type: 'checkbox', title: '', width: 60 },
    { title: '序号', type: 'seq', width: 50 },
    { title: '主键', visible: false },
    {
      field: 'transactionAmount',
      title: '交易金额',
      sortable: true,
      headerAlign: 'center',
      align: 'right',
      formatter: ({ cellValue }) => {
        const value = Number(cellValue);
        return isNaN(value) ? '' : value.toFixed(2);
      },
    },
    {
      field: 'bookkeepingAmount',
      title: '记账金额',
      sortable: true,
      headerAlign: 'center',
      align: 'right',
      formatter: ({ cellValue }) => {
        const value = Number(cellValue);
        return isNaN(value) ? '' : value.toFixed(2);
      },
      editRender: {
        name: 'input',
        props: {
          type: 'number',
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
      if (field === 'bookkeepingAmount' || field === 'transactionAmount') {
        const total = data.reduce((prev, row) => {
          const value = row[field];
          return prev + (Number(value) || 0);
        }, 0);
        sums[field] = `${total.toFixed(2)}`;
      } else {
        sums[field] = '';
      }
    });
    footerData.push(sums);
    return footerData;
  },
  keepSource: true,
};

function submitData() {
  // 直接使用 transactions.value，这是用户修改后的最新数据
  if (!transactions.value || transactions.value.length === 0) {
    message.warning('没有数据可提交');
    return;
  }

  // 同步表格中的编辑数据到 transactions.value
  const tableData = gridApi.grid.getTableData();
  if (tableData && tableData.fullData) {
    // 将表格中的修改同步回 transactions
    tableData.fullData.forEach((row: any) => {
      const transaction = transactions.value.find(
        (t) => t.transactionId === row.transactionId,
      );
      if (transaction) {
        Object.assign(transaction, row);
      }
    });
  }

  const rows = [];
  for (const row of transactions.value) {
    if (!row.expenseTypeId) {
      message.warning('请为每笔账单选择支出类型');
      return;
    }
    if (!paymentsById.value.has(row.payTypeId)) {
      message.warning('请为每笔账单选择可用的支付方式');
      return;
    }
    rows.push({ ...row, expenseTypeId: row.expenseTypeId, refundAmount: row.successfulRefund });
  }
  submitLoading.value = true;
  saveBatch(rows)
    .then(() => {
      message.success('数据提交成功');
    })
    .catch((error) => {
      console.error('提交失败:', error);
    })
    .finally(() => {
      submitLoading.value = false;
    });
}

// 添加删除选中的行函数
const deleteSelectedRows = () => {
  const selectedRows = gridApi.grid.getCheckboxRecords();
  if (selectedRows.length === 0) {
    message.warning('请先选择要删除的记录');
    return;
  }

  // 从transactions中移除选中的行
  const selectedIds = new Set(selectedRows.map((row) => row.transactionId));
  transactions.value = transactions.value.filter(
    (transaction) => !selectedIds.has(transaction.transactionId),
  );

  // 更新表格数据
  gridApi.setState({
    gridOptions: {
      data: transactions.value,
    },
  });

  // 更新统计信息
  updateStats(transactions.value);

  message.success(`成功删除 ${selectedRows.length} 条记录`);
};

// 添加删除单行函数
const deleteRow = (row: RowType) => {
  // 从transactions中移除该行
  transactions.value = transactions.value.filter(
    (transaction) => transaction.transactionId !== row.transactionId,
  );

  // 更新表格数据
  gridApi.setState({
    gridOptions: {
      data: transactions.value,
    },
  });

  // 更新统计信息
  updateStats(transactions.value);

  message.success('删除成功');
};

const [Grid, gridApi] = useVbenVxeGrid({ gridOptions } as any);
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
      <p class="upload-hint">
        支持支付宝电脑端ZIP文件、手机端CSV文件或微信账单Excel文件
      </p>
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
            {{ stats.totalExpense.toFixed(2) }}
          </div>
        </div>
      </div>

      <!-- 图表区域 -->
      <div class="charts-container">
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
            <Button type="primary" @click="submitData" :loading="submitLoading">
              提交
            </Button>
            <Popconfirm
              title="确定要删除选中的记录吗？"
              ok-text="确定"
              cancel-text="取消"
              @confirm="deleteSelectedRows"
            >
              <Button type="primary" danger>删除</Button>
            </Popconfirm>
            <Button type="default" @click="resetFilter" v-if="selectedCategory">
              重置过滤
            </Button>
          </div>
        </template>
        <template #payment="{ row }">
          <span v-if="paymentsById.has(row.payTypeId)">{{ paymentsById.get(row.payTypeId) }}</span>
          <span v-else class="text-destructive">请选择支付方式</span>
        </template>
        <template #paymentEdit="{ row }">
          <Select v-model:value="row.payTypeId" class="w-full" aria-label="支付方式"
            show-search option-filter-prop="label" :options="paymentOptions" />
        </template>
        <template #action="{ row }">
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
