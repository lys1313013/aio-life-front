<script lang="ts" setup>
import type { ImportIssue, parseDoubanWorkbook } from './douban-import-parser';

import type { DoubanImportPreview } from '#/api/core/douban-import';

import { computed, ref, shallowRef } from 'vue';

import { InboxOutlined } from '@ant-design/icons-vue';
import {
  Alert,
  Button,
  Descriptions,
  message,
  Pagination,
  Radio,
  Table,
  Tag,
  Upload,
} from 'ant-design-vue';

import { MovieApi as MovieService } from '#/api/movie';
import { ReadRecordApi } from '#/api/readRecord';
import { AppModalFooter } from '#/components/app-modal';

const props = defineProps<{ kind?: 'movie' | 'read' }>();
const emit = defineEmits(['close', 'imported']);
const books = computed(() => props.kind === 'read');
const service = computed(() => (books.value ? ReadRecordApi : MovieService));

const queuingCovers = ref(false);
const coverResult = ref('');

async function backfillCovers() {
  if (queuingCovers.value) return;
  queuingCovers.value = true;
  coverResult.value = '';
  try {
    const count = await MovieService.backfillCovers();
    coverResult.value =
      count > 0
        ? `已加入后台补图队列：${count} 条`
        : '没有需要新加入队列的影片';
  } finally {
    queuingCovers.value = false;
  }
}

const parsing = ref(false);
const importing = ref(false);
const fileName = ref('');
const request = shallowRef<ReturnType<typeof parseDoubanWorkbook>['request']>();
const preview = shallowRef<DoubanImportPreview>();
const localIssues = shallowRef<ImportIssue[]>([]);
const total = ref(0);
const issuePage = ref(1);
const issuesPerPage = 8;
const checking = ref(false);
const previewFailed = ref(false);
const fileError = ref('');
const busy = computed(() => parsing.value || checking.value || importing.value);
const duplicatePolicy = ref<'overwrite' | 'skip'>('skip');

const allIssues = computed(() => [
  ...localIssues.value,
  ...(preview.value?.errors ?? []),
]);
const visibleIssues = computed(() => {
  const offset = (issuePage.value - 1) * issuesPerPage;
  return allIssues.value.slice(offset, offset + issuesPerPage);
});
const duplicateIds = computed(
  () => new Set(preview.value?.duplicates.map((item) => item.doubanSubjectId)),
);
const orderedRecords = computed(() => {
  const records = request.value?.records ?? [];
  if (duplicateIds.value.size === 0) return records;
  const fresh: typeof records = [];
  const duplicates: typeof records = [];
  for (const row of records) {
    if (duplicateIds.value.has(row.doubanSubjectId)) duplicates.push(row);
    else fresh.push(row);
  }
  return fresh.concat(duplicates);
});
const columns = computed(() => [
  { title: 'Excel 行', dataIndex: 'rowNumber', width: 84 },
  { title: 'Excel 名称', dataIndex: 'title', ellipsis: true },
  ...(books.value
    ? [{ title: '作者', dataIndex: 'author', ellipsis: true }]
    : []),
  {
    title: books.value ? '标记日期' : '看过日期',
    dataIndex: 'markedDate',
    width: 112,
  },
  { title: '评分', dataIndex: 'rating', width: 72 },
  { title: '判定', key: 'result', width: 96 },
]);

async function checkPreview() {
  if (
    checking.value ||
    importing.value ||
    !request.value ||
    localIssues.value.length > 0
  )
    return;
  checking.value = true;
  previewFailed.value = false;
  try {
    preview.value = await service.value.previewDoubanImport(request.value);
  } catch {
    // 请求客户端展示服务端原因，弹窗保留已解析的文件供重试。
    previewFailed.value = true;
  } finally {
    checking.value = false;
  }
}

const beforeUpload = async (file: File) => {
  if (busy.value) return false;
  parsing.value = true;
  duplicatePolicy.value = 'skip';
  fileName.value = file.name;
  request.value = undefined;
  preview.value = undefined;
  localIssues.value = [];
  issuePage.value = 1;
  previewFailed.value = false;
  fileError.value = '';
  try {
    const [{ parseDoubanWorkbook: parse }, buffer] = await Promise.all([
      import('./douban-import-parser').catch(() => {
        throw new Error('Excel 解析器加载失败，请重新选择文件');
      }),
      file.arrayBuffer(),
    ]);
    const parsed = parse(buffer, props.kind);
    request.value = parsed.request;
    localIssues.value = parsed.issues;
    total.value = parsed.total;
  } catch (error) {
    fileError.value = error instanceof Error ? error.message : 'Excel 解析失败';
  } finally {
    parsing.value = false;
  }
  await checkPreview();
  return false;
};

