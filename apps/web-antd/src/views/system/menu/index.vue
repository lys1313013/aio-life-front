<script setup lang="ts">
import type { TreeProps } from 'ant-design-vue';

import type { SysMenuAdminItem, SysMenuSaveReq } from '#/api/core/menu';

import { computed, onMounted, ref } from 'vue';

import { VbenIcon } from '@vben/common-ui';
import { useUserStore } from '@vben/stores';

import {
  Button,
  Checkbox,
  Empty,
  Form,
  Input,
  InputNumber,
  message,
  Popconfirm,
  Popover,
  Select,
  Spin,
  Table,
  Tree,
  TreeSelect,
} from 'ant-design-vue';

import {
  createMenuApi,
  deleteMenuApi,
  getMenuAdminTreeApi,
  getMenuRoleOptionsApi,
  updateMenuApi,
  updateMenuSortApi,
  updateMenuVisibleClientsApi,
} from '#/api/core/menu';
import { AppModal as Modal } from '#/components/app-modal';
import { router } from '#/router';
import { refreshNavigation } from '#/router/navigation';
import { accessRoutes } from '#/router/routes';
import { useAuthStore } from '#/store';
import { platformOptions } from '#/utils/binding-platforms';

import { useMenuDrag } from './use-menu-drag';

const loading = ref(false);
const list = ref<SysMenuAdminItem[]>([]);

const menuTreeScroll = ref<HTMLElement>();
const menuTableArea = ref<HTMLElement>();
const expandedRowKeys = ref<string[]>([]);
const expandedTreeKeys = ref<string[]>([]);
const selectedId = ref<null | string>(null);
const sortingIds = ref<string[]>([]);
const deletingIds = ref<string[]>([]);

const findMenu = (
  id: null | string,
  nodes = list.value,
): SysMenuAdminItem | undefined => {
  for (const node of nodes) {
    if (node.id === id) return node;
    const child = findMenu(id, node.children ?? []);
    if (child) return child;
  }
};

const selectedMenu = computed(() => findMenu(selectedId.value));
const detailRows = computed(() =>
  selectedMenu.value ? [selectedMenu.value] : [],
);
const treeData = computed(() => {
  const build = (
    nodes: SysMenuAdminItem[],
  ): NonNullable<TreeProps['treeData']> =>
    nodes.map((node) => ({
      key: node.id,
      title: node.meta?.title || node.name,
      iconName: node.meta?.icon,
      iconColor: node.iconColor,
      inactive: node.visibleClients === 0,
      children: node.children?.length ? build(node.children) : undefined,
    }));
  return build(list.value);
});
const selectMenu = (id: string) => {
  selectedId.value = id;
  if (!expandedRowKeys.value.includes(id)) expandedRowKeys.value.push(id);
};
const handleSelect: TreeProps['onSelect'] = (_keys, { node }) => {
  selectMenu(String(node.key));
};
const isBusy = (id: string) =>
  visibilityChanging.value[id] === true ||
  deletingIds.value.includes(id) ||
  sortingIds.value.includes(id);

const sortMenus = (nodes: SysMenuAdminItem[]) => {
  nodes.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
};
const removeMenu = (
  id: string,
  nodes = list.value,
): SysMenuAdminItem | undefined => {
  const index = nodes.findIndex((node) => node.id === id);
  if (index !== -1) return nodes.splice(index, 1)[0];
  for (const node of nodes) {
    const removed = removeMenu(id, node.children ?? []);
    if (removed) {
      if (!node.children?.length) delete node.children;
      return removed;
    }
  }
};
const applyMenu = (saved: SysMenuAdminItem) => {
  const previous = findMenu(saved.id);
  // Single-menu responses do not include descendants.
  const updated = { ...previous, ...saved, children: previous?.children };
  const parent = updated.parentId ? findMenu(updated.parentId) : undefined;
  if (previous?.parentId === updated.parentId) {
    Object.assign(previous, updated);
  } else {
    removeMenu(updated.id);
    (parent ? (parent.children ??= []) : list.value).push(updated);
  }
  sortMenus(parent?.children ?? list.value);
};
const pruneExpandedKeys = () => {
  const ids = new Set(extractAllRowKeys(list.value));
  expandedTreeKeys.value = expandedTreeKeys.value.filter((id) => ids.has(id));
  expandedRowKeys.value = expandedRowKeys.value.filter((id) => ids.has(id));
};

