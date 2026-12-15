<script lang="ts" setup>
import type { VbenFormProps } from '#/adapter/form';
import type { VxeGridProps } from '#/adapter/vxe-table';
import type { UserVO } from '#/api/payload';

import {
  ColumnWidthOutlined,
  DeleteOutlined,
  EditOutlined,
  PlusOutlined,
  UserOutlined,
} from '@ant-design/icons-vue';
import { Avatar, Badge, Button, message, Popconfirm } from 'ant-design-vue';

import { useVbenModal } from '#/adapter/modal';
import { useVbenVxeGrid } from '#/adapter/vxe-table';
import { deleteUserApi, getUserListApi } from '#/api/system/user';
import { getPublicImageUrl } from '#/utils/public-image';

import FormModal from './form-modal.vue';

const [FormModalComponent, formModalApi] = useVbenModal({
  connectedComponent: FormModal,
});

const formOptions: VbenFormProps = {
  collapsed: false,
  schema: [
    {
      component: 'Input',
      componentProps: {
        placeholder: '请输入用户名/昵称',
      },
      fieldName: 'keyword',
      label: '关键词',
    },
  ],
  showCollapseButton: false,
  submitButtonOptions: {
    content: '查询',
  },
};

const gridOptions: VxeGridProps<UserVO> = {
  checkboxConfig: {
    highlight: true,
    labelField: 'username',
  },
  columns: [
    { title: 'ID', field: 'id', width: 80 },
    { field: 'username', title: '用户名' },
    {
      field: 'nickname',
      slots: { default: 'nickname' },
      title: '昵称',
      minWidth: 140,
    },
    { field: 'role', title: '角色' },
    { field: 'email', title: '邮箱' },
    { field: 'createTime', title: '创建时间', width: 180 },
    {
      field: 'lastActiveTime',
      title: '最后活跃时间',
      width: 180,
      formatter: ({ cellValue }) => cellValue || '-',
    },
    {
      field: 'isOnline',
      slots: { default: 'isOnline' },
      title: '是否在线',
      width: 100,
    },
    {
      field: 'action',
      slots: { default: 'action' },
      fixed: 'right',
      title: '操作',
      width: 150,
    },
  ],
  pagerConfig: {},
  proxyConfig: {
    ajax: {
      query: async ({ page }, formValues) => {
        const res = await getUserListApi({
          page: page.currentPage,
          pageSize: page.pageSize,
          ...formValues,
        });
        return {
          items: res.items,
          total: res.total,
        };
      },
    },
  },
  toolbarConfig: {
    custom: false,
    slots: {
      tools: 'toolbar-tools',
    },
  },
};

const [Grid, gridApi] = useVbenVxeGrid({
  formOptions,
  gridOptions,
} as any);

const openColumnConfig = () => {
  gridApi.grid?.openCustom();
};

function openFormModal(row?: UserVO) {
  formModalApi.setData({ values: row || {} }).open();
}

async function handleDelete(row: UserVO) {
  if (!row.id) return;
  try {
    await deleteUserApi(row.id);
    message.success('删除成功');
    gridApi.reload();
  } catch (error) {
    console.error(error);
  }
}

function handleReload() {
  gridApi.reload();
}
</script>

<template>
  <div class="p-4">
    <FormModalComponent @reload="handleReload" />
    <Grid viewport-fill="page">
      <template #toolbar-tools>
        <Button type="primary" @click="openFormModal()">
          <PlusOutlined />
          新增用户
        </Button>
        <Button class="ml-auto" type="text" @click="openColumnConfig">
          <ColumnWidthOutlined />
        </Button>
      </template>
      <template #nickname="{ row }">
        <div class="flex items-center gap-2">
          <Avatar
            :src="getPublicImageUrl(row.avatarUrl)"
            :size="28"
            class="shrink-0"
          >
            <template #icon><UserOutlined /></template>
          </Avatar>
          <span class="truncate">{{ row.nickname }}</span>
        </div>
      </template>
      <template #isOnline="{ row }">
        <Badge
          :color="row.isOnline ? 'green' : 'gray'"
          :text="row.isOnline ? '在线' : '离线'"
        />
      </template>
      <template #action="{ row }">
        <Button type="link" size="small" @click="openFormModal(row)">
          <EditOutlined />
        </Button>
        <Popconfirm title="确认删除该用户吗？" @confirm="handleDelete(row)">
          <Button type="link" size="small" danger>
            <DeleteOutlined />
          </Button>
        </Popconfirm>
      </template>
    </Grid>
  </div>
</template>
