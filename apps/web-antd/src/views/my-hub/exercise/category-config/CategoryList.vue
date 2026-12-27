<script setup lang="ts">
import type { Sortable } from '@vben/hooks';

import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';

import { IconPicker } from '@vben/common-ui';
import { useSortable } from '@vben/hooks';
import { iconCollectionOptions } from '@vben/icons';

import {
  DeleteOutlined,
  EditOutlined,
  HolderOutlined,
  PlusOutlined,
} from '@ant-design/icons-vue';
import {
  Button,
  Card,
  Form,
  Input,
  message,
  Popconfirm,
  Radio,
  Select,
  Switch,
  Table,
  Tooltip,
} from 'ant-design-vue';

import { deleteData, insert, query, reorderExercise, update } from '#/api/core/userDictData';
import { getDictTypeEnum } from '#/api/core/userDictType';
import { fetchAllPages } from '#/api/pagination';
import { AppModal as Modal } from '#/components/app-modal';
import ExerciseMinuteSwitch from '#/components/exercise-minute-switch.vue';
import { CATEGORY_COLOR_PRESETS } from '#/constants/dict-category';
import { getDictIconPresets } from '#/constants/dict-icon-presets';
import { extractIconSet, getCategoryIcon } from '#/utils/dict-icon';
import { dictionaryPatch } from '#/utils/dictionary-patch';
import { exerciseMinutePatch, measuresMinutes } from '#/utils/exercise-minutes';

const props = defineProps<{ dictType: string; title: string }>();

// 状态
const loading = ref(false);
const categories = ref<any[]>([]);
const types = ref<{ maxLevel: number; value: string }[]>([]);
const failed = ref(false);
// 状态过滤: '' 全部 / 1 已启用 / 0 已禁用
const statusFilter = ref<0 | 1 | ''>('');
const visibleCategories = computed(() =>
  statusFilter.value === ''
    ? categories.value
    : categories.value.filter((item) => item.isEnabled === statusFilter.value),
);
const categoryWrites = ref(
  new Map<string, 'delete' | 'edit' | 'sort' | 'status'>(),
);
const statusEdits = new Map<string, { revision: number; value: number }>();
const categoryList = ref<HTMLElement>();
let fetchRevision = 0;
let statusRevision = 0;
let sortable: Sortable | undefined;
let mounted = true;

// 表格列配置
const columns = [
  { title: '', dataIndex: 'drag', key: 'drag', width: 50, align: 'center' },
  { title: '图标', dataIndex: 'icon', key: 'icon', width: 80, align: 'center' },
  {
    title: '名称',
    dataIndex: 'dictLabel',
    key: 'dictLabel',
    width: 140,
    align: 'center',
  },
  {
    title: '状态',
    dataIndex: 'isEnabled',
    key: 'isEnabled',
    width: 100,
    align: 'center',
  },
  { title: '操作', key: 'actions', width: 120, align: 'center' },
];

// 表单相关
const formRef = ref();
const measureInMinutes = ref(false);
const showEditModal = ref(false);
const showIconPickerModal = ref(false);
const submitLoading = ref(false);
const editingCategory = ref<any>(null);
const selectedIconSet = ref('lucide');

const handleIconSelect = (icon: string) => {
  formState.value.icon = icon;
  showIconPickerModal.value = false;
};

const formState = ref<any>({
  dictLabel: '',
  color: CATEGORY_COLOR_PRESETS[0] || '#1890ff',
  icon: '',
  sortOrder: 0,
  isEnabled: 1,
});

const presetIcons = computed(() =>
  getDictIconPresets(formState.value.dictType || props.dictType),
);

const rules = {
  dictLabel: [{ required: true, message: '请输入分类名称' }],
  color: [{ required: true, message: '请选择颜色' }],
};

const modalTitle = computed(() => {
  return editingCategory.value ? '编辑分类' : '添加分类';
});