const editVisible = ref(false);
const saving = ref(false);
const editingId = ref<null | string>(null);
const visibilityChanging = ref<Record<string, boolean>>({});
const userStore = useUserStore();
const authStore = useAuthStore();

const form = ref<SysMenuSaveReq>({
  name: '',
  path: '',
  parentId: '',
  visibleClients: 3,
  sortOrder: 0,
  roles: '',
  component: '',
  redirect: '',
  meta: {},
});

const clientOptions = [{ label: 'Web', value: 1 }, { label: '手机端', value: 2 }];
const selectedClients = computed<number[]>({
  get: () => clientOptions.filter(option => ((form.value.visibleClients ?? 3) & option.value) !== 0).map(option => option.value),
  set: values => { form.value.visibleClients = values.reduce((mask, bit) => mask | bit, 0); },
});

const metaTitle = ref('');
const metaIcon = ref('');
const requiredBindingPlatform = ref<string>();
const bindingOptions = platformOptions.map(({ label, value }) => ({
  label,
  value,
}));
const metaText = ref('{}');

const protectedPaths = new Set(['/system', '/system/menu']);
const isProtectedMenu = (row: { path?: string }) =>
  protectedPaths.has(String(row?.path || ''));

type RoleOption = { label: string; value: string };
const roleOptions = ref<RoleOption[]>([]);
const roleOptionsLoading = ref(false);
const selectableRoleOptions = computed(() => roleOptions.value);

const selectedRoles = ref<string[]>([]);

const columnHelp: Record<string, string> = {
  path: '页面访问地址，如 /record/weread。',
  component: '对应的前端页面组件；BasicLayout 表示布局容器。',
  roles: '可访问此菜单的角色；留空表示不限制角色。',
};

const columns: any[] = [
  { title: '标题', key: 'title', width: 180 },
  {
    title: '路径',
    dataIndex: 'path',
    key: 'path',
    width: 200,
    ellipsis: true,
  },
  {
    title: '组件',
    dataIndex: 'component',
    key: 'component',
    ellipsis: true,
  },
  {
    title: '角色',
    dataIndex: 'roles',
    key: 'roles',
    width: 88,
    ellipsis: true,
  },
  { title: '展示端', key: 'visibleClients', width: 180 },
  { title: '排序', dataIndex: 'sortOrder', key: 'sortOrder', width: 64, align: 'center' },
  { title: '操作', key: 'action', width: 88, align: 'center' },
];

const parseRoles = (raw?: string) => {
  if (!raw) return [];
  const t = raw.trim();
  if (!t) return [];
  return t
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);
};

type ParentTreeNode = {
  children?: ParentTreeNode[];
  key: string;
  title: string;
  value: string;
};

const parentTreeOptions = computed<ParentTreeNode[]>(() => {
  const build = (nodes: SysMenuAdminItem[]): ParentTreeNode[] =>
    nodes
      .filter((x) => x.id !== editingId.value)
      .map((x) => ({
        key: String(x.id),
        title: x.meta?.title ?? x.name,
        value: String(x.id),
        children: x.children?.length ? build(x.children) : undefined,
      }));
  return [
    {
      key: 'root',
      title: '根节点',
      value: '',
      children: build(list.value),
    },
  ];
});

const load = async () => {
  loading.value = true;
  try {
    list.value = await getMenuAdminTreeApi();
    pruneExpandedKeys();
    if (selectedId.value && !selectedMenu.value) selectedId.value = null;
  } catch {
    // 全局拦截器已提示
  } finally {
    loading.value = false;
  }
};

const extractAllRowKeys = (nodes: SysMenuAdminItem[]): string[] => {
  let keys: string[] = [];
  for (const node of nodes) {
    if (node.children && node.children.length > 0) {
      keys.push(String(node.id));
      keys = keys.concat(extractAllRowKeys(node.children));
    }
  }
  return keys;
};

const isAllExpanded = computed(() => {
  const keys = extractAllRowKeys(list.value);
  return (
    keys.length > 0 && keys.every((id) => expandedTreeKeys.value.includes(id))
  );
});

