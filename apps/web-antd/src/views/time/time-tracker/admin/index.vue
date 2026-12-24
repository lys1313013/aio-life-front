<script setup lang="ts">
import type { TimeTrackerCategoryEntity } from '#/api/core/time-tracker-category';

import { computed, onMounted, ref, watch } from 'vue';

import { IconPicker, Page } from '@vben/common-ui';
import { useSortable } from '@vben/hooks';
import { iconCollectionOptions } from '@vben/icons';

import {
  DeleteOutlined,
  DownOutlined,
  EditOutlined,
  HolderOutlined,
  InfoCircleOutlined,
  PlusOutlined,
  RightOutlined,
} from '@ant-design/icons-vue';
import {
  Button,
  Card,
  Form,
  Input,
  InputNumber,
  Popconfirm,
  Select,
  Switch,
  Table,
  Tooltip,
} from 'ant-design-vue';

import {
  adminDeleteCategory,
  adminListCategories,
  adminMoveCategory,
  adminSaveCategory,
  adminUpdateCategory,
} from '#/api/core/time-tracker-category';
import { AppModal as Modal } from '#/components/app-modal';
import GlobalFloatBtn from '#/components/global-float-btn/index.vue';

import { categoryChanges } from '../category-changes';
import { isRootCategory, orderCategoryTree } from '../category-tree';
import {
  CATEGORY_COLOR_PRESETS,
  getCategoryIcon,
  PRESET_ICONS,
} from '../config';

defineProps<{ embedded?: boolean }>();
const loading = ref(false);
const hasLoaded = ref(false);
const submitting = ref(false);
type CategoryOption = 'isEnabled' | 'isTrackTime';
const pendingOptions = ref(
  new Map<string, { field: CategoryOption; value: number }>(),
);
const deletingCategories = ref(new Set<string>());
const sortingCategory = ref<TimeTrackerCategoryEntity>();
const publicCategories = ref<TimeTrackerCategoryEntity[]>([]);
const tableContainer = ref<HTMLElement>();
let listRequest = 0;
let listRevision = 0;

const collapsedParents = ref<string[]>([]);
const hasChildren = (id: string) =>
  publicCategories.value.some((c) => c.parentId === id);
const toggleChildren = (id: string) => {
  collapsedParents.value = collapsedParents.value.includes(id)
    ? collapsedParents.value.filter((item) => item !== id)
    : [...collapsedParents.value, id];
};

const visibleCategories = computed(() =>
  orderCategoryTree(publicCategories.value).filter(
    (c) => !c.parentId || !collapsedParents.value.includes(c.parentId),
  ),
);
const columns = [
  { key: 'drag', width: 48, align: 'center' },
  { title: '排序', dataIndex: 'sortOrder', key: 'sortOrder', width: 64 },
  { title: '图标', dataIndex: 'icon', key: 'icon', width: 64, align: 'center' },
  {
    title: '名称',
    dataIndex: 'name',
    key: 'name',
    width: 140,
    align: 'left',
  },
  {
    title: '卡片统计',
    dataIndex: 'isTrackTime',
    key: 'isTrackTime',
    width: 110,
    align: 'center',
  },
  {
    title: '是否启用',
    dataIndex: 'isEnabled',
    key: 'isEnabled',
    width: 92,
    align: 'center',
  },
  { title: '操作', key: 'action', width: 140, align: 'center' },
];

const fetchCategories = async () => {
  const request = ++listRequest;
  const revision = listRevision;
  loading.value = true;
  try {
    const list = await adminListCategories();
    if (request !== listRequest) return;
    if (revision !== listRevision) {
      await fetchCategories();
      return;
    }
    publicCategories.value = orderCategoryTree(list);
    hasLoaded.value = true;
  } catch (error) {
    console.error('Failed to fetch categories:', error);
    // 全局拦截器已提示
  } finally {
    if (request === listRequest) loading.value = false;
  }
};

onMounted(() => {
  fetchCategories();
});

