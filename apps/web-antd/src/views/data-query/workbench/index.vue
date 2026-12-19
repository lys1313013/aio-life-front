<script setup lang="ts">
import type { VisualQuery } from './visual-query';

import type {
  QueryDataset,
  QueryDatasetSummary,
  QueryExecution,
  QueryField,
  QueryInput,
} from '#/api/core/data-query';

import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import {
  CheckOutlined,
  CopyOutlined,
  DatabaseOutlined,
  FormatPainterOutlined,
  LeftOutlined,
  PlayCircleOutlined,
  ReloadOutlined,
  RightOutlined,
  SearchOutlined,
} from '@ant-design/icons-vue';
import {
  Alert,
  Button,
  Checkbox,
  Empty,
  Input,
  message,
  Select,
  Spin,
  Table,
  Tag,
  Tooltip,
} from 'ant-design-vue';
import { parse, print } from 'graphql';

import {
  describeQueryDataset,
  executeDataQuery,
  listQueryDatasets,
  queryErrorText,
  validateDataQuery,
} from '#/api/core/data-query';

import FieldInfo from '../components/FieldInfo.vue';
import QueryCodeEditor from '../components/QueryCodeEditor.vue';
import {
  defaultFields,
  initialDocument,
  queryVariables,
  resultTable,
  selectedDocumentFields,
  toggleDocumentField,
} from '../query-document';
import {
  buildVisualQuery,
  initialVisualQuery,
  visualPageSize,
  visualView,
} from './visual-query';
import VisualQueryForm from './VisualQueryForm.vue';

const route = useRoute();
const router = useRouter();
const datasets = ref<QueryDatasetSummary[]>([]);
const selected = ref('');
const model = ref<QueryDataset>();
const catalogLoading = ref(false);
const modelLoading = ref(false);
const catalogError = ref('');
const modelError = ref('');
const search = ref('');
const query = ref('');
const variables = ref('{}');
const editorTab = ref('query');
const resultTab = ref('table');
const activeField = ref('');
const busy = ref<'' | 'execute' | 'validate'>('');
const operationError = ref('');
const validated = ref(false);
const execution = ref<QueryExecution>();
const elapsed = ref(0);
const executedInput = ref('');
const advanced = ref(false);
const visualForm = ref<VisualQuery>();
const visualPage = ref({ offset: 0, hasNext: false, columns: [] as string[] });
const pendingOffset = ref<number>();
let modelVersion = 0;
let actionVersion = 0;

const view = computed(() =>
  model.value ? visualView(model.value) : undefined,
);
const visualMode = computed(() => !!view.value && !advanced.value);
const inputSnapshot = computed(() =>
  visualMode.value
    ? JSON.stringify(visualForm.value)
    : JSON.stringify([query.value, variables.value]),
);

const options = computed(() =>
  datasets.value.map((item) => ({
    label: `${item.title} ${item.name}`,
    value: item.name,
  })),
);
const fields = computed(() => {
  const preferred = model.value
    ? defaultFields(model.value).filter((path) => !path.includes('.'))
    : [];
  const names = [
    ...preferred,
    ...Object.keys(model.value?.fields || {}).filter(
      (name) => !preferred.includes(name),
    ),
  ];
  return names
    .map((name) => [name, model.value!.fields[name]!] as const)
    .filter(([name, field]) =>
      `${name} ${field.label}`
        .toLowerCase()
        .includes(search.value.toLowerCase()),
    );
});
const relations = computed(() =>
  Object.entries(model.value?.relations || {})
    .map(([name, relation]) => ({
      name,
      ...relation,
      fields: Object.entries(relation.fields).filter(([key, field]) =>
        `${name} ${relation.label} ${key} ${field.label}`
          .toLowerCase()
          .includes(search.value.toLowerCase()),
      ),
    }))
    .filter((relation) => relation.fields.length),
);
const checkedFields = computed(() =>
  model.value ? selectedDocumentFields(query.value, model.value) : [],
);
const focusedField = computed<QueryField | undefined>(() => {
  const [name, child] = activeField.value.split('.');
  return name
    ? child
      ? model.value?.relations[name]?.fields[child]
      : model.value?.fields[name]
    : undefined;
});
const tableData = computed(() => resultTable(execution.value?.result || {}));
const visualColumnWidths: Record<string, number> = {
  month: 92,
  'incomeType.name': 100,
  monthlyAmount: 132,
  date: 112,
  title: 180,
  'category.name': 110,
  durationMinutes: 116,
  description: 240,
};
const tableColumns = computed(() => {
  const currentView = visualMode.value ? view.value : undefined;
  const columnKeys = currentView
    ? visualPage.value.columns
    : tableData.value.columns;
  return columnKeys.map((key) => ({
    title:
      currentView?.columns.find((column) => column.value === key)?.label || key,
    dataIndex: [key],
    key,
    ellipsis: !currentView,
    width: currentView ? (visualColumnWidths[key] ?? 160) : 180,
  }));
});
const resultRows = computed(() =>
  tableData.value.rows.map((row, index) => ({
    ...row,
    __queryRowKey: String(index),
  })),
);
const modified = computed(
  () => !!execution.value && executedInput.value !== inputSnapshot.value,
);
const canGoNext = computed(
  () =>
    visualPage.value.hasNext &&
    visualPage.value.offset + visualPageSize <=
      (model.value?.limits.maxOffset ?? 0),
);