const toggleExpandAll = () => {
  expandedTreeKeys.value = isAllExpanded.value
    ? []
    : extractAllRowKeys(list.value);
};

const loadRoleOptions = async () => {
  roleOptionsLoading.value = true;
  try {
    const roles = await getMenuRoleOptionsApi();
    roleOptions.value = (roles || []).map((r) => ({ label: r, value: r }));
  } catch {
    // 全局拦截器已提示
    roleOptions.value = [
      { label: 'admin', value: 'admin' },
      { label: 'user', value: 'user' },
    ];
  } finally {
    roleOptionsLoading.value = false;
  }
};

const refreshAccessibleMenus = async () => {
  const userInfo = userStore.userInfo || (await authStore.fetchUserInfo());
  const userRoles = userInfo.roles ?? [];
  await refreshNavigation({ roles: userRoles, router, routes: accessRoutes });
};

const openCreate = (parentId = '') => {
  editingId.value = null;
  form.value = {
    name: '',
    path: '',
    parentId,
    visibleClients: 3,
    sortOrder: 0,
    roles: '',
    component: '',
    iconColor: '',
    searchKeywords: [],
    redirect: '',
    meta: {},
  };
  selectedRoles.value = [];
  metaTitle.value = '';
  metaIcon.value = '';
  requiredBindingPlatform.value = undefined;
  metaText.value = '{}';
  editVisible.value = true;
};

const openEdit = (row: any) => {
  const r = row as SysMenuAdminItem;
  editingId.value = String(r.id);
  form.value = {
    name: r.name,
    path: r.path,
    parentId: r.parentId ?? '',
    visibleClients: r.visibleClients,
    sortOrder: r.sortOrder ?? 0,
    roles: r.roles ?? '',
    component: r.component ?? '',
    iconColor: r.iconColor ?? '',
    searchKeywords: [...(r.searchKeywords ?? [])],
    redirect: r.redirect ?? '',
    meta: r.meta ?? {},
  };
  const roles = parseRoles(r.roles);
  selectedRoles.value = roles;
  const metaObj = { ...r.meta };
  metaTitle.value = metaObj.title || '';
  metaIcon.value = metaObj.icon || '';
  delete metaObj.title;
  delete metaObj.icon;
  requiredBindingPlatform.value = metaObj.requiredBindingPlatform;
  delete metaObj.requiredBindingPlatform;
  metaText.value =
    Object.keys(metaObj).length > 0 ? JSON.stringify(metaObj, null, 2) : '{}';

  editVisible.value = true;
};

const isProtectedEditing = computed(() => isProtectedMenu(form.value));

const parseMeta = () => {
  const raw = (metaText.value || '').trim();
  if (!raw) return {};
  const obj = JSON.parse(raw) as any;
  if (obj == null || Array.isArray(obj) || typeof obj !== 'object') {
    throw new Error('meta 必须是 JSON 对象');
  }
  return obj as Record<string, any>;
};

