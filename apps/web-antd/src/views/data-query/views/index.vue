<script setup lang="ts">
import type { AdminView, Source } from '#/api/core/statistics';
import type { StatisticDefinitionReq } from '#/api/payload';

import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { onBeforeRouteLeave } from 'vue-router';

import { IconifyIcon } from '@vben/icons';
import { useUserStore } from '@vben/stores';

import {
  Alert,
  Button,
  Empty,
  Input,
  Modal,
  Popconfirm,
  Spin,
  Tag,
} from 'ant-design-vue';

import {
  getAdminViews,
  getStatisticSources,
  publishView,
} from '#/api/core/statistics';
import GlobalFloatBtn from '#/components/global-float-btn/index.vue';

import ViewEditor from './ViewEditor.vue';

import '../query.css';

defineOptions({ name: 'StatisticViews' });
const user = useUserStore();
const admin = computed(() => user.userInfo?.roles?.includes('admin'));
const sources = ref<Source[]>([]);
const rows = ref<AdminView[]>([]);
const editor = ref<{ copy?: StatisticDefinitionReq; current?: AdminView }>();
const dirty = ref(false);
const keyword = ref('');
const loading = ref(false);
const failed = ref(false);
const pending = ref(new Set<string>());
const actions = ref<Record<string, string>>({});
const sourceMap = computed(
  () => new Map(sources.value.map((s) => [s.code, s])),
);
const filtered = computed(() =>
  rows.value.filter(({ definition: d }) =>
    [d.name, d.code, sourceMap.value.get(d.source)?.name].some((v) =>
      v?.toLowerCase().includes(keyword.value.trim().toLowerCase()),
    ),
  ),
);
let version = 0;
async function load() {
  if (!admin.value || loading.value) return;
  const tag = ++version;
  loading.value = true;
  failed.value = false;
  try {
    const [list, meta] = await Promise.all([
      getAdminViews(),
      getStatisticSources(),
    ]);
    if (tag !== version) return;
    rows.value = list;
    sources.value = meta;
  } catch {
    if (tag === version) failed.value = true;
  } finally {
    if (tag === version) loading.value = false;
  }
}
watch(
  () => user.userInfo,
  () => {
    version++;
    loading.value = false;
    pending.value.clear();
    actions.value = {};
    rows.value = [];
    sources.value = [];
    editor.value = undefined;
    dirty.value = false;
    void load();
  },
  { immediate: true },
);
onBeforeUnmount(() => version++);
function leave() {
  return (
    !dirty.value ||
    new Promise<boolean>((resolve) =>
      Modal.confirm({
        title: '放弃未保存的修改？',
        okText: '放弃',
        cancelText: '继续编辑',
        onOk: () => {
          resolve(true);
        },
        onCancel: () => {
          resolve(false);
        },
      }),
    )
  );
}
onBeforeRouteLeave(leave);
async function cancel() {
  if (await leave()) {
    editor.value = undefined;
    dirty.value = false;
  }
}
function merge(row: AdminView) {
  const index = rows.value.findIndex((r) => r.id === row.id);
  if (index === -1) rows.value.unshift(row);
  else rows.value[index] = row;
  delete actions.value[row.id];
}
function saved(row: AdminView) {
  merge(row);
  dirty.value = false;
  editor.value = undefined;
  keyword.value = '';
}
async function publish(row: AdminView, enabled: boolean) {
  if (pending.value.has(row.id)) return;
  const tag = version;
  pending.value.add(row.id);
  delete actions.value[row.id];
  try {
    const saved = await publishView(row, enabled);
    if (tag === version) merge(saved);
  } catch (error) {
    if (tag === version)
      actions.value[row.id] =
        error instanceof Error ? error.message : '操作失败，请重试';
  } finally {
    if (tag === version) pending.value.delete(row.id);
  }
}
</script>
<template>
  <div class="data-query-page">
    <div class="query-page-heading">
      <h1>统计视图</h1>
      <Input
        v-if="!editor && admin"
        v-model:value="keyword"
        class="w-52 max-w-[55%]"
        allow-clear
        placeholder="名称、标识符或主表"
      />
    </div>
    <Alert v-if="!admin" type="warning" message="仅管理员可配置统计视图" />
    <ViewEditor
      v-else-if="editor"
      class="mx-auto max-w-4xl"
      :sources="sources"
      v-bind="editor"
      @dirty="dirty = $event"
      @saved="saved"
      @cancel="cancel"
    />
    <div v-else-if="failed" class="query-panel p-6 text-center">
      加载失败 <Button type="link" @click="load">重试</Button>
    </div>
    <Spin v-else :spinning="loading">
      <div class="grid min-h-44 gap-4 md:grid-cols-2 xl:grid-cols-3">
        <Empty
          v-if="!loading && filtered.length === 0"
          class="col-span-full py-12"
          description="暂无视图"
        />
        <section
          v-for="row in filtered"
          :key="row.id"
          class="query-panel flex flex-col"
        >
          <div class="query-panel-title gap-2">
            <strong class="min-w-0 break-all">{{ row.definition.name }}</strong>
            <Tag
              :color="
                row.published ? (row.changed ? 'orange' : 'green') : 'default'
              "
            >
              {{
                row.published
                  ? row.changed
                    ? '有新草稿'
                    : '已发布'
                  : row.changed
                    ? '草稿'
                    : '已下架'
              }}
            </Tag>
          </div>
          <div class="flex-1 p-4">
            <div class="mb-2 break-all font-mono text-xs text-muted-foreground">
              {{ row.definition.code }}
            </div>
            <div>
              {{ sourceMap.get(row.definition.source)?.name }} ·
              {{
                sourceMap
                  .get(row.definition.source)
                  ?.dates.find((d) => d.code === row.definition.dateField)?.name
              }}
            </div>
            <p class="mt-2 text-sm text-muted-foreground">
              {{ row.definition.fields.map((f) => f.name).join('、') }}
            </p>
            <p
              v-if="actions[row.id]"
              role="alert"
              class="mt-2 text-destructive"
            >
              {{ actions[row.id] }}
            </p>
          </div>
          <div
            class="flex flex-wrap items-center gap-1 border-t border-border p-2"
          >
            <Button
              type="text"
              :disabled="pending.has(row.id)"
              @click="editor = { current: row }"
            >
              编辑
            </Button>
            <Button
              type="text"
              :disabled="pending.has(row.id)"
              @click="editor = { copy: row.definition }"
            >
              <template #icon><IconifyIcon icon="lucide:copy" /></template>复制
            </Button>
            <Popconfirm
              v-if="row.published"
              title="下架后，使用此视图的目标将暂停统计。确认下架？"
              ok-text="下架"
              cancel-text="取消"
              @confirm="publish(row, false)"
            >
              <Button type="text" danger :disabled="pending.has(row.id)">
                下架
              </Button>
            </Popconfirm>
            <Popconfirm
              v-if="!row.published || row.changed"
              title="确认将本版发布给有权限的用户？"
              ok-text="发布"
              cancel-text="取消"
              @confirm="publish(row, true)"
            >
              <Button
                type="primary"
                class="ml-auto"
                :loading="pending.has(row.id)"
              >
                发布
              </Button>
            </Popconfirm>
          </div>
        </section>
      </div>
      <GlobalFloatBtn v-if="!loading" @click="editor = {}" />
    </Spin>
  </div>
</template>
