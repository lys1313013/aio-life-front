<script lang="ts" setup>
import type { VbenFormProps } from '#/adapter/form';
import type { VxeGridProps } from '#/adapter/vxe-table';

import { watch } from 'vue';

import { usePreferences } from '@vben/preferences';

import {
  ColumnWidthOutlined,
  DeleteOutlined,
  EditOutlined,
  VerticalAlignTopOutlined,
} from '@ant-design/icons-vue';
import {
  Button,
  Empty,
  FloatButton,
  Popconfirm,
  Spin,
  Tooltip,
} from 'ant-design-vue';

import { useVbenModal } from '#/adapter/modal';
import { useVbenVxeGrid } from '#/adapter/vxe-table';
import { deleteData, query } from '#/api/core/sysDictType';
import GlobalFloatBtn from '#/components/global-float-btn/index.vue';

import { useMobileDictionaryList } from '../use-mobile-dictionary-list';
import FormModal from './form-modal.vue';

interface RowType {
  id: string;
  dictName: string;
  dictType: string;
  remark: string;
  updateTime: string;
}

const { isMobile } = usePreferences();
const {
  failedPage,
  items: tableData,
  loaded,
  loading,
  loadMore,
  nextPage,
  reload,
} = useMobileDictionaryList<RowType>(query, () => isMobile.value);

const [FormModalComponent, formModalApi] = useVbenModal({
  connectedComponent: FormModal,
});

const formOptions: VbenFormProps = {
  // 默认展开
  collapsed: false,
  schema: [
    {
      component: 'Input',
      componentProps: {
        placeholder: '请输入字典名称',
      },
      fieldName: 'dictName',
      label: '字典名称',
    },
  ],
  // 控制表单是否显示折叠按钮
  showCollapseButton: false,
  submitButtonOptions: {
    content: '查询',
  },
  wrapperClass: isMobile.value ? 'mobile-form-wrapper' : '',
  // 是否在字段值改变时提交表单
  submitOnChange: false,
  // 按下回车时是否提交表单
  submitOnEnter: true,
};