const save = async () => {
  saving.value = true;
  try {
    const normalizedSelectedRoles = Array.from(
      new Set(selectedRoles.value.map((x) => x.trim()).filter(Boolean)),
    );
    const iconColor = form.value.iconColor?.trim() || '';
    if (iconColor && !/^#[0-9a-f]{6}$/i.test(iconColor)) {
      message.error('请输入六位颜色值，如 #427bea');
      return;
    }
    const parsedMeta = parseMeta();
    if (metaTitle.value) parsedMeta.title = metaTitle.value.trim();
    if (metaIcon.value) parsedMeta.icon = metaIcon.value.trim();
    delete parsedMeta.requiredBindingPlatform;
    if (requiredBindingPlatform.value) {
      parsedMeta.requiredBindingPlatform = requiredBindingPlatform.value;
    }

    const { searchKeywords = [], ...fields } = form.value;
    const words = searchKeywords.map((word) => word.trim()).filter(Boolean);
    const original = editingId.value == null ? null : findMenu(editingId.value);
    // 编辑其他属性时不覆盖另一位管理员已更新的关键词。
    const unchanged = original && JSON.stringify(words) === JSON.stringify(original.searchKeywords ?? []);
    const payload = {
      ...fields,
      ...(unchanged ? {} : { searchKeywords: words }),
      parentId: form.value.parentId || null,
      iconColor: iconColor || null,
      name: form.value.name?.trim(),
      path: form.value.path?.trim(),
      component: form.value.component?.trim() || null,
      redirect: form.value.redirect?.trim() || null,
      roles: normalizedSelectedRoles.join(',') || null,
      sortOrder: form.value.sortOrder ?? 0,
      meta: parsedMeta,
    };
    if (isProtectedMenu(payload)) {
      payload.visibleClients = 3;
    }
    if (!payload.name || !payload.path) {
      message.error('name/path 不能为空');
      return;
    }
    const saved =
      editingId.value == null
        ? await createMenuApi(payload)
        : await updateMenuApi(editingId.value, payload);
    applyMenu(saved);
    pruneExpandedKeys();
    if (editingId.value == null) {
      selectMenu(saved.id);
    }
    // Reveal the selected node after creation or a parent change.
    let ancestor = findMenu(selectedId.value)?.parentId;
    while (ancestor) {
      if (!expandedTreeKeys.value.includes(ancestor))
        expandedTreeKeys.value.push(ancestor);
      if (!expandedRowKeys.value.includes(ancestor))
        expandedRowKeys.value.push(ancestor);
      ancestor = findMenu(ancestor)?.parentId;
    }
    editVisible.value = false;
    await refreshAccessibleMenus();
  } catch {
    // 全局拦截器已提示
  } finally {
    saving.value = false;
  }
};

const updateVisibleClients = async (row: Record<string, any>, bits: (string | number | boolean)[]) => {
  const id: string = row.id;
  if (isBusy(id) || isProtectedMenu(row)) return;
  const mask = bits.reduce<number>((value, bit) => value | Number(bit), 0);
  visibilityChanging.value = { ...visibilityChanging.value, [id]: true };
  try {
    applyMenu(await updateMenuVisibleClientsApi(id, mask));
    await refreshAccessibleMenus();
  } catch {
    await load();
  } finally {
    visibilityChanging.value = { ...visibilityChanging.value, [id]: false };
  }
};

const getSortableSiblings = (id: string) => {
  if (loading.value || sortingIds.value.length > 0) return;
  const source = findMenu(id);
  if (!source) return;
  const siblings = source.parentId
    ? findMenu(source.parentId)?.children
    : list.value;
  if (
    siblings &&
    siblings.length > 1 &&
    !siblings.some((item) => isBusy(item.id))
  )
    return siblings;
};

const handleDrop = async (
  sourceId: string,
  targetId: string,
  after: boolean,
) => {
  const siblings = getSortableSiblings(sourceId);
  const source = siblings?.find((item) => item.id === sourceId);
  if (!siblings || !source || sourceId === targetId) return;
  const ordered = siblings.filter((item) => item.id !== sourceId);
  const targetIndex = ordered.findIndex((item) => item.id === targetId);
  if (targetIndex === -1) return;
  ordered.splice(targetIndex + (after ? 1 : 0), 0, source);
  if (ordered.every((item, index) => item.id === siblings[index]?.id)) return;
  const firstSort = Math.min(...siblings.map((item) => item.sortOrder ?? 0));
  const changes = ordered
    .map((item, index) => ({ item, sortOrder: firstSort + index }))
    .filter(({ item, sortOrder }) => item.sortOrder !== sortOrder);
  sortingIds.value = siblings.map((item) => item.id);
  try {
    // Wait for every request before recovering from a partially failed reorder.
    const results = await Promise.allSettled(
      changes.map(({ item, sortOrder }) =>
        updateMenuSortApi(item.id, sortOrder),
      ),
    );
    if (results.some((result) => result.status === 'rejected')) {
      await load();
    } else {
      changes.forEach(({ item, sortOrder }) => {
        item.sortOrder = sortOrder;
      });
      siblings.splice(0, siblings.length, ...ordered);
    }
    await refreshAccessibleMenus();
  } catch {
    // 全局拦截器已提示
  } finally {
    sortingIds.value = [];
  }
};