// 方法
const fetchCategories = async (showLoading = true) => {
  const dictType = props.dictType;
  if (!mounted) return;
  const request = ++fetchRevision;
  const startedAfter = statusRevision;
  if (showLoading) loading.value = true;
  failed.value = false;
  const parentId = parent.value?.id;
  try {
    if (types.value.length === 0) {
      const options = await getDictTypeEnum();
      if (request !== fetchRevision) return;
      types.value = Array.isArray(options) ? options : [];
    }
    if (!types.value.some((item) => item.value === dictType)) {
      types.value = [];
      failed.value = true;
      return;
    }
    const result = await fetchAllPages<any>((params) =>
      query({ ...params, condition: { dictType, parentId } }),
    );
    if (request !== fetchRevision) return;
    categories.value = result
      .map((item) => {
        const local = statusEdits.get(item.id);
        if (
          local &&
          (local.revision > startedAfter ||
            categoryWrites.value.get(item.id) === 'status')
        ) {
          return { ...item, isEnabled: local.value };
        }
        return item;
      })
      .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
  } catch {
    if (request === fetchRevision) failed.value = true;
  } finally {
    if (request === fetchRevision) loading.value = false;
  }
};

const parent = ref<{ dictLabel: string; id: string }>();
const hierarchical = computed(
  () => types.value.find((t) => t.value === props.dictType)?.maxLevel === 2,
);
function openLevel(row?: { dictLabel: string; id: string }) {
  parent.value = row;
  categories.value = [];
  statusFilter.value = '';
  void fetchCategories();
}

watch(
  () => props.dictType,
  () => {
    showEditModal.value = showIconPickerModal.value = false;
    openLevel();
  },
);

const handleAddCategory = () => {
  editingCategory.value = null;
  measureInMinutes.value = false;
  selectedIconSet.value = 'ant-design';
  formState.value = {
    parentId: parent.value?.id,
    dictLabel: '',
    color: CATEGORY_COLOR_PRESETS[0] || '#1890ff',
    icon: '',
    isEnabled: 1,
    sortOrder: categories.value.length * 10,
  };
  showEditModal.value = true;
};

const handleEditClick = (record: any) => {
  if (categoryWrites.value.has(record.id)) return;
  editingCategory.value = { ...record };
  measureInMinutes.value = measuresMinutes(record.extraData);
  selectedIconSet.value = extractIconSet(record.icon);
  formState.value = { ...record };
  showEditModal.value = true;
};

const handleToggleStatus = async (record: any, checked: boolean) => {
  const { id, isEnabled } = record;
  if (categoryWrites.value.has(id)) return;
  const newIsEnabled = checked ? 1 : 0;
  const applyStatus = (value: number) => {
    statusEdits.set(id, { revision: ++statusRevision, value });
    const current = categories.value.find((item) => item.id === id);
    if (current) current.isEnabled = value;
  };

  categoryWrites.value.set(id, 'status');
  applyStatus(newIsEnabled);
  try {
    await update({ id, isEnabled: newIsEnabled });
    applyStatus(newIsEnabled);
  } catch {
    applyStatus(isEnabled);
  } finally {
    categoryWrites.value.delete(id);
  }
};

const handleDelete = async (record: any) => {
  const { id, dictType } = record;
  if (categoryWrites.value.has(id)) return;
  categoryWrites.value.set(id, 'delete');
  try {
    await deleteData(id);
    // 公共分类会被停用，私有分类会被移除，由服务端返回当前有效列表。
    if (props.dictType === dictType) await fetchCategories(false);
  } catch {
    // 请求客户端已提示。
  } finally {
    categoryWrites.value.delete(id);
  }
};

const handleSaveCategory = async () => {
  const id = editingCategory.value?.id as string | undefined;
  const dictType = props.dictType;
  if (submitLoading.value || (id && categoryWrites.value.has(id))) return;
  if (id) categoryWrites.value.set(id, 'edit');
  submitLoading.value = true;
  try {
    await formRef.value.validate();

    const payload = {
      ...formState.value,
      ...(dictType === 'exercise_type' && formState.value.parentId
        ? exerciseMinutePatch(editingCategory.value, measureInMinutes.value)
        : {}),
      dictType,
    };

    if (id) {
      const changes = dictionaryPatch(editingCategory.value, payload, [
        'dictLabel',
        'color',
        'icon',
        'isEnabled',
        'extraData',
      ]);
      if (Object.keys(changes).length > 0) await update({ id, ...changes });
      if (
        props.dictType === dictType &&
        changes.extraData !== undefined &&
        !Object.values(changes).includes(null)
      ) {
        const row = categories.value.find((item) => item.id === id);
        if (row) {
          Object.assign(row, changes);
          showEditModal.value = false;
          return;
        }
      }
    } else {
      // 新增
      await insert(payload);
    }

    showEditModal.value = false;
    if (props.dictType === dictType) await fetchCategories(false);
  } catch (error) {
    if (error instanceof SyntaxError) message.error(error.message);
    else console.error('Failed to save category:', error);
  } finally {
    if (id) categoryWrites.value.delete(id);
    submitLoading.value = false;
  }
};

