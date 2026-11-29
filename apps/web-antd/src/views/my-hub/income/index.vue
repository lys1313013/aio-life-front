<script lang="ts" setup>
import type { VbenFormProps } from '#/adapter/form';
import type { VxeGridProps } from '#/adapter/vxe-table';

import { onMounted, ref } from 'vue';

import { usePreferences } from '@vben/preferences';

import {
  ColumnWidthOutlined,
  DeleteOutlined,
  EditOutlined,
} from '@ant-design/icons-vue';
import { Button, Popconfirm } from 'ant-design-vue';

import { useVbenModal } from '#/adapter/modal';
import { useVbenVxeGrid } from '#/adapter/vxe-table';
import { deleteData, query } from '#/api/core/income';
import { getByDictType } from '#/api/core/userDictType';
import FormModalDemo from '#/components/finance-entry/IncomeFormModal.vue';
import GlobalFloatBtn from '#/components/global-float-btn/index.vue';

import { latestLedgerQuery, ledgerOrder } from '../components/ledger-grid';
import TransactionDashboard from '../components/TransactionDashboard.vue';

interface RowType {
  id: string;
  grossAmount: number;
  remark: string;
  incomeTypeId: string;
  incomeDate: string;
  updateTime: string;
}

const dictOptions = ref<Array<any>>([]);
const { isMobile } = usePreferences();

// 跟踪选中的年份
const selectedYear = ref<'all' | number>(new Date().getFullYear());

const loadIncomeTypes = async () => {
  try {
    const res = await getByDictType('income_type');
    dictOptions.value = res.dictDetailList.map((item) => ({
      ...item,
      label: item.dictLabel || item.label,
      value: item.dictValue || item.value,
    }));
  } catch (error) {
    console.error('加载收入类型失败:', error);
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

// 在组件挂载时加载值集数据
onMounted(() => {
  loadIncomeTypes();
});

const [FormModal, formModalApi] = useVbenModal({
  connectedComponent: FormModalDemo,
});

const formOptions: VbenFormProps = {
  // 手机端默认折叠搜索表单
  collapsed: isMobile.value,
  schema: [
    // 搜索
    {
      component: 'Select',
      componentProps: {
        placeholder: '请选择收入类型',
        options: dictOptions, // 绑定收入类型选项
        allowClear: true, // 添加清除选项功能
        showSearch: true, // 支持输入查询
        optionFilterProp: 'label', // 按标签过滤
        fieldNames: { label: 'label', value: 'id' }, // 指定 label 和 value 的字段名
      },
      fieldName: 'incomeTypeId', // 修改为按收入类型查询
      label: '收入类型',
    },
    {
      component: 'RangePicker',
      componentProps: {
        placeholder: ['开始日期', '结束日期'],
        format: 'YYYY-MM-DD',
        valueFormat: 'YYYY-MM-DD',
        style: { width: '100%' },
      },
      fieldName: 'incTimeRange',
      label: '日期区间',
    },
  ],
  // 控制表单是否显示折叠按钮
  showCollapseButton: true,
  submitButtonOptions: {
    content: '查询',
  },
  // 是否在字段值改变时提交表单
  submitOnChange: true,
  // 按下回车时是否提交表单
  submitOnEnter: true,
};

const loadLatest = latestLedgerQuery<Awaited<ReturnType<typeof query>>>();
const totalAmount = ref<string>();

const gridOptions: VxeGridProps<RowType> = {
  checkboxConfig: {
    highlight: true,
    labelField: 'name',
  },
  border: true, // 表格是否显示边框
  stripe: true, // 是否显示斑马纹
  maxHeight: isMobile.value ? 600 : 1000, // 手机端减小表格高度
  columns: [
    { title: '序号', type: 'seq', width: 60 },
    {
      field: 'incomeTypeId',
      title: '收入类型',
      width: 120,
      sortable: true,
      formatter: ({ cellValue }) => {
        return getIncomeTypeLabel(cellValue);
      },
    },
    { field: 'incomeDate', title: '时间', sortable: true, width: 140 },
    {
      field: 'grossAmount',
      cellType: 'number',
      title: '收入金额',
      width: 120,
      sortable: true,
      align: 'right',
      formatter: ({ cellValue }) => {
        return cellValue.toFixed(2);
      },
    },
    {
      field: 'updateTime',
      title: '修改时间',
      sortable: true,
      width: 180,
      visible: false,
    },
    { field: 'remark', title: '备注', sortable: true, minWidth: 150 },
    {
      field: 'action',
      slots: { default: 'action' },
      fixed: 'right',
      title: '操作',
      width: 120,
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
            return column.field === 'grossAmount' ? totalAmount.value : '';
          }),
        ],
  keepSource: true,
  pagerConfig: {
    pageSize: 200,
  },
  proxyConfig: {
    sort: true,
    ajax: {
      query: async ({ page, sort }, formValues) => {
        const response = await loadLatest(async () => {
          // 处理查询条件
          const processedCondition = processQueryCondition(formValues);
          return await query({
            page: page.currentPage,
            pageSize: page.pageSize,
            condition: {
              ...processedCondition,
              sort: ledgerOrder(sort),
              // 添加年份条件，当选择"全部"时不传递year参数
              ...(selectedYear.value === 'all'
                ? {}
                : { year: selectedYear.value }),
            },
          });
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
      values: {},
    })
    .open();
}

const dashboardRef = ref<InstanceType<typeof TransactionDashboard>>();

const [Grid, gridApi] = useVbenVxeGrid({ formOptions, gridOptions } as any);

const openColumnConfig = () => {
  gridApi.grid?.openCustom();
};

const deleteRow = async (row: RowType) => {
  try {
    await deleteData(row.id);
    await gridApi.reload();
    // 刷新看板数据
    if (dashboardRef.value) {
      await dashboardRef.value.refreshData();
    }
  } catch (error) {
    console.error('捕获异常：', error);
  }
};

// 处理年份变化
const handleYearChange = async (year: 'all' | number) => {
  selectedYear.value = year;
  // 只刷新表格，不刷新看板，避免重复刷新
  await gridApi.reload();
};

// 处理查询条件，将日期区间转换为开始时间和结束时间
const processQueryCondition = (formValues: any) => {
  const condition = { ...formValues };
  // 处理日期区间
  if (condition.incTimeRange && Array.isArray(condition.incTimeRange)) {
    const [startTime, endTime] = condition.incTimeRange;
    if (startTime) {
      condition.startTime = startTime;
    }
    if (endTime) {
      condition.endTime = endTime;
    }
    // 删除原始的日期区间字段
    delete condition.incTimeRange;
  }
  return condition;
};

const tableReload = async () => {
  await gridApi.reload();
  // 刷新看板数据，但只在非年份选择触发时调用
  if (dashboardRef.value) {
    await dashboardRef.value.refreshData();
  }
};
</script>

<template>
  <div class="vp-raw w-full">
    <FormModal @table-reload="tableReload" />
    <!-- 收入看板 -->
    <TransactionDashboard
      ref="dashboardRef"
      type="income"
      @year-change="handleYearChange"
    />
    <!-- 收入列表 -->
    <Grid viewport-fill="section">
      <template #toolbar-tools>
        <Button class="mr-2" type="primary" @click="openAddFormModal">
          新增
        </Button>
        <Button class="ml-auto" type="text" @click="openColumnConfig">
          <ColumnWidthOutlined />
        </Button>
      </template>
      <template #action="{ row }">
        <Button type="link" size="small" @click="openFormModal(row)">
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