const menuDrag = useMenuDrag({
  canStart: (id) => !!getSortableSiblings(id),
  canDrop: (sourceId, targetId) =>
    sourceId !== targetId &&
    getSortableSiblings(sourceId)?.some((item) => item.id === targetId) ===
      true,
  drop: handleDrop,
});

const menuTableRow = (record: SysMenuAdminItem) => ({
  'data-menu-id': record.id,
  class: [
    record.id === selectedId.value ? 'menu-selected-row' : '',
    menuDrag.rowClass(record.id, menuTableArea.value),
  ].join(' '),
});

const handleDelete = async (id: string) => {
  const row = findMenu(id);
  if (!row) return;
  deletingIds.value.push(row.id);
  try {
    await deleteMenuApi(row.id);
    const removedSelection = !!findMenu(selectedId.value, [row]);
    removeMenu(row.id);
    pruneExpandedKeys();
    if (removedSelection) {
      selectedId.value = null;
      if (row.parentId && findMenu(row.parentId)) selectMenu(row.parentId);
    }
    message.success('删除成功');
    await refreshAccessibleMenus();
  } catch {
    // 全局拦截器已提示
  } finally {
    deletingIds.value = deletingIds.value.filter((id) => id !== row.id);
  }
};

onMounted(() => {
  load();
  loadRoleOptions();
});
</script>