// 拖拽排序初始化
const initSortable = async () => {
  const tableBody =
    categoryList.value?.querySelector<HTMLElement>('.ant-table-tbody');
  if (tableBody) {
    const { initializeSortable } = useSortable(tableBody, {
      handle: '.drag-handle',
      animation: 150,
      onMove: ({ dragged, related }) => {
        if (statusFilter.value !== '' || loading.value) return false;
        const from = categories.value.findIndex(
          ({ id }) => id === dragged.dataset.rowKey,
        );
        const to = categories.value.findIndex(
          ({ id }) => id === related.dataset.rowKey,
        );
        if (from === -1 || to === -1) return false;
        return categories.value
          .slice(Math.min(from, to), Math.max(from, to) + 1)
          .every(
            ({ id, isReadonly }) =>
              isReadonly !== 1 && !categoryWrites.value.has(id),
          );
      },
      onEnd: async ({ from, item, oldIndex, newIndex }) => {
        if (
          oldIndex === newIndex ||
          oldIndex === undefined ||
          newIndex === undefined
        )
          return;

        // 还原 DOM，由表格数据驱动排序结果。
        item.remove();
        from.insertBefore(item, from.children[oldIndex] ?? null);

        const dictType = props.dictType;
        if (dictType === 'exercise_type') {
          // Ant 表格可能带有隐藏的测量行，按实际行 ID 定位起点。
          const rows = categories.value;
          const start = rows.findIndex((row) => row.id === item.dataset.rowKey);
          const end = start + newIndex - oldIndex;
          if (start < 0 || !rows[end] || statusFilter.value !== '') return;
          const range = rows.slice(Math.min(start, end), Math.max(start, end) + 1);
          if (range.some((row) => row.isReadonly === 1 || categoryWrites.value.has(row.id))) return;
          const parentId = parent.value?.id;
          for (const row of range) categoryWrites.value.set(row.id, 'sort');
          try {
            await reorderExercise(rows[start].id, rows[end].id, end < start ? 'before' : 'after');
          } catch {
            // 请求层已提示失败，重新获取当前组的有效排序。
          } finally {
            for (const row of range) categoryWrites.value.delete(row.id);
            if (mounted && props.dictType === dictType && parent.value?.id === parentId)
              await fetchCategories(false);
          }
          return;
        }
        const ordered = [...categories.value];
        const [movedItem] = ordered.splice(oldIndex, 1);
        if (!movedItem || statusFilter.value !== '') return;
        ordered.splice(newIndex, 0, movedItem);
        const changes = ordered
          .map((record, index) => ({
            id: record.id as string,
            readonly: record.isReadonly === 1,
            previous: record.sortOrder,
            sortOrder: index * 10,
          }))
          .filter(
            ({ previous, readonly, sortOrder }) =>
              !readonly && previous !== sortOrder,
          );
        if (changes.some(({ id }) => categoryWrites.value.has(id))) return;

        for (const { id } of changes) categoryWrites.value.set(id, 'sort');
        try {
          // 各条排序写入可独立结束，待全部结束后读取有效顺序。
          await Promise.allSettled(
            changes.map(({ id, sortOrder }) => update({ id, sortOrder })),
          );
          if (props.dictType === dictType) await fetchCategories(false);
        } finally {
          for (const { id } of changes) categoryWrites.value.delete(id);
        }
      },
    });
    const instance = await initializeSortable();
    if (mounted) sortable = instance;
    else instance?.destroy();
  }
};

onMounted(async () => {
  void fetchCategories();
  await nextTick();
  if (mounted) void initSortable();
});

onUnmounted(() => {
  mounted = false;
  fetchRevision++;
  sortable?.destroy();
});
</script>