async function loadCatalog() {
  if (catalogLoading.value) return;
  catalogLoading.value = true;
  catalogError.value = '';
  try {
    datasets.value = await listQueryDatasets();
    const requested =
      typeof route.query.dataset === 'string'
        ? route.query.dataset
        : selected.value;
    const next =
      datasets.value.find((item) => item.name === requested)?.name ||
      datasets.value[0]?.name ||
      '';
    if (selected.value === next) await loadModel();
    else selected.value = next;
  } catch (error) {
    catalogError.value = queryErrorText(error);
  } finally {
    catalogLoading.value = false;
  }
}

async function loadModel() {
  const version = ++modelVersion;
  ++actionVersion;
  busy.value = '';
  model.value = undefined;
  execution.value = undefined;
  validated.value = false;
  operationError.value = '';
  modelError.value = '';
  advanced.value = false;
  visualForm.value = undefined;
  modelLoading.value = false;
  if (!selected.value) return;
  modelLoading.value = true;
  try {
    const detail = await describeQueryDataset(selected.value);
    if (version !== modelVersion) return;
    model.value = detail;
    const initial = initialDocument(detail);
    query.value = initial.query;
    variables.value = initial.variables;
    activeField.value =
      Object.entries(detail.fields).find(
        ([, field]) => field.aggregateFunctions.length,
      )?.[0] ||
      detail.rangeFields[0] ||
      '';
    const path = typeof route.query.field === 'string' ? route.query.field : '';
    if (view.value) visualForm.value = initialVisualQuery(view.value, path);
    if (path) {
      query.value = toggleDocumentField(query.value, detail, path, true);
      activeField.value = path;
    }
  } catch (error) {
    if (version === modelVersion) modelError.value = queryErrorText(error);
  } finally {
    if (version === modelVersion) modelLoading.value = false;
  }
}

watch(selected, (name) => {
  void loadModel();
  if (name && route.query.dataset !== name)
    void router.replace({ query: { dataset: name } });
});
watch(
  () => route.query.dataset,
  (name) => {
    if (
      typeof name === 'string' &&
      datasets.value.some((item) => item.name === name)
    )
      selected.value = name;
  },
);
watch(inputSnapshot, () => {
  validated.value = false;
  operationError.value = '';
});
onMounted(loadCatalog);

function switchMode(useAdvanced: boolean) {
  if (advanced.value === useAdvanced) return;
  advanced.value = useAdvanced;
  execution.value = undefined;
  validated.value = false;
  resultTab.value = 'table';
}

function toggleField(path: string, checked: boolean) {
  if (!model.value) return;
  activeField.value = path;
  try {
    query.value = toggleDocumentField(query.value, model.value, path, checked);
  } catch (error) {
    message.warning(queryErrorText(error));
  }
}

function formatDocument() {
  try {
    if (editorTab.value === 'query') query.value = print(parse(query.value));
    else
      variables.value = JSON.stringify(
        queryVariables(variables.value),
        null,
        2,
      );
  } catch (error) {
    operationError.value = queryErrorText(error);
  }
}