async function moveCategory(
  source: TimeTrackerCategoryEntity,
  target: TimeTrackerCategoryEntity,
  after: boolean,
) {
  if (sortingCategory.value || loading.value || !source.id || !target.id)
    return;
  if (source.id === target.id || source.parentId !== target.parentId) return;

  sortingCategory.value = source;
  try {
    const order = await adminMoveCategory({
      id: source.id,
      targetId: target.id,
      after,
    });
    const ranks = new Map(order.map(({ id, sortOrder }) => [id, sortOrder]));
    listRevision += 1;
    for (const category of publicCategories.value) {
      const rank = category.id && ranks.get(category.id);
      if (typeof rank === 'number') category.sortOrder = rank;
    }
  } catch {
    // 顺序仍沿用当前列表，错误由请求拦截器提示。
  } finally {
    sortingCategory.value = undefined;
  }
}

function moveWithKeyboard(id: string, direction: -1 | 1) {
  const source = visibleCategories.value.find((row) => row.id === id);
  if (!source) return;
  const siblings = visibleCategories.value.filter(
    (row) => row.parentId === source.parentId,
  );
  const target = siblings[siblings.indexOf(source) + direction];
  if (target) void moveCategory(source, target, direction > 0);
}

watch(
  tableContainer,
  async (container, _, onCleanup) => {
    const body = container?.querySelector<HTMLElement>('.ant-table-tbody');
    if (!body) return;

    let cancelled = false;
    let destroy: (() => void) | undefined;
    let draggedRows: TimeTrackerCategoryEntity[] = [];
    let originalNextSibling: ChildNode | null = null;
    onCleanup(() => {
      cancelled = true;
      destroy?.();
    });

    const sortable = await useSortable(body, {
      draggable: 'tr[data-row-key]',
      handle: '.category-drag-handle',
      animation: 150,
      delay: 200,
      touchStartThreshold: 5,
      ghostClass: 'opacity-40',
      onChoose({ item }) {
        draggedRows = visibleCategories.value;
        originalNextSibling = item.nextSibling;
      },
      onMove({ dragged, related }) {
        if (loading.value || sortingCategory.value) return false;
        const source = draggedRows.find(
          (row) => row.id === dragged.dataset.rowKey,
        );
        const target = draggedRows.find(
          (row) => row.id === related.dataset.rowKey,
        );
        return !!source && !!target && source.parentId === target.parentId;
      },
      onEnd({ item, oldDraggableIndex, newDraggableIndex }) {
        if (oldDraggableIndex === newDraggableIndex) return;
        // 恢复 Sortable 移动过的 DOM，随后由 Vue 按保存结果更新整棵树。
        if (originalNextSibling?.parentNode === body) {
          originalNextSibling.before(item);
        } else if (!originalNextSibling) {
          body.append(item);
        }
        if (
          oldDraggableIndex === undefined ||
          newDraggableIndex === undefined ||
          draggedRows !== visibleCategories.value
        )
          return;
        const source = draggedRows[oldDraggableIndex];
        const target = draggedRows[newDraggableIndex];
        if (source && target)
          void moveCategory(
            source,
            target,
            newDraggableIndex > oldDraggableIndex,
          );
      },
    }).initializeSortable();
    if (cancelled) sortable?.destroy();
    else destroy = () => sortable?.destroy();
  },
  { flush: 'post' },
);

const editModalVisible = ref(false);
const showIconPickerModal = ref(false);
const formRef = ref();
const isEdit = ref(false);
const originalCategory = ref<TimeTrackerCategoryEntity>();
const selectedIconSet = ref('lucide');

const handleIconSelect = (icon: string) => {
  formState.value.icon = icon;
  showIconPickerModal.value = false;
};

const formState = ref<TimeTrackerCategoryEntity>({
  parentId: '',
  name: '',
  color: CATEGORY_COLOR_PRESETS[0] || '#1890ff',
  icon: '',
  description: '',
  isTrackTime: 0,
  isEnabled: 1,
  sortOrder: 0,
});

const parentOptions = computed(() => {
  const id = formState.value.id;
  const hasChildren = publicCategories.value.some((c) => c.parentId === id);
  return [
    { label: '无', value: '' },
    ...(hasChildren
      ? []
      : publicCategories.value
          .filter((c) => isRootCategory(c) && c.id !== id)
          .map((c) => ({ label: c.name, value: c.id! }))),
  ];
});
const parentValue = computed({
  get: () => formState.value.parentId ?? '',
  set: (value: string) => {
    formState.value.parentId = value;
    formState.value.sortOrder = undefined;
  },
});

const rules = {
  name: [{ required: true, message: '请输入分类名称' }],
  color: [{ required: true, message: '请选择颜色' }],
};