const submit = async () => {
  if (
    busy.value ||
    !request.value ||
    !preview.value ||
    allIssues.value.length > 0
  )
    return;
  importing.value = true;
  try {
    const result = await service.value.importDouban({
      ...request.value,
      duplicatePolicy: duplicatePolicy.value,
    });
    message.success(
      `导入完成：新增 ${result.createdCount} 条，覆盖 ${result.updatedCount} 条，丢弃 ${result.skippedCount} 条`,
    );
    emit('imported');
    emit('close');
  } finally {
    importing.value = false;
  }
};
</script>

<template>
  <div>
    <Upload.Dragger
      accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      :before-upload="beforeUpload"
      :disabled="busy"
      :max-count="1"
      :show-upload-list="false"
    >
      <p class="ant-upload-drag-icon"><InboxOutlined /></p>
      <p class="ant-upload-text">选择或拖入 douban-exporter 生成的 Excel</p>
      <p class="ant-upload-hint">
        {{
          books
            ? '书名以 Excel 中填写的内容为准。'
            : '片名以 Excel 中填写的内容为准，缺失的封面会在后台补齐。'
        }}
      </p>
    </Upload.Dragger>

    <div v-if="!books" class="mt-3 flex flex-wrap items-center gap-2">
      <Button :loading="queuingCovers" @click="backfillCovers">
        补齐已有影片封面
      </Button>
      <span role="status" class="text-sm">{{ coverResult }}</span>
    </div>

    <div v-if="fileName" class="mt-3 text-sm text-gray-500">
      当前文件：{{ fileName }}
    </div>

    <Alert
      v-if="fileError"
      class="mt-3"
      type="error"
      show-icon
      :message="fileError"
    />
    <div v-if="previewFailed || (checking && !preview)" class="mt-3">
      <Button :loading="checking" @click="checkPreview">
        {{ checking ? '正在预览' : '重试预览' }}
      </Button>
    </div>

    <Descriptions v-if="preview" class="mt-4" bordered size="small" :column="2">
      <Descriptions.Item label="Excel 记录">{{ total }}</Descriptions.Item>
      <Descriptions.Item label="可新增">
        {{ preview.newCount }}
      </Descriptions.Item>
      <Descriptions.Item label="重复">
        {{ preview.duplicateCount }}
      </Descriptions.Item>
      <Descriptions.Item label="错误">{{ allIssues.length }}</Descriptions.Item>
    </Descriptions>

    <Alert
      v-if="allIssues.length > 0"
      class="mt-4"
      type="error"
      show-icon
      :message="`发现 ${allIssues.length} 个问题，处理后可导入`"
    >
      <template #description>
        <div
          v-for="issue in visibleIssues"
          :key="`${issue.rowNumber}-${issue.message}`"
        >
          {{ issue.rowNumber ? `第 ${issue.rowNumber} 行：` : ''
          }}{{ issue.message }}
        </div>
        <Pagination
          v-if="allIssues.length > issuesPerPage"
          v-model:current="issuePage"
          simple
          :total="allIssues.length"
          :page-size="issuesPerPage"
          :show-size-changer="false"
        />
      </template>
    </Alert>

    <div
      v-if="preview?.duplicateCount && allIssues.length === 0"
      class="mt-4 rounded-lg bg-gray-50 p-3 dark:bg-gray-800/60"
    >
      <div class="mb-2 text-sm font-medium">发现重复记录，统一处理方式</div>
      <Radio.Group v-model:value="duplicatePolicy">
        <Radio value="skip">丢弃重复项（默认）</Radio>
        <Radio value="overwrite">覆盖当前记录的导入字段</Radio>
      </Radio.Group>
      <div class="mt-2 text-xs text-gray-500">
        {{
          books
            ? '覆盖书名、阅读状态和文件中有值的导入字段，保留已有封面、进度和阅读起止日期。'
            : '已有封面、开始时间、进度和创建信息会保留；Excel 空白的导演、日期、评分或备注也不会清空原值。'
        }}
      </div>
    </div>

    <Table
      v-if="preview && allIssues.length === 0 && orderedRecords.length > 0"
      class="mt-4"
      :columns="columns"
      :data-source="orderedRecords"
      :loading="parsing"
      :pagination="{ pageSize: 8, showSizeChanger: false }"
      row-key="rowNumber"
      size="small"
      :scroll="{ x: 600 }"
    >
      <template #bodyCell="{ column, record }">
        <template v-if="column.key === 'result'">
          <Tag v-if="duplicateIds.has(record.doubanSubjectId)" color="orange">
            重复
          </Tag>
          <Tag v-else color="green">新增</Tag>
        </template>
        <template v-else-if="column.dataIndex === 'rating'">
          {{ record.rating ? `${record.rating}/5` : '-' }}
        </template>
        <template v-else-if="column.dataIndex === 'markedDate'">
          {{ record.markedDate || '-' }}
        </template>
      </template>
    </Table>

    <AppModalFooter
      :confirm-disabled="busy || !preview || allIssues.length > 0"
      :busy="busy"
      :confirm-loading="importing"
      confirm-text="确认导入"
      @cancel="emit('close')"
      @confirm="submit"
    />
  </div>
</template>