async function run(action: 'execute' | 'validate', pageOffset?: number) {
  const detail = model.value;
  if (!detail || busy.value) return;
  const offset = pageOffset ?? 0;
  const form = visualMode.value ? visualForm.value : undefined;
  const viewColumns = form ? [...form.columns] : [];
  let input: QueryInput;
  try {
    if (form && view.value)
      input = buildVisualQuery(detail, view.value, form, offset);
    else {
      parse(query.value);
      input = {
        expectedRelease: detail.releaseId,
        query: query.value,
        variables: queryVariables(variables.value),
      };
    }
  } catch (error) {
    operationError.value = queryErrorText(error);
    return;
  }
  const version = ++actionVersion;
  const snapshot = inputSnapshot.value;
  pendingOffset.value = pageOffset;
  busy.value = action;
  operationError.value = '';
  validated.value = false;
  const started = performance.now();
  try {
    if (action === 'validate') {
      await validateDataQuery(input);
      if (version === actionVersion && snapshot === inputSnapshot.value)
        validated.value = true;
    } else {
      const data = await executeDataQuery(input);
      if (version !== actionVersion) return;
      if (form) {
        const rows = data.result[detail.root];
        const hasNext = Array.isArray(rows) && rows.length > visualPageSize;
        if (hasNext) {
          data.result = { [detail.root]: rows.slice(0, visualPageSize) };
          data.rowCount = visualPageSize;
        }
        visualPage.value = { offset, hasNext, columns: viewColumns };
      }
      execution.value = data;
      executedInput.value = snapshot;
      elapsed.value = Math.round(performance.now() - started);
    }
  } catch (error) {
    if (version === actionVersion) operationError.value = queryErrorText(error);
  } finally {
    if (version === actionVersion) busy.value = '';
  }
}

async function copyResult() {
  try {
    await navigator.clipboard.writeText(
      JSON.stringify(execution.value?.result, null, 2),
    );
    message.success('已复制');
  } catch {
    message.error('复制失败，请手动复制');
  }
}

function displayCell(value: unknown) {
  if (value === null || value === undefined) return '—';
  return typeof value === 'object' ? JSON.stringify(value) : String(value);
}

function showModel() {
  void router.push({
    path: '/query/models',
    query: { dataset: selected.value, detail: '1' },
  });
}
</script>