const modalTitle = computed(() =>
  isEdit.value ? '编辑公共分类' : '新增公共分类',
);

const handleAddCategory = (parentId = '') => {
  isEdit.value = false;
  selectedIconSet.value = 'lucide';
  formState.value = {
    parentId,
    name: '',
    color: CATEGORY_COLOR_PRESETS[0] || '#1890ff',
    icon: '',
    description: '',
    isTrackTime: 0,
    isEnabled: 1,
  };
  editModalVisible.value = true;
};

const handleEditCategory = (record: any) => {
  if (isCategoryWriting(record.id)) return;
  isEdit.value = true;
  if (record.icon?.includes(':')) {
    const parts = record.icon.split(':');
    selectedIconSet.value = parts[0] || 'lucide';
  } else {
    selectedIconSet.value = 'lucide';
  }
  formState.value = { ...record, parentId: record.parentId ?? '' };
  originalCategory.value = { ...formState.value };
  editModalVisible.value = true;
};

function isCategoryWriting(id: string) {
  return pendingOptions.value.has(id) || deletingCategories.value.has(id);
}

const handleDeleteCategory = async (record: TimeTrackerCategoryEntity) => {
  const id = record.id;
  if (!id || isCategoryWriting(id)) return;
  deletingCategories.value.add(id);
  try {
    await adminDeleteCategory(id);
    listRevision++;
    publicCategories.value = publicCategories.value.filter(
      (row) => row.id !== id,
    );
  } catch {
    // 全局拦截器已提示
  } finally {
    deletingCategories.value.delete(id);
  }
};

function isOptionChecked(
  record: TimeTrackerCategoryEntity,
  field: CategoryOption,
) {
  const pending = record.id ? pendingOptions.value.get(record.id) : undefined;
  return (pending?.field === field ? pending.value : record[field]) === 1;
}

async function updateOption(
  record: TimeTrackerCategoryEntity,
  field: CategoryOption,
  checked: boolean,
) {
  const id = record.id;
  if (!id || isCategoryWriting(id)) return;
  const value = checked ? 1 : 0;
  pendingOptions.value.set(id, { field, value });
  try {
    await adminUpdateCategory({ id, [field]: value });
    listRevision++;
    const current = publicCategories.value.find((row) => row.id === id);
    if (current) current[field] = value;
  } catch {
    // 清除乐观状态，恢复对应分类。
  } finally {
    pendingOptions.value.delete(id);
  }
}

const handleSubmitCategory = async () => {
  try {
    await formRef.value.validate();
    submitting.value = true;

    if (isEdit.value) {
      if (!formState.value.id || !originalCategory.value) return;
      await adminUpdateCategory({
        ...categoryChanges(formState.value, originalCategory.value),
        id: formState.value.id,
      });
    } else {
      await adminSaveCategory(formState.value);
    }

    editModalVisible.value = false;
    fetchCategories();
  } catch (error) {
    console.error('Failed to save category:', error);
  } finally {
    submitting.value = false;
  }
};
</script>