<template>
  <div ref="categoryList" class="min-w-0">
    <Card
      class="category-card"
      :title="parent ? undefined : title"
      :bordered="false"
      :head-style="{ padding: '0 12px' }"
      :body-style="{ padding: '12px' }"
    >
      <template v-if="parent" #title>
        <Button type="link" @click="openLevel()">
          ‹ {{ parent.dictLabel }}
        </Button>
      </template>
      <template #extra>
        <div class="flex flex-wrap items-center gap-3">
          <Radio.Group
            v-model:value="statusFilter"
            size="small"
            button-style="solid"
          >
            <Radio.Button value="">全部</Radio.Button>
            <Radio.Button :value="1">已启用</Radio.Button>
            <Radio.Button :value="0">已禁用</Radio.Button>
          </Radio.Group>
          <Button
            type="primary"
            size="small"
            class="sm:hidden"
            :disabled="loading || failed"
            @click="handleAddCategory"
          >
            <template #icon><PlusOutlined /></template>
            添加
          </Button>
          <Button
            type="primary"
            class="hidden sm:inline-flex"
            :disabled="loading || failed"
            @click="handleAddCategory"
          >
            <template #icon><PlusOutlined /></template>
            添加分类
          </Button>
        </div>
      </template>

      <div
        v-if="failed"
        class="flex items-center justify-center gap-2 py-4"
        role="alert"
      >
        分类加载失败
        <Button size="small" @click="fetchCategories()">重试</Button>
      </div>
      <Table
        v-show="!failed || categories.length > 0"
        :data-source="visibleCategories"
        :columns="columns as any"
        :loading="loading"
        :pagination="false"
        row-key="id"
        :scroll="{ x: 560 }"
        size="middle"
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'drag'">
            <HolderOutlined
              v-if="statusFilter === '' && record.isReadonly !== 1"
              class="drag-handle cursor-move text-muted-foreground"
            />
          </template>
          <template v-else-if="column.key === 'icon'">
            <div class="flex items-center justify-center">
              <component
                v-if="record.icon"
                :is="getCategoryIcon(record.icon)"
                class="size-5"
              />
              <span v-else class="text-xs text-gray-400">无</span>
            </div>
          </template>
          <template v-else-if="column.key === 'dictLabel'">
            <div
              class="inline-flex items-center rounded px-2 py-0.5 text-xs font-medium"
              :style="{
                backgroundColor: `${record.color || '#1890ff'}10`,
                color: record.color || '#1890ff',
                borderWidth: '1px',
                borderStyle: 'solid',
                borderColor: `${record.color || '#1890ff'}20`,
              }"
            >
              {{ record.dictLabel }}
            </div>
            <Button
              v-if="hierarchical && !parent"
              size="small"
              type="link"
              :aria-label="`管理${record.dictLabel}子分类`"
              @click="openLevel({ id: record.id, dictLabel: record.dictLabel })"
            >
              子分类 ›
            </Button>
          </template>
          <template v-else-if="column.key === 'isEnabled'">
            <Switch
              :checked="record.isEnabled === 1"
              :aria-label="`启用${record.dictLabel}`"
              :disabled="categoryWrites.has(record.id)"
              size="small"
              @change="
                (checked) => handleToggleStatus(record, Boolean(checked))
              "
            />
          </template>
          <template v-else-if="column.key === 'actions'">
            <div class="flex justify-center gap-2">
              <Tooltip title="编辑">
                <Button
                  type="link"
                  size="small"
                  :aria-label="`编辑${record.dictLabel}`"
                  :aria-disabled="categoryWrites.has(record.id)"
                  @click="handleEditClick(record)"
                >
                  <template #icon><EditOutlined /></template>
                </Button>
              </Tooltip>
              <Popconfirm
                :title="
                  record.preset
                    ? `停用「${record.dictLabel}」？`
                    : `删除「${record.dictLabel}」？`
                "
                :disabled="categoryWrites.has(record.id)"
                @confirm="handleDelete(record)"
              >
                <Tooltip title="删除">
                  <Button
                    type="link"
                    size="small"
                    danger
                    :aria-label="`删除${record.dictLabel}`"
                    :aria-disabled="categoryWrites.has(record.id)"
                    :loading="categoryWrites.get(record.id) === 'delete'"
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

    <!-- 分类编辑模态框 -->
    <Modal
      v-model:open="showEditModal"
      :title="modalTitle"
      :confirm-loading="submitLoading"
      centered
      @ok="handleSaveCategory"
    >
      <Form
        ref="formRef"
        :model="formState"
        :rules="rules"
        layout="vertical"
        class="mt-4"
      >
        <div class="flex items-start gap-4">
          <Form.Item label="名称" name="dictLabel" class="min-w-0 flex-1">
            <Input
              v-model:value="formState.dictLabel"
              :disabled="formState.isReadonly === 1"
            />
          </Form.Item>

          <ExerciseMinuteSwitch
            v-if="dictType === 'exercise_type' && formState.parentId"
            v-model="measureInMinutes"
          />
        </div>

        <Form.Item label="图标" name="icon">
          <div class="space-y-3">
            <div
              class="rounded-lg border border-border bg-muted p-3 text-foreground"
              v-if="formState.isReadonly !== 1"
            >
              <div class="mb-2 text-xs text-muted-foreground">常用图标</div>
              <div
                class="grid grid-cols-6 gap-2 sm:grid-cols-8 md:grid-cols-10"
              >
                <div
                  v-for="item in presetIcons"
                  :key="item.icon"
                  :title="item.label"
                  :aria-label="item.label"
                  class="flex cursor-pointer flex-col items-center justify-center rounded p-2 transition-all hover:bg-background hover:shadow-sm"
                  :class="{
                    'bg-primary/10 text-primary ring-2 ring-primary':
                      formState.icon === item.icon,
                  }"
                  @click="formState.icon = item.icon"
                >
                  <component :is="getCategoryIcon(item.icon)" class="size-6" />
                </div>
              </div>
            </div>

            <Button
              type="link"
              size="small"
              v-if="formState.isReadonly !== 1"
              @click="showIconPickerModal = true"
            >
              📋 选择更多图标...
            </Button>

            <div
              v-if="formState.icon"
              class="flex items-center gap-2 rounded bg-muted p-2 text-foreground"
            >
              <component
                :is="getCategoryIcon(formState.icon)"
                class="size-6 shrink-0"
              />
              <Input
                v-model:value="formState.icon"
                placeholder="输入图标名称，如 lucide:run"
                class="flex-1"
                size="small"
                :disabled="formState.isReadonly === 1"
              />
              <Button
                type="link"
                size="small"
                danger
                v-if="formState.isReadonly !== 1"
                @click="formState.icon = ''"
              >
                清除
              </Button>
            </div>
          </div>
        </Form.Item>

        <Form.Item label="颜色" name="color">
          <div class="flex items-center gap-2">
            <Input
              v-model:value="formState.color"
              placeholder="请输入颜色值（如 #1890ff）"
              :disabled="formState.isReadonly === 1"
            />
            <div
              class="relative h-8 w-8 shrink-0 cursor-pointer overflow-hidden rounded border transition-transform hover:scale-110"
              :style="{ backgroundColor: formState.color }"
              :class="{
                'cursor-not-allowed opacity-50': formState.isReadonly === 1,
              }"
            >
              <input
                type="color"
                :value="formState.color"
                class="absolute -inset-1 h-[200%] w-[200%] cursor-pointer opacity-0"
                :disabled="formState.isReadonly === 1"
                @input="(e: any) => (formState.color = e.target.value)"
              />
            </div>
          </div>
          <div
            class="mt-2 flex flex-wrap gap-2"
            v-if="formState.isReadonly !== 1"
          >
            <div
              v-for="color in CATEGORY_COLOR_PRESETS"
              :key="color"
              class="h-6 w-6 cursor-pointer rounded border border-border transition-transform hover:scale-110"
              :style="{ backgroundColor: color }"
              @click="formState.color = color"
            ></div>
          </div>
        </Form.Item>

        <Form.Item label="状态" name="isEnabled">
          <Switch
            v-model:checked="formState.isEnabled"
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
        <IconPicker :prefix="selectedIconSet" @change="handleIconSelect" />
      </div>
    </Modal>
  </div>
</template>

<style scoped>
.category-card :deep(.ant-card-head-wrapper) {
  flex-wrap: wrap;
  gap: 0.5rem;
  padding-block: 0.5rem;
}

.category-card :deep(.ant-card-head-title) {
  flex: 1 0 auto;
  max-width: 100%;
  padding: 0;
}

.category-card :deep(.ant-card-extra) {
  padding: 0;
}
</style>
