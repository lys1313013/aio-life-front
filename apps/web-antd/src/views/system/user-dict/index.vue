<script setup lang="ts">
import type { VbenFormProps } from '#/adapter/form';
import type { VxeGridProps } from '#/adapter/vxe-table';

import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue';

import { IconPicker, Page } from '@vben/common-ui';
import { iconCollectionOptions } from '@vben/icons';

import {
  ColumnWidthOutlined,
  DeleteOutlined,
  EditOutlined,
  HolderOutlined,
  LoadingOutlined,
  QuestionCircleOutlined,
} from '@ant-design/icons-vue';
import {
  Button,
  Card,
  Form,
  Input,
  InputNumber,
  message,
  Popconfirm,
  Select,
  Switch,
  TabPane,
  Tabs,
  Tag,
  Tooltip,
} from 'ant-design-vue';

import { useVbenVxeGrid } from '#/adapter/vxe-table';
import {
  adminDelete,
  adminInsert,
  adminQuery,
  adminReSort,
  adminUpdate,
} from '#/api/core/userDictData';
import { getDictTypeEnum } from '#/api/core/userDictType';
import { fetchAllPages } from '#/api/pagination';
import { AppModal as Modal } from '#/components/app-modal';
import ExerciseMinuteSwitch from '#/components/exercise-minute-switch.vue';
import GlobalFloatBtn from '#/components/global-float-btn/index.vue';
import { CATEGORY_COLOR_PRESETS } from '#/constants/dict-category';
import { getDictIconPresets } from '#/constants/dict-icon-presets';
import { extractIconSet, getCategoryIcon } from '#/utils/dict-icon';
import { dictionaryPatch } from '#/utils/dictionary-patch';
import { exerciseMinutePatch, measuresMinutes } from '#/utils/exercise-minutes';

const props = defineProps<{ dictType?: string }>();
let disposed = false;
onBeforeUnmount(() => { disposed = true; });

// 枚举数据
const dictTypeOptions = ref<
  { label: string; maxLevel?: number; value: string }[]
>([]);
const activeTab = ref<string>('');

onMounted(async () => {
  try {
    const res = await getDictTypeEnum();
    if (disposed) return;
    dictTypeOptions.value = res || [];
    if (props.dictType && !dictTypeOptions.value.some((item) => item.value === props.dictType)) {
      message.error('分类类型不可用');
      return;
    }
    activeTab.value = props.dictType ?? dictTypeOptions.value[0]?.value ?? '';
    await nextTick();
    if (!disposed && activeTab.value) gridApi.query();
  } catch (error) {
    console.error('Failed to load dict type enum', error);
  }
});

const parent = ref<{ dictLabel: string; id: string }>();
const hierarchical = computed(
  () =>
    dictTypeOptions.value.find((t) => t.value === activeTab.value)?.maxLevel ===
    2,
);
function openLevel(row?: { dictLabel: string; id: string }) {
  parent.value = row;
  gridApi.reload();
}

const handleTabChange = () => {
  openLevel();
};

const showEditModal = ref(false);
const showIconPickerModal = ref(false);
const submitLoading = ref(false);
const sortLoading = ref(false);
const dragSortLoading = ref(false);
const sortingRowIds = ref<Set<string>>(new Set());
const editingRecord = ref<any>(null);
const measureInMinutes = ref(false);
const selectedIconSet = ref('lucide');
const formRef = ref();
let sortRequestToken = 0;

const formState = ref<any>({
  dictType: '',
  dictLabel: '',
  color: CATEGORY_COLOR_PRESETS[0] || '#1890ff',
  icon: '',
  sortOrder: 0,
  isEnabled: 1,
  isReadonly: 0,
});

const presetIcons = computed(() =>
  getDictIconPresets(formState.value.dictType),
);

const rules = {
  sortOrder: [{ required: true, message: '请输入排序' }],
  dictType: [{ required: true, message: '请输入字典类型' }],
  dictLabel: [{ required: true, message: '请输入字典名称' }],
};