<template>
  <Page header-sticky :content-class="embedded ? 'p-0' : undefined">
    <template v-if="!embedded" #title>
      <span class="text-lg font-bold">时迹分类</span>
    </template>

    <div ref="tableContainer" class="pb-16">
      <Card title="公共分类列表" :bordered="false">
        <Table
          :data-source="visibleCategories"
          :columns="columns as any"
          :loading="loading && !hasLoaded"
          :pagination="false"
          :scroll="{ x: 658 }"
          row-key="id"
        >
          <template #headerCell="{ column }">
            <template v-if="column.key === 'isTrackTime'">
              <span class="whitespace-nowrap">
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
              <Button
                type="text"
                size="small"
                class="category-drag-handle cursor-grab touch-none select-none text-muted-foreground active:cursor-grabbing"
                :aria-label="`调整${record.name}的排序`"
                aria-keyshortcuts="ArrowUp ArrowDown"
                :disabled="
                  loading ||
                  (!!sortingCategory && sortingCategory.id !== record.id)
                "
                :loading="sortingCategory?.id === record.id"
                @keydown.up.prevent="moveWithKeyboard(record.id, -1)"
                @keydown.down.prevent="moveWithKeyboard(record.id, 1)"
              >
                <template #icon><HolderOutlined /></template>
              </Button>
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
                :checked="
                  isOptionChecked(
                    record as TimeTrackerCategoryEntity,
                    'isTrackTime',
                  )
                "
                :disabled="isCategoryWriting(record.id)"
                :aria-label="`${record.name}卡片统计`"
                size="small"
                @change="
                  (checked) =>
                    updateOption(
                      record as TimeTrackerCategoryEntity,
                      'isTrackTime',
                      Boolean(checked),
                    )
                "
              />
            </template>
            <template v-else-if="column.key === 'isEnabled'">
              <Switch
                :checked="
                  isOptionChecked(
                    record as TimeTrackerCategoryEntity,
                    'isEnabled',
                  )
                "
                :disabled="isCategoryWriting(record.id)"
                :aria-label="`启用${record.name}`"
                size="small"
                @change="
                  (checked) =>
                    updateOption(
                      record as TimeTrackerCategoryEntity,
                      'isEnabled',
                      Boolean(checked),
                    )
                "
              />
            </template>
            <template v-else-if="column.key === 'action'">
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
                    :aria-disabled="pendingOptions.has(record.id)"
                    :disabled="
                      deletingCategories.has(record.id) ||
                      (!!sortingCategory &&
                        sortingCategory.parentId === record.parentId)
                    "
                    @click="handleEditCategory(record)"
                  >
                    <template #icon><EditOutlined /></template>
                  </Button>
                </Tooltip>
                <Popconfirm
                  title="确定要删除此分类吗？删除后所有用户的覆盖设置将失效，原始分类将消失。"
                  :disabled="isCategoryWriting(record.id)"
                  @confirm="
                    handleDeleteCategory(record as TimeTrackerCategoryEntity)
                  "
                >
                  <Tooltip title="删除">
                    <Button
                      type="link"
                      size="small"
                      danger
                      :aria-label="`删除${record.name}`"
                      :aria-disabled="pendingOptions.has(record.id)"
                      :loading="deletingCategories.has(record.id)"
                    >
                      <template #icon><DeleteOutlined /></template>
                    </Button>
                  </Tooltip>
                </Popconfirm>
              </div>
            </template>
          </template>
        </Table>
      </Card>
    </div>

    <GlobalFloatBtn
      aria-label="新增公共分类"
      :disabled="loading && publicCategories.length === 0"
      @click="handleAddCategory()"
    />

    <!-- 分类编辑模态框 -->
    <Modal
      v-model:open="editModalVisible"
      width="min(520px, calc(100vw - 32px))"
      :body-style="{ maxHeight: 'min(70dvh, 640px)', overflowY: 'auto' }"
      :title="modalTitle"
      :confirm-loading="submitting"
      centered
      @ok="handleSubmitCategory"
    >
      <Form
        ref="formRef"
        :model="formState"
        :rules="rules"
        layout="vertical"
        class="mt-4"
      >
        <Form.Item label="父分类" name="parentId">
          <Select
            v-model:value="parentValue"
            :options="parentOptions"
            show-search
            option-filter-prop="label"
          />
        </Form.Item>
        <Form.Item label="名称" name="name">
          <Input v-model:value="formState.name" />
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

        <Form.Item label="描述" name="description">
          <Input.TextArea
            v-model:value="formState.description"
            placeholder="请输入描述"
            :rows="3"
          />
        </Form.Item>

        <Form.Item label="卡片统计" name="isTrackTime">
          <Switch
            v-model:checked="formState.isTrackTime"
            :checked-value="1"
            :un-checked-value="0"
          />
        </Form.Item>

        <Form.Item label="是否启用" name="isEnabled">
          <Switch
            v-model:checked="formState.isEnabled"
            :checked-value="1"
            :un-checked-value="0"
          />
        </Form.Item>

        <Form.Item label="排序" name="sortOrder">
          <InputNumber
            v-model:value="formState.sortOrder"
            :min="0"
            placeholder="默认排在同组末尾"
            class="w-full"
          />
        </Form.Item>
      </Form>
    </Modal>

    <!-- 图标选择器模态框 -->
    <Modal
      v-model:open="showIconPickerModal"
      title="选择图标"
      :footer="null"
      width="800px"
      centered
    >
      <div class="flex flex-col gap-4">
        <Select
          v-model:value="selectedIconSet"
          style="width: 200px"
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
