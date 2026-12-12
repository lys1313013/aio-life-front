<script setup lang="ts">
import type { MergedCategory } from '../types';

import type { TimeTrackerCategoryEntity } from '#/api/core/time-tracker-category';

import { computed, nextTick, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';

import { IconPicker, Page } from '@vben/common-ui';
import { useSortable } from '@vben/hooks';
import { iconCollectionOptions } from '@vben/icons';

import {
  ArrowLeftOutlined,
  DeleteOutlined,
  DownOutlined,
  EditOutlined,
  EyeInvisibleOutlined,
  HolderOutlined,
  InfoCircleOutlined,
  PlusOutlined,
  RightOutlined,
  UndoOutlined,
} from '@ant-design/icons-vue';
import {
  Button,
  Card,
  Collapse,
  Form,
  Input,
  message,
  Popconfirm,
  Select,
  Switch,
  Table,
  Tooltip,
} from 'ant-design-vue';

import {
  deleteCategory,
  listCategories,
  listHiddenCategories,
  reSortCategories,
  saveCategory,
  updateCategory,
} from '#/api/core/time-tracker-category';
import { AppModal as Modal } from '#/components/app-modal';
import GlobalFloatBtn from '#/components/global-float-btn/index.vue';

import { isRootCategory, orderCategoryTree } from '../category-tree';
import {
  CATEGORY_COLOR_PRESETS,
  extractIconSet,
  getCategoryIcon,
  PRESET_ICONS,
} from '../config';

withDefaults(defineProps<{ embedded?: boolean }>(), { embedded: false });

const router = useRouter();

// 状态
const loading = ref(false);
const hasLoaded = ref(false);
const tableVersion = ref(0);
const pendingTracking = ref(new Map<string, boolean>());
const editingRows = ref(
  new Map<string, 'delete' | 'hide' | 'restore' | 'sort'>(),
);
let listRequest = 0;
let listRevision = 0;
const categories = ref<TimeTrackerCategoryEntity[]>([]);
const mergedCategories = ref<MergedCategory[]>([]);

// 分类数据计算
const visibleCategories = computed(() =>
  orderCategoryTree(mergedCategories.value.filter((c) => !c.isHidden)).filter(
    (c) => !c.parentId || !collapsedParents.value.includes(c.parentId),
  ),
);
const hiddenCategories = computed(() =>
  mergedCategories.value.filter((c) => c.isHidden),
);

// 表格列配置
const collapsedParents = ref<string[]>([]);
const hasChildren = (id: string) =>
  mergedCategories.value.some((c) => c.parentId === id);
const toggleChildren = (id: string) => {
  collapsedParents.value = collapsedParents.value.includes(id)
    ? collapsedParents.value.filter((item) => item !== id)
    : [...collapsedParents.value, id];
};

const columns = [
  { title: '', dataIndex: 'drag', key: 'drag', width: 50, align: 'center' },
  { title: '图标', dataIndex: 'icon', key: 'icon', width: 80, align: 'center' },
  {
    title: '名称',
    dataIndex: 'name',
    key: 'name',
    width: 160,
    align: 'left',
  },
  {
    title: '卡片统计',
    dataIndex: 'isTrackTime',
    key: 'isTrackTime',
    width: 100,
    align: 'center',
  },
  { title: '操作', key: 'actions', width: 150, align: 'center' },
];

// 表单相关
const formRef = ref();
const showEditModal = ref(false);
const showIconPickerModal = ref(false);
const submitLoading = ref(false);
const editingCategory = ref<null | TimeTrackerCategoryEntity>(null);
const isOverrideMode = ref(false);
const selectedIconSet = ref('lucide');

const handleIconSelect = (icon: string) => {
  formState.value.icon = icon;
  showIconPickerModal.value = false;
};

const formState = ref<TimeTrackerCategoryEntity>({
  parentId: '',
  inheritParent: false,
  name: '',
  color: CATEGORY_COLOR_PRESETS[0] || '#1890ff',
  icon: '',
  description: '',
  isTrackTime: 0,
  isEnabled: 1,
  sortOrder: 0,
});

const parentOptions = computed(() => {
  const id = editingCategory.value?.id;
  const hasChildren = mergedCategories.value.some((c) => c.parentId === id);
  return [
    { label: '无（一级分类）', value: '' },
    ...(hasChildren
      ? []
      : categories.value
          .filter((c) => isRootCategory(c) && c.id !== id)
          .map((c) => ({ label: c.name, value: c.id! }))),
    ...(isOverrideMode.value
      ? [{ label: '跟随公共分类', value: 'inherit' }]
      : []),
  ];
});
const parentValue = computed({
  get: () =>
    formState.value.inheritParent
      ? 'inherit'
      : (formState.value.parentId ?? ''),
  set: (value: string) => {
    formState.value.inheritParent = value === 'inherit';
    formState.value.parentId = value === 'inherit' ? null : value;
  },
});

const rules = {
  name: [{ required: true, message: '请输入分类名称' }],
  color: [{ required: true, message: '请选择颜色' }],
};

const modalTitle = computed(() => {
  if (isOverrideMode.value) return '修改默认分类';
  return editingCategory.value ? '编辑自定义分类' : '添加分类';
});

// 方法
const fetchCategories = async () => {
  const request = ++listRequest;
  const revision = listRevision;
  loading.value = true;
  try {
    const [visibleList, hiddenList] = await Promise.all([
      listCategories(),
      listHiddenCategories(),
    ]);
    if (request !== listRequest) return;
    if (revision !== listRevision) {
      await fetchCategories();
      return;
    }
    categories.value = visibleList;

    const merged: MergedCategory[] = [];

    visibleList.forEach((item) => {
      const isPublic = item.preset === true;
      const isOverride = !!item.templateId;
      merged.push({
        id: item.id as string,
        parentId: item.parentId,
        realId: item.id as string,
        name: item.name,
        color: item.color,
        icon: item.icon,
        description: item.description,
        isTrackTime: item.isTrackTime === 1,
        categoryType: isPublic ? 'public' : isOverride ? 'public' : 'private',
        isOverridden: isOverride,
        isHidden: false,
        originalId: item.templateId?.toString() || item.id,
        inheritParent: item.inheritParent,
        sortOrder: item.sortOrder,
      } as MergedCategory);
    });

    hiddenList.forEach((item) => {
      merged.push({
        id: item.id as string,
        parentId: item.parentId,
        realId: (item.templateId as string) || item.id,
        name: item.name,
        color: item.color,
        icon: item.icon,
        description: item.description,
        isTrackTime: item.isTrackTime === 1,
        categoryType:
          item.templateId || item.preset === true ? 'public' : 'private',
        isOverridden: false,
        isHidden: true,
        originalId: item.templateId?.toString() || item.id,
        inheritParent: item.inheritParent,
        sortOrder: item.sortOrder,
      } as MergedCategory);
    });

    mergedCategories.value = merged;
    hasLoaded.value = true;
  } catch (error) {
    console.error('Failed to fetch categories:', error);
    // 全局拦截器已提示
  } finally {
    if (request === listRequest) loading.value = false;
  }
};

const handleAddCategory = (parentId = '') => {
  editingCategory.value = null;
  isOverrideMode.value = false;
  selectedIconSet.value = 'ant-design';
  formState.value = {
    parentId,
    inheritParent: false,
    name: '',
    color: CATEGORY_COLOR_PRESETS[0] || '#1890ff',
    icon: '',
    description: '',
    isTrackTime: 0,
    isEnabled: 1,
  };
  showEditModal.value = true;
};

const handleEditClick = (record: any) => {
  if (isCategoryWriting(record.id)) return;
  if (record.categoryType === 'public') {
    handleOverride(record);
  } else {
    handleEdit(record);
  }
};

const handleEdit = (record: any) => {
  editingCategory.value = {
    id: record.realId,
    parentId: record.parentId ?? '',
    inheritParent: false,
    name: record.name,
    color: record.color,
    icon: record.icon,
    description: record.description,
    isTrackTime: record.isTrackTime ? 1 : 0,
    isEnabled: record.isHidden ? 0 : 1,
    sortOrder: record.sortOrder,
  };
  isOverrideMode.value = false;
  selectedIconSet.value = extractIconSet(record.icon);
  formState.value = { ...editingCategory.value };
  showEditModal.value = true;
};

const handleOverride = (record: any) => {
  editingCategory.value = {
    id: record.realId,
    parentId: record.parentId ?? '',
    inheritParent: !!record.inheritParent,
    templateId: record.originalId,
    name: record.name,
    color: record.color,
    icon: record.icon,
    description: record.description,
    isTrackTime: record.isTrackTime ? 1 : 0,
    isEnabled: record.isHidden ? 0 : 1,
    sortOrder: record.sortOrder,
  };
  isOverrideMode.value = true;
  selectedIconSet.value = extractIconSet(record.icon);
  formState.value = { ...editingCategory.value };
  showEditModal.value = true;
};

function isCategoryWriting(id: string) {
  return pendingTracking.value.has(id) || editingRows.value.has(id);
}

async function updateCategoryVisibility(
  record: MergedCategory,
  hidden: boolean,
) {
  const id = record.realId;
  if (!id || isCategoryWriting(record.id)) return;
  editingRows.value.set(record.id, hidden ? 'hide' : 'restore');
  try {
    await updateCategory({
      id,
      templateId: record.originalId,
      isEnabled: hidden ? 0 : 1,
    });
    listRevision++;
    // 父分类的状态会影响子分类，按服务端当前的分类树重新展示。
    await fetchCategories();
  } catch {
    // 全局拦截器已提示。
  } finally {
    editingRows.value.delete(record.id);
  }
}

async function handleToggleTrackTime(record: MergedCategory, checked: boolean) {
  const id = record.realId;
  if (!id || isCategoryWriting(record.id)) return;
  pendingTracking.value.set(record.id, checked);
  try {
    await updateCategory({
      id,
      templateId: record.originalId,
      isTrackTime: checked ? 1 : 0,
    });
    listRevision++;
    const category = mergedCategories.value.find((row) => row.id === record.id);
    if (category) {
      category.isTrackTime = checked;
      if (category.categoryType === 'public') category.isOverridden = true;
    }
    const visible = categories.value.find((row) => row.id === record.id);
    if (visible) visible.isTrackTime = checked ? 1 : 0;
  } catch {
    // 清除乐观状态，恢复对应分类。
  } finally {
    pendingTracking.value.delete(record.id);
  }
}

async function handleDelete(record: MergedCategory) {
  const id = record.realId;
  if (!id || isCategoryWriting(record.id)) return;
  editingRows.value.set(record.id, 'delete');
  try {
    await deleteCategory(id);
    listRevision++;
    categories.value = categories.value.filter((row) => row.id !== record.id);
    mergedCategories.value = mergedCategories.value.filter(
      (row) => row.id !== record.id,
    );
  } catch {
    // 全局拦截器已提示。
  } finally {
    editingRows.value.delete(record.id);
  }
}

const handleSaveCategory = async () => {
  try {
    await formRef.value.validate();
    submitLoading.value = true;

    if (isOverrideMode.value) {
      // 覆盖默认分类
      const data = {
        ...formState.value,
        id: editingCategory.value?.templateId || editingCategory.value?.id,
      };
      if (
        data.parentId === editingCategory.value?.parentId &&
        data.inheritParent === editingCategory.value?.inheritParent
      ) {
        delete data.parentId;
        delete data.inheritParent;
      }
      if (!data.id) return;
      await updateCategory({ ...data, id: data.id });
      message.success('设置已保存');
    } else if (editingCategory.value?.id) {
      // 更新私有分类
      await updateCategory({
        ...formState.value,
        id: editingCategory.value.id,
      });
    } else {
      // 新增私有分类
      await saveCategory(formState.value);
    }

    showEditModal.value = false;
    fetchCategories();
  } catch (error) {
    console.error('Failed to save category:', error);
  } finally {
    submitLoading.value = false;
  }
};

// 拖拽排序初始化
const initSortable = () => {
  const tables = document.querySelectorAll('.ant-table-tbody');

  if (tables.length > 0) {
    const { initializeSortable } = useSortable(tables[0] as HTMLElement, {
      handle: '.drag-handle',
      animation: 150,
      onEnd: async ({ oldIndex, newIndex }: any) => {
        if (
          oldIndex === newIndex ||
          oldIndex === undefined ||
          newIndex === undefined
        )
          return;

        const displayed = visibleCategories.value;
        const source = displayed[oldIndex];
        const target = displayed[newIndex];
        // Sortable 已修改 DOM，交给 Vue 重建，避免跨级拖拽留下错误顺序。
        tableVersion.value += 1;
        if (
          !source ||
          !target ||
          (source.parentId ?? '') !== (target.parentId ?? '')
        ) {
          message.info('只能在同一上级分类下排序');
          await nextTick();
          initSortable();
          return;
        }
        const list = displayed.filter(
          (c) => (c.parentId ?? '') === (source.parentId ?? ''),
        );
        list.splice(list.indexOf(source), 1);
        list.splice(
          list.indexOf(target) + (newIndex > oldIndex ? 1 : 0),
          0,
          source,
        );

        const sortData = list.map((item, index) => ({
          id: item.realId,
          templateId: item.originalId,
          sortOrder: index * 10,
        }));

        if (list.some((item) => editingRows.value.has(item.id))) {
          await nextTick();
          initSortable();
          return;
        }
        for (const item of list) editingRows.value.set(item.id, 'sort');
        try {
          await reSortCategories(sortData);
          listRevision++;
          for (const item of sortData) {
            const category = mergedCategories.value.find(
              (c) => c.id === item.id,
            );
            if (category) category.sortOrder = item.sortOrder;
          }
        } catch {
          await fetchCategories();
        } finally {
          for (const item of list) editingRows.value.delete(item.id);
          await nextTick();
          initSortable();
        }
      },
    });
    initializeSortable();
  }
};

onMounted(() => {
  fetchCategories().then(() => {
    nextTick(() => {
      setTimeout(initSortable, 100);
    });
  });
});
</script>

<template>
  <Page header-sticky :content-class="embedded ? 'p-0' : undefined">
    <template v-if="!embedded" #title>
      <div class="flex items-center gap-2">
        <Button type="link" @click="router.back()">
          <template #icon><ArrowLeftOutlined /></template>
        </Button>
        <span class="text-lg font-bold">时迹分类</span>
      </div>
    </template>

    <div class="space-y-4">
      <!-- 分类列表区域 -->
      <Card
        :title="embedded ? undefined : '时迹分类'"
        :bordered="false"
        class="category-section"
        :head-style="{ padding: '0 12px' }"
        :body-style="{ padding: '12px' }"
      >
        <Table
          :key="tableVersion"
          :data-source="visibleCategories"
          :columns="columns as any"
          :loading="loading && !hasLoaded"
          :pagination="false"
          row-key="id"
          :scroll="{ x: 560 }"
          size="middle"
        >
          <template #headerCell="{ column }">
            <template v-if="column.key === 'isTrackTime'">
              <span>
                卡片统计
                <Tooltip title="开启后，将在卡片上展示统计数据">
                  <InfoCircleOutlined class="ml-1 cursor-help text-gray-400" />
                </Tooltip>
              </span>
            </template>
            <template v-else>
              {{ column.title }}
            </template>
          </template>
          <template #bodyCell="{ column, record }">
            <template v-if="column.key === 'drag'">
              <HolderOutlined class="drag-handle cursor-move text-gray-400" />
            </template>
            <template v-else-if="column.key === 'icon'">
              <div class="flex items-center justify-center">
                <component
                  v-if="record.icon"
                  :is="getCategoryIcon(record.icon)"
                  class="size-5"
                  :style="{ color: record.color }"
                />
                <span v-else class="text-xs text-gray-400">无</span>
              </div>
            </template>
            <template v-else-if="column.key === 'name'">
              <Button
                v-if="hasChildren(record.id)"
                type="text"
                size="small"
                :aria-label="
                  collapsedParents.includes(record.id)
                    ? '展开子分类'
                    : '收起子分类'
                "
                @click="toggleChildren(record.id)"
              >
                <template #icon>
                  <RightOutlined
                    v-if="collapsedParents.includes(record.id)"
                  /><DownOutlined v-else />
                </template>
              </Button>
              <div
                class="inline-flex items-center rounded px-2 py-0.5 text-xs font-medium"
                :class="{ 'ml-6': !isRootCategory(record) }"
                :style="{
                  backgroundColor: `${record.color}10`,
                  color: record.color,
                  borderWidth: '1px',
                  borderStyle: 'solid',
                  borderColor: `${record.color}20`,
                }"
              >
                {{ isRootCategory(record) ? '' : '↳ ' }}{{ record.name }}
              </div>
            </template>
            <template v-else-if="column.key === 'isTrackTime'">
              <Switch
                :checked="pendingTracking.get(record.id) ?? record.isTrackTime"
                :disabled="isCategoryWriting(record.id)"
                :aria-label="`${record.name}卡片统计`"
                size="small"
                @change="
                  (checked) =>
                    handleToggleTrackTime(
                      record as MergedCategory,
                      Boolean(checked),
                    )
                "
              />
            </template>
            <template v-else-if="column.key === 'actions'">
              <div class="flex justify-center gap-2">
                <Button
                  v-if="isRootCategory(record)"
                  type="link"
                  size="small"
                  aria-label="新增子分类"
                  @click="handleAddCategory(record.id)"
                >
                  <template #icon><PlusOutlined /></template>
                </Button>
                <Tooltip title="编辑">
                  <Button
                    type="link"
                    size="small"
                    :aria-label="`编辑${record.name}`"
                    :aria-disabled="isCategoryWriting(record.id)"
                    @click="handleEditClick(record)"
                  >
                    <template #icon><EditOutlined /></template>
                  </Button>
                </Tooltip>
                <Tooltip title="隐藏">
                  <Button
                    type="link"
                    size="small"
                    danger
                    :aria-label="`隐藏${record.name}`"
                    :aria-disabled="isCategoryWriting(record.id)"
                    :loading="editingRows.get(record.id) === 'hide'"
                    @click="
                      updateCategoryVisibility(record as MergedCategory, true)
                    "
                  >
                    <template #icon><EyeInvisibleOutlined /></template>
                  </Button>
                </Tooltip>
                <Popconfirm
                  v-if="record.categoryType !== 'public'"
                  title="确定删除分类？已有时迹记录或子分类时无法删除，可选择隐藏。"
                  :disabled="isCategoryWriting(record.id)"
                  @confirm="handleDelete(record as MergedCategory)"
                >
                  <Tooltip title="删除">
                    <Button
                      type="link"
                      size="small"
                      danger
                      :aria-label="`删除${record.name}`"
                      :aria-disabled="isCategoryWriting(record.id)"
                      :loading="editingRows.get(record.id) === 'delete'"
                    >
                      <template #icon><DeleteOutlined /></template>
                    </Button>
                  </Tooltip>
                </Popconfirm>
              </div>
            </template>
          </template>
        </Table>

        <!-- 已隐藏的分类 -->
        <Collapse
          v-if="hiddenCategories.length > 0"
          class="mt-4"
          :bordered="false"
        >
          <Collapse.Panel key="1" header="已隐藏的分类">
            <div class="flex flex-wrap gap-2">
              <Button
                v-for="cat in hiddenCategories"
                :key="cat.id"
                size="small"
                class="inline-flex items-center gap-1"
                :aria-label="`恢复${cat.originalName || cat.name}`"
                :loading="editingRows.get(cat.id) === 'restore'"
                :style="{
                  backgroundColor: cat.color ? `${cat.color}10` : undefined,
                  borderColor: cat.color ? `${cat.color}20` : undefined,
                  color: cat.color || undefined,
                }"
                @click="updateCategoryVisibility(cat, false)"
              >
                <component
                  v-if="cat.icon"
                  :is="getCategoryIcon(cat.icon)"
                  class="size-3.5"
                />
                <span>{{ cat.originalName || cat.name }}</span>
                <UndoOutlined class="ml-1 text-primary" />
              </Button>
            </div>
          </Collapse.Panel>
        </Collapse>
      </Card>
    </div>

    <GlobalFloatBtn aria-label="添加分类" @click="handleAddCategory()" />

    <!-- 分类编辑模态框 -->
    <Modal
      v-model:open="showEditModal"
      width="min(520px, calc(100vw - 32px))"
      :body-style="{ maxHeight: 'min(70dvh, 640px)', overflowY: 'auto' }"
      :aria-label="modalTitle"
      :closable="false"
      :confirm-loading="submitLoading"
      centered
      @ok="handleSaveCategory"
    >
      <Form ref="formRef" :model="formState" :rules="rules" layout="vertical">
        <Form.Item label="上级分类" name="parentId">
          <Select
            v-model:value="parentValue"
            :options="parentOptions"
            show-search
            option-filter-prop="label"
          />
        </Form.Item>
        <Form.Item label="分类名称" name="name">
          <Input v-model:value="formState.name" placeholder="请输入分类名称" />
        </Form.Item>

        <Form.Item label="颜色" name="color">
          <div class="flex items-center gap-2">
            <Input
              v-model:value="formState.color"
              placeholder="请输入颜色值（如 #1890ff）"
            />
            <div
              class="relative h-8 w-8 shrink-0 cursor-pointer overflow-hidden rounded border transition-transform hover:scale-110"
              :style="{ backgroundColor: formState.color }"
            >
              <input
                type="color"
                :value="formState.color"
                class="absolute -inset-1 h-[200%] w-[200%] cursor-pointer opacity-0"
                @input="(e: any) => (formState.color = e.target.value)"
              />
            </div>
          </div>
          <div class="mt-2 flex flex-wrap gap-2">
            <div
              v-for="color in CATEGORY_COLOR_PRESETS"
              :key="color"
              class="h-6 w-6 cursor-pointer rounded border border-gray-200 transition-transform hover:scale-110"
              :style="{ backgroundColor: color }"
              @click="formState.color = color"
            ></div>
          </div>
        </Form.Item>

        <Form.Item label="图标" name="icon">
          <div class="space-y-3">
            <div class="flex items-center gap-2 rounded bg-muted p-2">
              <component
                v-if="formState.icon"
                :is="getCategoryIcon(formState.icon)"
                class="size-6 shrink-0 text-foreground"
                aria-label="当前分类图标"
              />
              <Input
                v-model:value="formState.icon"
                placeholder="选择或输入图标，如 lucide:code"
                aria-label="分类图标"
                class="flex-1"
                size="small"
              />
              <Button
                v-if="formState.icon"
                type="link"
                size="small"
                danger
                @click="formState.icon = ''"
              >
                清除
              </Button>
            </div>
            <div class="rounded-lg bg-muted p-3 text-foreground">
              <div class="mb-2 text-xs text-muted-foreground">
                常用图标（点击选择）
              </div>
              <div class="grid grid-cols-4 gap-1 sm:grid-cols-6 md:grid-cols-8">
                <button
                  v-for="item in PRESET_ICONS"
                  :key="item.icon"
                  type="button"
                  :aria-label="`选择${item.label}图标`"
                  :aria-pressed="formState.icon === item.icon"
                  class="flex min-w-0 cursor-pointer flex-col items-center justify-center rounded p-2 text-foreground transition-colors hover:bg-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
                  :class="{
                    'bg-accent ring-2 ring-primary':
                      formState.icon === item.icon,
                  }"
                  @click="formState.icon = item.icon"
                >
                  <component
                    :is="getCategoryIcon(item.icon)"
                    class="mb-1 size-5"
                  />
                  <span
                    class="w-full truncate text-center text-xs text-current"
                    >{{ item.label }}</span
                  >
                </button>
              </div>
            </div>

            <Button
              type="link"
              size="small"
              @click="showIconPickerModal = true"
            >
              📋 选择更多图标...
            </Button>
          </div>
        </Form.Item>

        <Form.Item label="卡片统计" name="isTrackTime">
          <Switch
            v-model:checked="formState.isTrackTime"
            :checked-value="1"
            :un-checked-value="0"
          />
        </Form.Item>
      </Form>
    </Modal>

    <!-- 图标选择器模态框 -->
    <Modal
      v-model:open="showIconPickerModal"
      title="选择图标"
      :footer="null"
      :width="800"
      centered
      style="max-width: 100%"
    >
      <div class="flex flex-col gap-4">
        <Select
          v-model:value="selectedIconSet"
          class="w-full sm:w-[200px]"
          placeholder="选择图标集"
        >
          <Select.Option
            v-for="option in iconCollectionOptions"
            :key="option.value"
            :value="option.value"
          >
            {{ option.label }}
          </Select.Option>
        </Select>
        <IconPicker
          v-model="formState.icon"
          :prefix="selectedIconSet"
          @update:model-value="handleIconSelect"
        />
      </div>
    </Modal>
  </Page>
</template>

<style scoped>
.public-category-section :deep(.ant-card-head) {
  border-bottom: 2px solid #1890ff;
}

.private-category-section :deep(.ant-card-head) {
  border-bottom: 2px solid #52c41a;
}
</style>