const formOptions: VbenFormProps = {
  // 默认展开
  collapsed: false,
  // 控制表单是否显示折叠按钮
  showCollapseButton: false,
  submitButtonOptions: {
    content: '查询',
  },
  schema: [
    {
      fieldName: 'dictLabel',
      component: 'Input',
      label: '名称',
    },
    {
      fieldName: 'isEnabled',
      component: 'Select',
      label: '状态',
      componentProps: {
        placeholder: '请选择状态',
        options: [
          { label: '启用', value: 1 },
          { label: '禁用', value: 0 },
        ],
        allowClear: true,
      },
    },
  ],
};

const gridOptions: VxeGridProps<any> = {
  toolbarConfig: {
    custom: false,
    refresh: true,
    zoom: true,
    // @ts-ignore 正式环境时有完整的类型声明
    search: true,
  },
  checkboxConfig: {
    highlight: true,
  },
  rowConfig: {
    drag: true,
    keyField: 'id',
  },
  rowDragConfig: {
    animation: true,
    disabledMethod: () => dragSortLoading.value,
    showIcon: true,
    trigger: 'cell',
  },
  columns: [
    { dragSort: true, width: 50, title: '', align: 'center' },
    {
      title: '名称',
      field: 'dictLabel',
      minWidth: 140,
      align: 'center',
      slots: { default: 'dictLabelSlot' },
    },
    {
      field: 'icon',
      title: '图标',
      width: 80,
      align: 'center',
      slots: { default: 'iconColorSlot' },
    },
    { field: 'sortOrder', title: '排序', width: 80, align: 'center' },
    {
      field: 'isEnabled',
      title: '状态',
      width: 80,
      align: 'center',
      slots: { default: 'statusSlot' },
    },
    {
      field: 'isReadonly',
      title: '是否只读',
      width: 90,
      align: 'center',
      slots: { default: 'readonlySlot' },
    },
    {
      title: '操作',
      width: 120,
      align: 'center',
      fixed: 'right',
      slots: { default: 'actionSlot' },
    },
  ],
  keepSource: true,
  pagerConfig: {
    enabled: true,
    pageSize: 20,
    pageSizes: [10, 20, 50, 100],
  },
  proxyConfig: {
    autoLoad: false,
    ajax: {
      query: async ({ page }, formValues) => {
        if (!activeTab.value) {
          return { items: [], total: 0 };
        }
        const res = await adminQuery({
          page: page.currentPage,
          pageSize: page.pageSize,
          condition: {
            dictType: activeTab.value,
            parentId: parent.value?.id,
            dictLabel: formValues.dictLabel || undefined,
            isEnabled: formValues.isEnabled ?? undefined,
          },
        });
        return {
          items: res.items || [],
          total: res.total || 0,
        };
      },
    },
  },
};

const [Grid, gridApi] = useVbenVxeGrid({
  formOptions,
  gridOptions,
  gridEvents: {
    rowDragend: handleRowDragEnd,
  },
} as any);

const openColumnConfig = () => {
  gridApi.grid?.openCustom();
};

const handleDelete = async (row: any) => {
  try {
    await adminDelete(row.id);
    message.success('删除成功');
    gridApi.query();
  } catch (error) {
    console.error(error);
  }
};

const queryAllDictData = async (dictType: string) => {
  return fetchAllPages((params) =>
    adminQuery({
      ...params,
      condition: { dictType, parentId: parent.value?.id },
    }),
  );
};

const queryNextSortOrder = async (dictType: string) => {
  const dictData = await queryAllDictData(dictType);
  const maxSort = dictData.reduce(
    (max: number, item: any) => Math.max(max, Number(item.sortOrder) || 0),
    0,
  );

  return dictData.length > 0 ? maxSort + 1 : 1;
};