<template>
  <div class="menu-page p-3 md:p-4">
    <Spin :spinning="loading">
      <div class="menu-layout rounded-xl bg-background">
        <aside class="menu-sidebar min-w-0" aria-label="菜单导航">
          <div class="menu-toolbar justify-start">
            <Button
              type="text"
              shape="circle"
              :aria-label="isAllExpanded ? '全部折叠' : '全部展开'"
              :title="isAllExpanded ? '全部折叠' : '全部展开'"
              :disabled="loading"
              @click="toggleExpandAll"
            >
              <template #icon>
                <svg
                  class="size-5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.6"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <template v-if="isAllExpanded">
                    <path
                      d="M4 2h16M4 22h16M12 4v6m-3-3 3 3 3-3M12 20v-6m-3 3 3-3 3 3"
                    />
                  </template>
                  <template v-else>
                    <path
                      d="M4 10h16M4 14h16M12 8V2m-3 3 3-3 3 3M12 16v6m-3-3 3 3 3-3"
                    />
                  </template>
                </svg>
              </template>
            </Button>
          </div>

          <div
            ref="menuTreeScroll"
            class="menu-tree-scroll"
            @click.capture="menuDrag.guardClick"
            @contextmenu="menuDrag.guardContextMenu"
            @mousedown="menuDrag.start"
            @pointerdown.capture="menuDrag.resetClick"
            @touchmove="menuDrag.moveTouch"
            @touchstart.passive="menuDrag.start"
          >
            <Tree
              v-if="treeData.length > 0"
              class="menu-tree"
              :tree-data="treeData"
              :selected-keys="selectedId ? [selectedId] : []"
              v-model:expanded-keys="expandedTreeKeys"
              block-node
              @select="handleSelect"
            >
              <template #title="{ key, title, iconName, iconColor, inactive }">
                <span
                  class="flex w-full items-center gap-2"
                  data-menu-drag-handle
                  :data-menu-id="key"
                  :class="[
                    { 'text-muted-foreground': inactive },
                    menuDrag.rowClass(String(key), menuTreeScroll),
                  ]"
                >
                  <Spin v-if="isBusy(String(key))" size="small" />
                  <VbenIcon
                    v-else-if="iconName"
                    :icon="iconName"
                    :style="{ color: iconColor || undefined }"
                    class="size-4 shrink-0"
                  />
                  <span class="truncate" :title="title">{{ title }}</span>
                </span>
              </template>
            </Tree>
            <Empty
              v-else-if="!loading"
              :image="Empty.PRESENTED_IMAGE_SIMPLE"
              description="暂无菜单"
            />
          </div>
        </aside>
        <section
          ref="menuTableArea"
          class="menu-detail min-w-0"
          aria-label="菜单明细"
          @click.capture="menuDrag.guardClick"
          @contextmenu="menuDrag.guardContextMenu"
          @mousedown="menuDrag.start"
          @pointerdown.capture="menuDrag.resetClick"
          @touchmove="menuDrag.moveTouch"
          @touchstart.passive="menuDrag.start"
        >
          <div class="menu-toolbar justify-end">
            <Button
              type="text"
              shape="circle"
              aria-label="新增子菜单"
              title="新增子菜单"
              :disabled="!selectedMenu || isBusy(selectedMenu.id)"
              @click="selectedMenu && openCreate(selectedMenu.id)"
            >
              <template #icon>
                <VbenIcon icon="lucide:folder-plus" class="size-4" />
              </template>
            </Button>
            <Button
              type="text"
              shape="circle"
              aria-label="新增菜单"
              title="新增菜单"
              @click="openCreate()"
            >
              <template #icon>
                <VbenIcon icon="lucide:plus" class="size-4" />
              </template>
            </Button>
          </div>
          <Table
            class="menu-table"
            size="small"
            :data-source="detailRows"
            :columns="columns"
            :pagination="false"
            row-key="id"
            v-model:expanded-row-keys="expandedRowKeys"
            table-layout="fixed"
            :scroll="{ x: 920 }"
            :custom-row="menuTableRow"
          >
            <template #emptyText>
              <Empty
                :image="Empty.PRESENTED_IMAGE_SIMPLE"
                :description="
                  loading ? false : list.length > 0 ? '请选择菜单' : '暂无菜单'
                "
              />
            </template>
            <template #headerCell="{ column }">
              <span class="inline-flex items-center gap-1">
                {{ column.title }}
                <Popover
                  v-if="columnHelp[String(column.key)]"
                  :content="columnHelp[String(column.key)]"
                  :trigger="['hover', 'focus', 'click']"
                >
                  <button
                    type="button"
                    class="inline-flex size-6 items-center justify-center rounded text-muted-foreground hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
                    :aria-label="`${column.title}说明`"
                  >
                    <VbenIcon icon="lucide:circle-help" class="size-3.5" />
                  </button>
                </Popover>
              </span>
            </template>
            <template #bodyCell="{ column, record }">
              <template v-if="column.key === 'title'">
                <div
                  class="flex items-center gap-2"
                  :data-menu-drag-handle="
                    record.id !== selectedId && getSortableSiblings(record.id)
                      ? ''
                      : undefined
                  "
                >
                  <VbenIcon
                    v-if="record.meta?.icon"
                    :icon="record.meta.icon"
                    :style="{ color: record.iconColor || undefined }"
                    class="size-4 flex-shrink-0 text-foreground"
                  />
                  <div>
                    <div class="font-medium">
                      {{ record.meta?.title ?? record.name }}
                    </div>
                  </div>
                </div>
              </template>
              <template v-else-if="column.key === 'visibleClients'">
                <Spin :spinning="visibilityChanging[record.id] === true" size="small">
                  <Checkbox.Group
                    :aria-label="`${record.meta?.title ?? record.name} 展示端`"
                    :value="clientOptions.filter(option => ((record.visibleClients ?? 3) & option.value) !== 0).map(option => option.value)"
                    :options="clientOptions"
                    :disabled="isProtectedMenu(record) || isBusy(record.id)"
                    @change="updateVisibleClients(record, $event)"
                  />
                </Spin>
              </template>
              <template v-else-if="column.key === 'sortOrder'">
                <span class="tabular-nums">{{ record.sortOrder }}</span>
              </template>
              <template v-else-if="column.key === 'action'">
                <div class="flex items-center justify-center gap-1">
                  <Button
                    size="small"
                    type="link"
                    :disabled="isBusy(record.id)"
                    @click="openEdit(record)"
                    aria-label="编辑菜单"
                    title="编辑"
                  >
                    <template #icon>
                      <VbenIcon icon="lucide:edit" class="size-4" />
                    </template>
                  </Button>
                  <Popconfirm
                    :title="`确定要删除「${record.meta?.title || record.name}」吗？`"
                    @confirm="handleDelete(record.id)"
                  >
                    <Button
                      danger
                      size="small"
                      type="link"
                      :loading="deletingIds.includes(record.id)"
                      :disabled="isProtectedMenu(record) || isBusy(record.id)"
                      aria-label="删除菜单"
                      title="删除"
                    >
                      <template #icon>
                        <VbenIcon icon="lucide:trash-2" class="size-4" />
                      </template>
                    </Button>
                  </Popconfirm>
                </div>
              </template>
            </template>
          </Table>
        </section>
      </div>
    </Spin>

    <Modal
      v-model:open="editVisible"
      :title="editingId == null ? '新增菜单' : '编辑菜单'"
      :confirm-loading="saving"
      :width="820"
      centered
      @ok="save"
    >
      <Form layout="vertical">
        <div class="mb-3 rounded-md bg-muted/30 p-3">
          <div class="grid grid-cols-1 gap-x-4 sm:grid-cols-2">
            <Form.Item label="名称">
              <Input v-model:value="metaTitle" placeholder="例如 时间管理" />
            </Form.Item>
            <Form.Item label="路由名称">
              <Input
                v-model:value="form.name"
                placeholder="例如 TimeManagement"
              />
            </Form.Item>
          </div>
          <div class="grid grid-cols-1 gap-x-4 sm:grid-cols-2">
            <Form.Item label="父节点">
              <TreeSelect
                v-model:value="form.parentId"
                :tree-data="parentTreeOptions"
                tree-default-expand-all
                show-search
                allow-clear
              />
            </Form.Item>
            <Form.Item label="路由">
              <Input
                v-model:value="form.path"
                placeholder="例如 /time-management"
              />
            </Form.Item>
          </div>
          <Form.Item label="前端组件">
            <Input
              v-model:value="form.component"
              placeholder="例如 BasicLayout 或 system/menu/index"
            />
          </Form.Item>
          <Form.Item label="搜索关键词" data-enter-submit="ignore">
            <Select
              v-model:value="form.searchKeywords"
              mode="tags"
              :open="false"
              aria-label="搜索关键词"
              :token-separators="[',', '，']"
              placeholder="输入后按回车添加，可用逗号分隔"
              allow-clear
            />
          </Form.Item>
          <Form.Item label="显示所需账号">
            <Select
              v-model:value="requiredBindingPlatform"
              :options="bindingOptions"
              placeholder="不限制"
              allow-clear
            />
          </Form.Item>
          <div class="grid grid-cols-1 gap-x-4 sm:grid-cols-2">
            <Form.Item label="图标">
              <div class="flex items-center gap-2">
                <div
                  class="flex size-8 shrink-0 items-center justify-center rounded-md border border-stone-200 text-lg text-stone-600 dark:border-stone-700 dark:text-stone-300"
                  title="图标预览"
                >
                  <VbenIcon
                    v-if="metaIcon.trim()"
                    :icon="metaIcon.trim()"
                    :style="{ color: form.iconColor || undefined }"
                    class="size-5"
                    data-testid="menu-icon-preview"
                  />
                </div>
                <Input
                  v-model:value="metaIcon"
                  class="min-w-0 flex-1"
                  placeholder="例如 mdi:clock-outline"
                />
              </div>
            </Form.Item>
            <Form.Item label="图标颜色">
              <div class="flex items-center gap-2">
                <input
                  type="color"
                  aria-label="选择图标颜色"
                  class="h-8 w-10 shrink-0 cursor-pointer rounded border-0 bg-transparent p-0"
                  :value="form.iconColor || '#427bea'"
                  @input="
                    form.iconColor = ($event.target as HTMLInputElement).value
                  "
                />
                <Input
                  v-model:value="form.iconColor"
                  placeholder="默认颜色"
                  allow-clear
                  aria-label="图标颜色值"
                />
              </div>
            </Form.Item>
            <Form.Item label="Roles（空=所有人可见）">
              <Select
                v-model:value="selectedRoles"
                mode="multiple"
                :options="selectableRoleOptions"
                :loading="roleOptionsLoading"
                allow-clear
                placeholder="选择可访问角色"
              />
              <div class="mt-1 text-xs text-stone-400">
                留空表示所有人可见；选择后表示仅所选角色可见。
              </div>
            </Form.Item>
          </div>
          <div class="grid grid-cols-1 gap-x-4 sm:grid-cols-2">
            <Form.Item label="排序 sortOrder">
              <InputNumber
                v-model:value="form.sortOrder"
                class="w-full"
                :min="-9999"
                :max="9999"
              />
            </Form.Item>
            <Form.Item label="展示端">
              <Checkbox.Group v-model:value="selectedClients" :options="clientOptions" :disabled="saving || isProtectedEditing" aria-label="展示端" />
            </Form.Item>
          </div>
        </div>

        <div class="rounded-md bg-muted/30 p-3">
          <div class="mb-2 text-sm font-semibold">Meta 配置（JSON）</div>
          <div class="mb-2 text-xs text-stone-400">
            其他高级字段：order / hideInMenu / keepAlive / link
          </div>
          <Form.Item class="!mb-0">
            <Input.TextArea
              v-model:value="metaText"
              :auto-size="{ minRows: 7, maxRows: 14 }"
              class="font-mono"
              placeholder="{'order': 1, 'hideInMenu': false}"
            />
          </Form.Item>
        </div>
      </Form>
    </Modal>
  </div>