const gridOptions: VxeGridProps<RowType> = {
  checkboxConfig: {
    highlight: true,
    labelField: 'name',
  },
  border: true, // 表格是否显示边框
  stripe: true, // 是否显示斑马纹
  columns: [
    { title: '序号', type: 'seq', width: 50 },
    { title: '主键', visible: false },
    { field: 'dictName', title: '字典名称', sortable: true },
    { field: 'dictType', title: '字典标识', sortable: true },
    { field: 'remark', title: '备注', sortable: true },
    { field: 'updateTime', title: '修改时间', sortable: true },

    {
      field: 'action',
      slots: { default: 'action' },
      fixed: 'right',
      title: '操作',
      width: 120,
    },
  ],
  keepSource: true,
  sortConfig: { remote: true },
  pagerConfig: { pageSize: 10 },
  proxyConfig: {
    sort: true,
    ajax: {
      query: async ({ page, sort }, formValues) => {
        const condition = {
          ...formValues,
          ...(sort?.order
            ? { sortField: sort.field, descending: sort.order === 'desc' }
            : {}),
        };
        if (isMobile.value) return reload(condition, page.pageSize);
        return (
          (await query({
            page: page.currentPage,
            pageSize: page.pageSize,
            condition,
          })) ?? { items: [], total: 0 }
        );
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

// 显式指定泛型参数，避免 TS 深度实例化
const [Grid, gridApi] = useVbenVxeGrid<RowType>({
  formOptions: formOptions as any,
  gridOptions: gridOptions as any,
});

const openColumnConfig = () => {
  gridApi.grid?.openCustom();
};

const deleteRow = async (row: RowType) => {
  try {
    await deleteData({
      id: row.id,
    });
    gridApi.reload();
  } catch (error) {
    console.error('捕获异常：', error);
  }
};

const tableReload = () => gridApi.reload();
watch(isMobile, tableReload);
</script>

<template>
  <div class="vp-raw w-full p-4">
    <FormModalComponent @table-reload="tableReload" />

    <!-- 桌面端展示表格，移动端通过 CSS 隐藏表格部分以保留搜索表单 -->
    <Grid :class="{ 'mobile-grid': isMobile }" viewport-fill="page">
      <template #toolbar-tools>
        <Button class="mr-2" type="primary" @click="openAddFormModal">
          新增
        </Button>
        <Button
          aria-label="配置列"
          class="ml-auto"
          type="text"
          @click="openColumnConfig"
        >
          <ColumnWidthOutlined />
        </Button>
      </template>
      <template #action="{ row }">
        <Tooltip title="编辑">
          <Button
            aria-label="编辑"
            type="link"
            size="small"
            @click="openFormModal(row)"
          >
            <template #icon><EditOutlined /></template>
          </Button>
        </Tooltip>
        <Popconfirm
          title="是否确认删除?"
          ok-text="是"
          cancel-text="否"
          @confirm="deleteRow(row)"
        >
          <Tooltip title="删除">
            <Button aria-label="删除" type="link" size="small" danger>
              <template #icon><DeleteOutlined /></template>
            </Button>
          </Tooltip>
        </Popconfirm>
      </template>
    </Grid>

    <!-- 移动端展示卡片列表 -->
    <div
      v-if="isMobile"
      class="mobile-card-list relative mt-4 pb-20"
      :aria-busy="loading"
    >
      <div
        v-if="tableData.length > 0"
        class="overflow-hidden rounded-lg bg-card shadow-sm"
      >
        <div
          v-for="(item, index) in tableData"
          :key="item.id"
          class="p-5"
          :class="{
            'border-t border-zinc-100 dark:border-zinc-800/50': index !== 0,
          }"
        >
          <div class="flex items-start justify-between gap-2">
            <div class="flex min-w-0 flex-col gap-1.5">
              <span
                class="break-words text-[20px] font-bold leading-tight tracking-tight text-card-foreground"
              >
                {{ item.dictName }}
              </span>
              <span
                class="text-[12px] font-medium text-zinc-400 dark:text-zinc-500"
              >
                更新于 {{ item.updateTime || '刚刚' }}
              </span>
            </div>
            <div class="flex min-w-0 max-w-[50%] flex-col items-end gap-2 pt-1">
              <span
                class="rounded-md bg-blue-50/80 px-2 py-0.5 font-mono text-[11px] font-bold text-blue-600 ring-1 ring-inset ring-blue-500/10 dark:bg-blue-500/10 dark:text-blue-400 dark:ring-blue-500/20"
              >
                {{ item.dictType }}
              </span>
              <div class="flex items-center justify-end gap-1">
                <Button
                  type="text"
                  :aria-label="`编辑${item.dictName}`"
                  @click="openFormModal(item)"
                >
                  <template #icon><EditOutlined /></template>
                </Button>
                <Popconfirm
                  :title="`确定删除「${item.dictName}」？`"
                  ok-text="删除"
                  cancel-text="取消"
                  @confirm="deleteRow(item)"
                >
                  <Button
                    type="text"
                    danger
                    :aria-label="`删除${item.dictName}`"
                  >
                    <template #icon><DeleteOutlined /></template>
                  </Button>
                </Popconfirm>
              </div>
            </div>
          </div>

          <div v-if="item.remark" class="card-content mt-3">
            <div
              class="relative overflow-hidden rounded-xl bg-zinc-50/50 p-3 dark:bg-zinc-800/30"
            >
              <div
                class="absolute left-0 top-0 h-full w-1 bg-zinc-200 dark:bg-zinc-700"
              ></div>
              <span
                class="text-[13px] leading-relaxed text-zinc-500 dark:text-zinc-400"
              >
                {{ item.remark }}
              </span>
            </div>
          </div>
        </div>
      </div>

      <Empty v-else-if="loaded" class="!m-0 rounded-lg bg-card py-10" />
      <div v-else class="min-h-24 rounded-lg bg-card"></div>
      <Spin
        v-if="loading"
        aria-label="加载字典"
        class="pointer-events-none absolute -top-4 right-1"
        size="small"
      />
      <div v-if="failedPage || nextPage" class="mt-3 flex justify-center">
        <Button type="text" :disabled="loading" @click="loadMore">
          {{ failedPage ? '重试' : '加载更多' }}
        </Button>
      </div>

      <!-- 移动端悬浮按钮 -->
      <GlobalFloatBtn @click="openAddFormModal" />

      <FloatButton.BackTop
        :visibility-height="400"
        :style="{ right: '28px', bottom: '88px' }"
      >
        <template #icon>
          <VerticalAlignTopOutlined />
        </template>
      </FloatButton.BackTop>
    </div>
  </div>
</template>

<style scoped>
.mobile-card-list {
  @apply flex flex-col;
}

.card-content {
  @apply text-sm;
}

/* 移动端样式覆盖：隐藏表格主体、分页以及所有辅助组件（如滚动条、边框线等） */
:deep(.mobile-grid .vxe-table--render-wrapper),
:deep(.mobile-grid .vxe-table--main-wrapper),
:deep(.mobile-grid .vxe-table--scroll-x-handle),
:deep(.mobile-grid .vxe-table--scroll-y-handle),
:deep(.mobile-grid .vxe-table--fixed-left-wrapper),
:deep(.mobile-grid .vxe-table--fixed-right-wrapper),
:deep(.mobile-grid .vxe-table--border-line),
:deep(.mobile-grid .vxe-toolbar),
:deep(.mobile-grid .vxe-pager),
:deep(.mobile-grid .vben-vxe-grid__grid-wrapper),
:deep(.mobile-grid .vxe-grid--main-wrapper),
:deep(.mobile-grid .vxe-grid--layout-wrapper),
:deep(.mobile-grid .vxe-table) {
  display: none !important;
  height: 0 !important;
  min-height: 0 !important;
  padding: 0 !important;
  margin: 0 !important;
  border: none !important;
}

/* 允许 Header 显示（因为搜索框在这里），但重置其最小高度 */
:deep(.mobile-grid .vxe-grid--layout-header-wrapper) {
  display: block !important;
  height: auto !important;
  min-height: 0 !important;
  padding: 0 !important;
}

/* 强制消除搜索框下方的所有间隙 */
:deep(.mobile-grid .vxe-grid) {
  min-height: 0 !important;
  padding-bottom: 0 !important;
  background: transparent !important;
}

:deep(.mobile-grid .vben-vxe-grid) {
  min-height: 0 !important;
  padding: 0 !important;
  margin-bottom: 0 !important;
  background: transparent !important;
  border: none !important;
}

/* 隐藏那个奇怪的背景分隔条 */
:deep(.mobile-grid .bg-background-deep) {
  display: none !important;
}

/* 统一移动端搜索表单容器上下间距，消除 pb-8 等带来的不一致 */
:deep(.mobile-grid .relative.rounded.py-3) {
  padding-top: 0 !important;
  padding-bottom: 0 !important;
}

/* 移动端搜索区域优化 */
:deep(.mobile-form-wrapper) {
  @apply !mb-4 !p-0;
}

:deep(.mobile-form-wrapper .ant-form) {
  @apply rounded-xl border border-zinc-100 bg-white p-3 shadow-sm dark:border-zinc-800 dark:bg-[#171717];
}

:deep(.mobile-form-wrapper .ant-form-item) {
  @apply !mr-0 mb-2 flex-row items-center justify-between;
}

:deep(.mobile-form-wrapper .ant-form-item-label) {
  @apply flex-shrink-0 !pb-0;
}

:deep(.mobile-form-wrapper .ant-form-item-control) {
  @apply flex-grow-0;
}

:deep(.mobile-form-wrapper .ant-form-item-control-input-content) {
  @apply flex justify-end;
}

:deep(.mobile-form-wrapper .ant-input),
:deep(.mobile-form-wrapper .ant-select-selector) {
  @apply !w-48 !rounded-lg;
}

:deep(.mobile-form-wrapper .vben-form-actions) {
  @apply !mt-1 flex w-full gap-3 border-t border-zinc-100 pt-2 dark:border-zinc-800;
}

:deep(.mobile-form-wrapper .vben-form-actions > button) {
  @apply !h-10 flex-1 !rounded-lg;
}

/* 移除卡片标题下的横线 */
:deep(.mobile-card .ant-card-head) {
  min-height: 40px;
  border-bottom: none !important;
}
</style>