async function handleRowDragEnd({ _index, dragPos, dragRow, newRow }: any) {
  const dictType = activeTab.value;
  if (!dictType || dragSortLoading.value) {
    return;
  }

  const tableData = gridApi.grid.getTableData().tableData;
  const oldIndex = Number(_index?.oldIndex);
  const newIndex = Number(_index?.newIndex);
  const affectedRows =
    Number.isInteger(oldIndex) && Number.isInteger(newIndex)
      ? tableData.slice(
          Math.min(oldIndex, newIndex),
          Math.max(oldIndex, newIndex) + 1,
        )
      : [dragRow, newRow];
  sortingRowIds.value = new Set(affectedRows.map((row: any) => String(row.id)));
  dragSortLoading.value = true;

  try {
    const sortItems = await adminReSort({
      dictType,
      dragId: String(dragRow.id),
      position: dragPos === 'bottom' ? 'after' : 'before',
      targetId: String(newRow.id),
    });
    const sortMap = new Map(
      sortItems.map((item) => [String(item.id), item.sortOrder]),
    );
    for (const row of tableData) {
      const nextSort = sortMap.get(String(row.id));
      if (nextSort !== undefined) {
        row.sortOrder = nextSort;
      }
    }
  } catch (error) {
    console.error('Failed to update dict sort', error);
    await gridApi.query();
  } finally {
    sortingRowIds.value = new Set();
    dragSortLoading.value = false;
  }
}

const refreshNextSortOrder = async (dictType: string) => {
  const requestToken = ++sortRequestToken;

  if (!dictType) {
    formState.value.sortOrder = 1;
    sortLoading.value = false;
    return;
  }

  sortLoading.value = true;

  try {
    const nextSort = await queryNextSortOrder(dictType);
    if (
      requestToken === sortRequestToken &&
      !editingRecord.value &&
      formState.value.dictType === dictType
    ) {
      formState.value.sortOrder = nextSort;
    }
  } catch (error) {
    console.error('Failed to calculate next dict sort', error);
  } finally {
    if (requestToken === sortRequestToken) {
      sortLoading.value = false;
    }
  }
};

const handleAdd = () => {
  editingRecord.value = null;
  measureInMinutes.value = false;
  selectedIconSet.value = 'ant-design';
  formState.value = {
    dictType: activeTab.value,
    parentId: parent.value?.id,
    dictLabel: '',
    color: CATEGORY_COLOR_PRESETS[0] || '#1890ff',
    icon: '',
    sortOrder: 1,
    isEnabled: 1,
    isReadonly: 0,
  };
  showEditModal.value = true;
  void refreshNextSortOrder(formState.value.dictType);
};

const handleEdit = (row: any) => {
  if (!row.preset) {
    message.warning('只能编辑基础值 (用户ID为0的数据)');
    return;
  }
  sortRequestToken += 1;
  sortLoading.value = false;
  editingRecord.value = { ...row };
  measureInMinutes.value = measuresMinutes(row.extraData);
  selectedIconSet.value = extractIconSet(row.icon);
  formState.value = { ...row };
  showEditModal.value = true;
};

const handleDictTypeChange = (dictType: unknown) => {
  if (typeof dictType === 'string' && !editingRecord.value) {
    void refreshNextSortOrder(dictType);
  }
};

const handleIconSelect = (icon: string) => {
  formState.value.icon = icon;
  showIconPickerModal.value = false;
};

const handleSave = async () => {
  if (submitLoading.value || sortLoading.value) return;
  try {
    await formRef.value.validate();
    submitLoading.value = true;

    const draft = { ...formState.value };
    if (draft.dictType === 'exercise_type' && draft.parentId) {
      Object.assign(
        draft,
        exerciseMinutePatch(
          editingRecord.value,
          measureInMinutes.value,
          'preset',
        ),
      );
    }
    if (editingRecord.value?.id) {
      const changes = dictionaryPatch(editingRecord.value, draft, [
        'dictType',
        'dictLabel',
        'color',
        'icon',
        'sortOrder',
        'isEnabled',
        'isReadonly',
        'extraData',
      ]);
      const fields = Object.keys(changes);
      if (fields.length === 0) {
        showEditModal.value = false;
        return;
      }
      const id = editingRecord.value.id;
      await adminUpdate({ id, ...changes });
      message.success('更新基础值成功');
      if (fields.length === 1 && changes.extraData !== undefined) {
        const row = gridApi.grid
          .getTableData()
          .tableData.find((item: { id: string }) => item.id === id);
        if (row) row.extraData = changes.extraData;
        showEditModal.value = false;
        return;
      }
    } else {
      await adminInsert(draft);
      message.success('添加基础值成功');
    }

    showEditModal.value = false;
    gridApi.query();
  } catch (error) {
    if (error instanceof SyntaxError) message.error(error.message);
    else console.error(error);
  } finally {
    submitLoading.value = false;
  }
};
</script>