</template>

<style scoped>
.menu-page {
  max-width: 1600px;
  margin-inline: auto;
}

.menu-layout {
  display: grid;
  grid-template-columns: 208px minmax(0, 1fr);
  gap: 24px;
  padding: 12px;
}

.menu-toolbar {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  height: 36px;
  margin-bottom: 8px;
  gap: 4px;
}

.menu-sidebar {
  position: sticky;
  top: 12px;
  display: flex;
  flex-direction: column;
  align-self: start;
  max-height: calc(100dvh - 180px);
}

.menu-tree-scroll {
  min-height: 0;
  overflow: auto;
}

.menu-tree {
  background: transparent;
  user-select: none;
  -webkit-touch-callout: none;
}

.menu-tree :deep(.ant-tree-node-content-wrapper) {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  border-radius: 6px;
}

.menu-tree :deep(.ant-tree-title) {
  display: block;
}

.menu-tree .menu-drag-grabbed {
  cursor: grabbing;
  opacity: 0.55;
}

.menu-tree .menu-drag-before,
.menu-table :deep(.menu-drag-before > td) {
  box-shadow: inset 0 2px hsl(var(--primary));
}

.menu-tree .menu-drag-after,
.menu-table :deep(.menu-drag-after > td) {
  box-shadow: inset 0 -2px hsl(var(--primary));
}