<template>
  <div
    class="data-query-page"
    @keydown.ctrl.enter.prevent="run('execute')"
    @keydown.meta.enter.prevent="run('execute')"
  >
    <header class="query-page-heading">
      <h1>查询工作台</h1>
      <Button
        aria-label="刷新数据集"
        :loading="catalogLoading"
        @click="loadCatalog"
      >
        <ReloadOutlined />
      </Button>
    </header>
    <Alert
      v-if="catalogError"
      type="error"
      show-icon
      :message="catalogError"
      class="mb-4"
    >
      <template #action>
        <Button size="small" @click="loadCatalog">
          <span>重试</span>
        </Button>
      </template>
    </Alert>
    <div class="query-toolbar">
      <Select
        id="query-workbench-dataset"
        v-model:value="selected"
        aria-label="数据集"
        :options="options"
        :loading="catalogLoading"
        :disabled="!!busy"
        show-search
        option-filter-prop="label"
        class="dataset-select"
      />
      <div v-if="view" class="view-switch">
        <button
          type="button"
          :class="{ 'is-active': visualMode }"
          :aria-pressed="visualMode"
          :disabled="!!busy"
          @click="switchMode(false)"
        >
          表单查询
        </button>
        <button
          type="button"
          :class="{ 'is-active': advanced }"
          :aria-pressed="advanced"
          :disabled="!!busy"
          @click="switchMode(true)"
        >
          GraphQL
        </button>
      </div>
      <Button
        v-if="!visualMode"
        type="primary"
        aria-label="运行查询"
        :loading="busy === 'execute'"
        :disabled="!model || modelLoading || !!busy"
        @click="run('execute')"
      >
        <PlayCircleOutlined />运行查询
      </Button>

      <Button
        v-if="!visualMode"
        aria-label="验证"
        :loading="busy === 'validate'"
        :disabled="!model || !!busy"
        @click="run('validate')"
      >
        <CheckOutlined />验证
      </Button>

      <Tooltip v-if="!visualMode" title="格式化">
        <Button
          aria-label="格式化"
          :disabled="!model || !!busy"
          @click="formatDocument"
        >
          <FormatPainterOutlined />
        </Button>
      </Tooltip>

      <Tag v-if="validated" color="success">验证通过</Tag>
    </div>
    <Spin :spinning="modelLoading || catalogLoading">
      <div
        v-if="datasets.length === 0 && !catalogLoading && !catalogError"
        class="query-empty-panel"
      >
        <Empty description="暂无可用数据集" />
      </div>
      <div v-else-if="modelError" class="query-empty-panel">
        <Alert type="error" show-icon :message="modelError">
          <template #action>
            <Button @click="loadModel">
              <span>重试</span>
            </Button>
          </template>
        </Alert>
      </div>
      <section v-else-if="visualMode && view && visualForm" class="query-panel">
        <VisualQueryForm v-model="visualForm" :view="view" />
        <div class="visual-form-actions">
          <span v-if="operationError" role="alert" class="text-destructive">
            {{ operationError }}
          </span>
          <Button
            type="primary"
            aria-label="运行查询"
            class="ml-auto"
            :loading="busy === 'execute' && pendingOffset === undefined"
            :disabled="!!busy"
            @click="run('execute')"
          >
            <PlayCircleOutlined />运行查询
          </Button>
        </div>
      </section>
      <div v-else class="workbench-grid">
        <aside class="query-panel field-explorer">
          <div class="query-panel-title">
            <strong>字段</strong
            ><Tooltip title="查看数据模型">
              <Button
                type="text"
                size="small"
                aria-label="查看数据模型"
                :disabled="!model"
                @click="showModel"
              >
                <DatabaseOutlined />
              </Button>
            </Tooltip>
          </div>
          <div class="p-3">
            <Input
              v-model:value="search"
              aria-label="搜索字段"
              placeholder="搜索字段"
              allow-clear
            >
              <template #prefix><SearchOutlined /></template>
            </Input>
          </div>
          <div class="field-list">
            <div
              v-for="[name, field] in fields"
              :key="name"
              class="field-row"
              :class="{ 'is-active': activeField === name }"
            >
              <Checkbox
                :checked="checkedFields.includes(name)"
                :disabled="!!busy"
                :aria-label="`选取 ${name}`"
                @change="toggleField(name, $event.target.checked)"
              />
              <button class="field-name" @click="activeField = name">
                <span>{{ name }}</span
                ><small>{{ field.label }}</small>
              </button>
            </div>
            <section
              v-for="relation in relations"
              :key="relation.name"
              class="relation-fields"
            >
              <div class="relation-label">
                {{ relation.name }} <span>{{ relation.label }}</span>
              </div>
              <div
                v-for="[name, field] in relation.fields"
                :key="name"
                class="field-row"
                :class="{
                  'is-active': activeField === `${relation.name}.${name}`,
                }"
              >
                <Checkbox
                  :checked="checkedFields.includes(`${relation.name}.${name}`)"
                  :disabled="!!busy"
                  :aria-label="`选取 ${relation.name}.${name}`"
                  @change="
                    toggleField(
                      `${relation.name}.${name}`,
                      $event.target.checked,
                    )
                  "
                /><button
                  class="field-name"
                  @click="activeField = `${relation.name}.${name}`"
                >
                  <span>{{ name }}</span
                  ><small>{{ field.label }}</small>
                </button>
              </div>
            </section>
            <Empty
              v-if="fields.length === 0 && relations.length === 0 && model"
              :image="Empty.PRESENTED_IMAGE_SIMPLE"
              description="没有匹配字段"
            />
          </div>
        </aside>
        <section class="query-panel editor-panel">
          <div class="query-panel-title justify-start gap-6">
            <button
              :class="{ 'is-active': editorTab === 'query' }"
              @click="editorTab = 'query'"
            >
              <span>查询</span>
            </button>

            <button
              :class="{ 'is-active': editorTab === 'variables' }"
              @click="editorTab = 'variables'"
            >
              <span>变量</span>
            </button>

            <span
              v-if="model"
              class="ml-auto truncate text-xs text-muted-foreground"
              >{{ model.releaseId }}</span
            >
          </div>
          <QueryCodeEditor
            v-if="editorTab === 'query'"
            v-model="query"
            label="GraphQL 查询"
            :readonly="!!busy || !model"
          />
          <QueryCodeEditor
            v-else
            v-model="variables"
            label="查询变量 JSON"
            :readonly="!!busy || !model"
          />
        </section>
        <aside class="query-panel field-context">
          <div class="query-panel-title"><strong>字段说明</strong></div>
          <FieldInfo :name="activeField" :field="focusedField" />
          <div v-if="model" class="context-range">
            <span class="text-muted-foreground">查询范围</span>
            <p
              v-if="model.rangeFields.length > 0"
              class="mt-2 font-mono text-sm"
            >
              {{ model.rangeFields.join(' / ') }}
            </p>
            <p v-else class="mt-2 text-sm">{{ model.rangeSemantics }}</p>
            <p class="mt-1 text-xs text-muted-foreground">
              <template v-if="model.rangeFields.length > 0">
                最长 {{ model.maxDateRangeDays }} 天 ·
              </template>
              最多 {{ model.maxRows }} 条
            </p>
          </div>
        </aside>
      </div>
    </Spin>
    <Alert
      v-if="operationError && !visualMode"
      type="error"
      show-icon
      :message="operationError"
      class="mt-4"
    />
    <section class="query-panel result-panel mt-4">
      <div
        class="query-panel-title result-toolbar"
        :class="{ 'visual-result-toolbar': visualMode }"
      >
        <strong>查询结果</strong>
        <div v-if="!visualMode" class="view-switch">
          <button
            :class="{ 'is-active': resultTab === 'table' }"
            @click="resultTab = 'table'"
          >
            <span>表格</span>
          </button>

          <button
            :class="{ 'is-active': resultTab === 'json' }"
            @click="resultTab = 'json'"
          >
            <span>JSON</span>
          </button>
        </div>
        <span v-if="execution" class="result-meta"
          ><Tag :color="modified || operationError ? 'warning' : 'success'">{{
            modified ? '查询已修改' : operationError ? '上次成功结果' : '成功'
          }}</Tag
          >{{ execution.rowCount }} 条 · {{ elapsed }} ms</span
        ><Tooltip title="复制结果">
          <Button
            class="ml-auto"
            type="text"
            aria-label="复制结果"
            :disabled="!execution"
            @click="copyResult"
          >
            <CopyOutlined />
          </Button>
        </Tooltip>
      </div>
      <Spin :spinning="busy === 'execute' && (!visualMode || !execution)">
        <div class="result-body" :class="{ 'visual-result-body': visualMode }">
          <Empty
            v-if="!execution"
            :image="Empty.PRESENTED_IMAGE_SIMPLE"
            description="运行查询后查看结果"
          />
          <pre v-else-if="resultTab === 'json'" class="query-json">{{
            JSON.stringify(execution.result, null, 2)
          }}</pre>
          <Table
            v-else
            :columns="tableColumns"
            :data-source="resultRows"
            row-key="__queryRowKey"
            size="small"
            :pagination="
              visualMode
                ? false
                : {
                    pageSize: 20,
                    showSizeChanger: true,
                    hideOnSinglePage: true,
                    showTotal: (total: number) => `本次结果 ${total} 条`,
                  }
            "
            :scroll="{ x: 'max-content' }"
          >
            <template #bodyCell="{ text }">
              <span
                :class="{ 'visual-result-cell': visualMode }"
                :title="displayCell(text)"
                >{{ displayCell(text) }}</span
              >
            </template>
          </Table>
        </div>
      </Spin>
      <div v-if="visualMode" class="visual-result-pagination">
        <template v-if="execution">
          <span>第 {{ visualPage.offset / visualPageSize + 1 }} 页</span>
          <Button
            size="small"
            aria-label="上一页"
            :loading="
              busy === 'execute' &&
              pendingOffset === visualPage.offset - visualPageSize
            "
            :disabled="visualPage.offset === 0 || !!busy || modified"
            @click="run('execute', visualPage.offset - visualPageSize)"
          >
            <LeftOutlined />
          </Button>
          <Button
            size="small"
            aria-label="下一页"
            :loading="
              busy === 'execute' &&
              pendingOffset === visualPage.offset + visualPageSize
            "
            :disabled="!canGoNext || !!busy || modified"
            @click="run('execute', visualPage.offset + visualPageSize)"
          >
            <RightOutlined />
          </Button>
        </template>
      </div>
    </section>
  </div>
</template>

<style scoped src="../query.css"></style>
<style scoped>
.visual-form-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 16px 16px;
}

.visual-result-pagination {
  display: flex;
  min-height: 40px;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  padding-inline: 16px;
}

.visual-result-cell {
  overflow-wrap: anywhere;
  white-space: normal;
}

.visual-result-toolbar .result-meta {
  order: 0;
  width: auto;
}

@media (max-width: 767px) {
  .visual-result-body {
    min-height: 152px;
  }

  .visual-result-body > .ant-empty {
    margin: 24px 0;
  }
}
</style>