<template>
  <Page :auto-content-height="!dictType" :content-class="dictType ? 'p-0' : undefined">
    <div class="flex h-full flex-col space-y-4">
      <Card
        v-if="!dictType"
        :bordered="false"
        :body-style="{ padding: '0 16px', paddingTop: '12px' }"
      >
        <Tabs v-model:active-key="activeTab" @change="handleTabChange">
          <TabPane
            v-for="tab in dictTypeOptions"
            :key="tab.value"
            :tab="tab.label"
          />
        </Tabs>
      </Card>

      <Button v-if="parent" class="self-start" type="link" @click="openLevel()">
        ‹ 一级分类 / {{ parent.dictLabel }}
      </Button>
      <div class="flex-1 overflow-hidden bg-background">
        <Grid :viewport-fill="dictType ? undefined : 'page'">
          <template #rowDragIcon="{ row }">
            <LoadingOutlined
              v-if="sortingRowIds.has(String(row.id))"
              class="text-blue-500"
              spin
            />
            <HolderOutlined v-else class="text-gray-400" />
          </template>

          <!-- 表格顶部操作按钮 -->
          <template #toolbar-actions>
            <Button class="ml-auto" type="text" @click="openColumnConfig">
              <ColumnWidthOutlined />
            </Button>
          </template>

          <!-- 字典名称 插槽 -->
          <template #dictLabelSlot="{ row }">
            <div
              class="inline-flex items-center rounded px-2 py-0.5 text-xs font-medium"
              :style="{
                backgroundColor: `${row.color || '#1890ff'}10`,
                color: row.color || '#1890ff',
                borderWidth: '1px',
                borderStyle: 'solid',
                borderColor: `${row.color || '#1890ff'}20`,
              }"
            >
              {{ row.dictLabel }}
            </div>
            <Button
              v-if="hierarchical && !parent"
              size="small"
              type="link"
              :aria-label="`管理${row.dictLabel}子分类`"
              @click="openLevel(row)"
            >
              子分类 ›
            </Button>
          </template>

          <!-- 图标/颜色 插槽 -->
          <template #iconColorSlot="{ row }">
            <div class="flex items-center justify-center">
              <component
                v-if="row.icon"
                :is="getCategoryIcon(row.icon)"
                class="size-5"
                :style="{ color: row.color || '#1890ff' }"
              />
              <span v-else class="text-xs text-gray-400">无</span>
            </div>
          </template>

          <!-- 状态 插槽 -->
          <template #statusSlot="{ row }">
            <Tag :color="row.isEnabled === 1 ? 'green' : 'red'">
              {{ row.isEnabled === 1 ? '启用' : '禁用' }}
            </Tag>
          </template>

          <!-- 是否只读 插槽 -->
          <template #readonlySlot="{ row }">
            <Tag :color="row.isReadonly === 1 ? 'blue' : 'default'">
              {{ row.isReadonly === 1 ? '是' : '否' }}
            </Tag>
          </template>

          <!-- 操作 插槽 -->
          <template #actionSlot="{ row }">
            <div class="flex items-center justify-center gap-2">
              <Tooltip title="编辑">
                <Button
                  v-if="row.preset"
                  type="link"
                  size="small"
                  :aria-label="`编辑${row.dictLabel}`"
                  @click="handleEdit(row)"
                >
                  <template #icon><EditOutlined /></template>
                </Button>
              </Tooltip>
              <Popconfirm
                title="确定要强制删除该用户的字典数据吗？"
                @confirm="handleDelete(row)"
              >
                <Tooltip title="删除">
                  <Button type="link" danger size="small">
                    <template #icon><DeleteOutlined /></template>
                  </Button>
                </Tooltip>
              </Popconfirm>
            </div>
          </template>
        </Grid>
      </div>
    </div>
    <GlobalFloatBtn v-if="activeTab" @click="handleAdd" />
    <!-- 添加/编辑基础值模态框 -->
    <Modal
      v-model:open="showEditModal"
      :confirm-loading="submitLoading || sortLoading"
      :width="480"
      centered
      @ok="handleSave"
    >
      <Form
        ref="formRef"
        :model="formState"
        :rules="rules"
        layout="vertical"
        class="compact-form mt-2"
      >
        <Form.Item label="类型" name="dictType">
          <Select
            v-model:value="formState.dictType"
            :loading="sortLoading"
            :disabled="!!parent || (!!editingRecord && hierarchical)"
            placeholder="请选择"
            @change="handleDictTypeChange"
          >
            <Select.Option
              v-for="item in dictTypeOptions"
              :key="item.value"
              :disabled="!!editingRecord && item.maxLevel === 2"
              :value="item.value"
            >
              {{ item.label }}
            </Select.Option>
          </Select>
        </Form.Item>
        <div class="flex items-start gap-4">
          <Form.Item label="名称" name="dictLabel" class="min-w-0 flex-1">
            <Input v-model:value="formState.dictLabel" aria-label="名称" />
          </Form.Item>
          <ExerciseMinuteSwitch
            v-if="formState.dictType === 'exercise_type' && formState.parentId"
            v-model="measureInMinutes"
          />
        </div>
        <Form.Item label="图标" name="icon">
          <div class="space-y-3">
            <div
              class="rounded-lg border border-border bg-muted p-3 text-foreground"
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
              />
              <Button
                type="link"
                size="small"
                danger
                @click="formState.icon = ''"
              >
                清除
              </Button>
            </div>
          </div>
        </Form.Item>

        <Form.Item label="排序" name="sortOrder">
          <InputNumber
            v-model:value="formState.sortOrder"
            :disabled="sortLoading"
            :min="0"
            :precision="0"
          />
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
            <button
              v-for="color in [...CATEGORY_COLOR_PRESETS, '#000000']"
              :key="color"
              type="button"
              :aria-label="`选择颜色 ${color}`"
              :aria-pressed="formState.color?.toLowerCase() === color"
              class="h-6 w-6 cursor-pointer rounded border border-border transition-transform hover:scale-110"
              :style="{ backgroundColor: color }"
              @click="formState.color = color"
            ></button>
          </div>
        </Form.Item>

        <div class="grid grid-cols-2 gap-4">
          <Form.Item label="状态" name="isEnabled">
            <Switch
              v-model:checked="formState.isEnabled"
              :checked-value="1"
              :un-checked-value="0"
              checked-children="启用"
              un-checked-children="停用"
            />
          </Form.Item>
          <Form.Item name="isReadonly">
            <template #label>
              <span class="inline-flex items-center gap-1">
                是否只读
                <Tooltip
                  title="开启只读后，普通用户无法修改名称、颜色和图标，仍可设置启用状态及运动类型的「按分钟计量」。"
                >
                  <QuestionCircleOutlined
                    class="cursor-help text-muted-foreground"
                    tabindex="0"
                    aria-label="只读说明"
                  />
                </Tooltip>
              </span>
            </template>
            <Switch
              v-model:checked="formState.isReadonly"
              :checked-value="1"
              :un-checked-value="0"
              checked-children="是"
              un-checked-children="否"
            />
          </Form.Item>
        </div>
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
  </Page>
</template>

<style scoped>
/* 紧凑弹窗：缩小表单项间距与标签间距 */
.compact-form :deep(.ant-form-item) {
  margin-bottom: 12px;
}
.compact-form :deep(.ant-form-item-label) {
  padding-bottom: 4px;
}
</style>