.menu-tree :deep(.ant-tree-treenode) {
  padding-bottom: 4px;
}

.menu-table :deep(.ant-table) {
  border-radius: 8px;
}

.menu-table :deep(.ant-table-thead > tr > th) {
  color: hsl(var(--muted-foreground));
  font-weight: 500;
  background: hsl(var(--muted) / 55%);
}

.menu-table :deep(.menu-selected-row > td) {
  background: hsl(var(--primary) / 4%);
}

.menu-table [data-menu-drag-handle] {
  cursor: grab;
  user-select: none;
  -webkit-touch-callout: none;
}

.menu-table :deep(.menu-drag-grabbed > td) {
  background: hsl(var(--primary) / 10%);
}

.menu-table :deep(.menu-drag-grabbed [data-menu-drag-handle]) {
  cursor: grabbing;
}

.menu-table :deep(.ant-table-placeholder .ant-empty) {
  margin-block: 64px;
}

@media (min-width: 768px) and (max-width: 1199px) {
  .menu-layout {
    grid-template-columns: 176px minmax(0, 1fr);
    gap: 16px;
  }
}

@media (max-width: 767px) {
  .menu-layout {
    grid-template-columns: minmax(0, 1fr);
    gap: 12px;
  }

  .menu-sidebar {
    position: static;
    max-height: 240px;
  }
}

.menu-table :deep(table) {
  border-collapse: collapse;
}

.menu-table :deep(.ant-table-cell),
.menu-table :deep(.ant-table-container),
.menu-table :deep(.ant-table-tbody),
.menu-table :deep(.ant-table-thead),
.menu-table :deep(.ant-table-tbody > tr),
.menu-table :deep(.ant-table-thead > tr) {
  border: 0 !important;
}

.menu-table :deep(.ant-table-thead > tr > th::before) {
  display: none !important;
}
</style>
