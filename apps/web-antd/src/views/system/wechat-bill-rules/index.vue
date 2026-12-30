<script setup lang="ts">
import type { Rule } from '#/api/system/wechat-bill-rules';

import { computed, onBeforeUnmount, ref, watch } from 'vue';

import { IconifyIcon } from '@vben/icons';
import { useUserStore } from '@vben/stores';

import {
  Alert,
  Button,
  Empty,
  Form,
  FormItem,
  Input,
  Popconfirm,
  Select,
} from 'ant-design-vue';

import {
  deleteRule,
  getRuleSettings,
  saveRule,
} from '#/api/system/wechat-bill-rules';
import { AppModal } from '#/components/app-modal';
import GlobalFloatBtn from '#/components/global-float-btn/index.vue';

defineOptions({ name: 'WechatBillRules' });

const user = useUserStore();
const admin = computed(() => user.userInfo?.roles?.includes('admin'));
const rows = ref<Rule[]>([]);
const types = ref<Awaited<ReturnType<typeof getRuleSettings>>['types']>([]);
const labels = computed(
  () =>
    new Map(
      types.value.map((type) => [
        type.value,
        type.label + (type.disabled ? '（已停用）' : ''),
      ]),
    ),
);
const options = computed(() => types.value.filter((type) => !type.disabled));
const search = ref('');
function describe(row: Rule) {
  return [
    row.keyword,
    row.goodsKeyword && `商品说明「${row.goodsKeyword}」`,
    row.transactionTypeKeyword && `交易类型「${row.transactionTypeKeyword}」`,
  ]
    .filter(Boolean)
    .join(' · ');
}

function compareRules(a: Rule, b: Rule) {
  const left = [a.keyword, a.goodsKeyword, a.transactionTypeKeyword];
  const right = [b.keyword, b.goodsKeyword, b.transactionTypeKeyword];
  return (
    right.filter(Boolean).length - left.filter(Boolean).length ||
    Array.from(right.join('')).length - Array.from(left.join('')).length ||
    a.id.length - b.id.length ||
    a.id.localeCompare(b.id)
  );
}
const visible = computed(() =>
  rows.value.filter(
    (row) =>
      describe(row).includes(search.value.trim()) ||
      labels.value.get(row.expenseTypeId)?.includes(search.value.trim()),
  ),
);
const loaded = ref(false);
const loading = ref(false);
const failed = ref(false);
const deleting = ref(new Set<string>());
const editor = ref(false);
const saving = ref(false);
const error = ref('');
const draft = ref<Omit<Rule, 'expenseTypeId'> & { expenseTypeId?: string }>({
  id: '',
  keyword: '',
  goodsKeyword: '',
  transactionTypeKeyword: '',
});
let revision = 0;
let session = 0;

async function load() {
  if (!admin.value || loading.value) return;
  const version = ++revision;
  loading.value = true;
  failed.value = false;
  try {
    const data = await getRuleSettings();
    if (version !== revision) return;
    rows.value = data.rules;
    types.value = data.types;
    loaded.value = true;
  } catch {
    if (version === revision) failed.value = true;
  } finally {
    if (version === revision) loading.value = false;
  }
}
function invalidateRead() {
  revision++;
  loading.value = false;
}
watch(
  [admin, () => user.userInfo?.userId],
  () => {
    session++;
    invalidateRead();
    rows.value = [];
    types.value = [];
    search.value = '';
    loaded.value = editor.value = saving.value = false;
    deleting.value.clear();
    void load();
  },
  { immediate: true },
);
onBeforeUnmount(() => {
  session++;
  invalidateRead();
});

function open(row?: Rule) {
  if (!loaded.value || !admin.value || (row && deleting.value.has(row.id)))
    return;
  draft.value = {
    id: row?.id ?? '',
    keyword: row?.keyword ?? '',
    goodsKeyword: row?.goodsKeyword ?? '',
    transactionTypeKeyword: row?.transactionTypeKeyword ?? '',
    expenseTypeId: options.value.find(
      (type) => type.value === row?.expenseTypeId,
    )?.value,
  };
  error.value = '';
  editor.value = true;
}
async function save() {
  if (!admin.value || saving.value || !editor.value) return;
  const { id, expenseTypeId } = draft.value;
  const keyword = draft.value.keyword.trim();
  const goodsKeyword = draft.value.goodsKeyword.trim();
  const transactionTypeKeyword = draft.value.transactionTypeKeyword.trim();
  const conditions = [keyword, goodsKeyword, transactionTypeKeyword];
  if (
    !conditions.some(Boolean) ||
    conditions.some((value) => value.length > 100)
  ) {
    error.value = '请至少填写一个匹配条件，每项不超过100字';
    return;
  }
  if (
    !expenseTypeId ||
    !options.value.some((type) => type.value === expenseTypeId)
  ) {
    error.value = '请选择公共支出类型';
    return;
  }
  const owner = session;
  saving.value = true;
  error.value = '';
  try {
    const saved = await saveRule(
      { keyword, goodsKeyword, transactionTypeKeyword, expenseTypeId },
      id,
    );
    if (owner !== session) return;
    invalidateRead();
    rows.value = [
      ...rows.value.filter((row) => row.id !== saved.id),
      saved,
    ].sort(compareRules);
    editor.value = false;
  } catch {
    // 请求客户端已提示，保留草稿。
  } finally {
    if (owner === session) saving.value = false;
  }
}
async function remove(id: string) {
  if (
    !admin.value ||
    deleting.value.has(id) ||
    (editor.value && draft.value.id === id)
  )
    return;
  const owner = session;
  deleting.value.add(id);
  try {
    await deleteRule(id);
    if (owner !== session) return;
    invalidateRead();
    rows.value = rows.value.filter((row) => row.id !== id);
  } catch {
    // 请求客户端已提示，保留原行。
  } finally {
    if (owner === session) deleting.value.delete(id);
  }
}
</script>

<template>
  <div class="mx-auto max-w-3xl p-3 pb-24 md:p-5 md:pb-24">
    <Alert v-if="!admin" type="error" message="仅管理员可管理微信账单分类" />
    <section v-else class="rounded-xl bg-card p-4 text-card-foreground">
      <header class="flex items-center justify-between">
        <h2 class="text-base font-semibold">微信账单分类</h2>
        <Button
          type="text"
          :loading="loading"
          :aria-label="failed ? '重试' : '刷新'"
          @click="load"
        >
          <template #icon>
            <IconifyIcon icon="mdi:refresh" class="text-lg" />
          </template>
        </Button>
      </header>
      <p class="mb-3 text-sm text-muted-foreground">
        所有用户共用。已填条件须同时命中，优先匹配条件多、关键词总长度长的规则。
      </p>
      <Input
        v-model:value="search"
        allow-clear
        aria-label="搜索规则"
        placeholder="搜索关键词或支出类型"
        class="mb-3"
      />
      <div v-if="!loaded && loading" role="status" aria-label="加载中">
        <div v-for="i in 6" :key="i" class="flex h-14 items-center gap-4">
          <span class="h-4 w-1/3 animate-pulse rounded bg-muted"></span>
          <span class="h-4 w-1/4 animate-pulse rounded bg-muted"></span>
        </div>
      </div>
      <Empty v-else-if="!loaded" description="加载失败，请点击右上角重试" />
      <Empty
        v-else-if="visible.length === 0"
        :description="search.trim() ? '未找到匹配的规则' : '暂无规则'"
      />
      <ul v-else>
        <li
          v-for="row in visible"
          :key="row.id"
          class="flex min-h-14 items-center gap-2 py-1"
        >
          <span class="min-w-0 flex-1 break-all font-medium">{{
            describe(row)
          }}</span>
          <IconifyIcon
            icon="mdi:arrow-right"
            class="shrink-0 text-muted-foreground"
          />
          <span class="min-w-0 flex-1 break-all text-muted-foreground">{{
            labels.get(row.expenseTypeId) || '类型不可用'
          }}</span>
          <div class="flex shrink-0">
            <Button
              type="text"
              :disabled="deleting.has(row.id)"
              :aria-label="`编辑${describe(row)}`"
              @click="open(row)"
            >
              <template #icon>
                <IconifyIcon class="text-lg" icon="mdi:pencil-outline" />
              </template>
            </Button>
            <Popconfirm
              :title="`删除「${describe(
                row,
              )}」？所有用户下次导入时不再应用此规则。`"
              ok-text="删除"
              cancel-text="取消"
              placement="topRight"
              :disabled="deleting.has(row.id)"
              @confirm="remove(row.id)"
            >
              <Button
                type="text"
                danger
                :aria-label="`删除${describe(row)}`"
                :loading="deleting.has(row.id)"
              >
                <template #icon>
                  <IconifyIcon class="text-lg" icon="mdi:delete-outline" />
                </template>
              </Button>
            </Popconfirm>
          </div>
        </li>
      </ul>
      <GlobalFloatBtn
        v-if="loaded && !editor"
        aria-label="新增规则"
        @click="open()"
      />
    </section>
    <AppModal
      :open="editor"
      :title="draft.id ? '编辑' : '新增'"
      :width="420"
      centered
      :confirm-loading="saving"
      @cancel="!saving && (editor = false)"
      @ok="save"
    >
      <Form layout="vertical" :model="draft" :disabled="saving">
        <FormItem label="交易对方关键词" name="keyword">
          <Input
            v-model:value="draft.keyword"
            :maxlength="100"
            placeholder="例如美团"
          />
        </FormItem>
        <FormItem label="商品说明关键词" name="goodsKeyword">
          <Input
            v-model:value="draft.goodsKeyword"
            :maxlength="100"
            placeholder="例如单车"
          />
        </FormItem>
        <FormItem
          label="交易类型关键词"
          name="transactionTypeKeyword"
          extra="至少填写一项，每项按包含匹配，留空不限。"
        >
          <Input
            v-model:value="draft.transactionTypeKeyword"
            :maxlength="100"
            placeholder="例如商户消费"
          />
        </FormItem>
        <FormItem label="公共支出类型" required name="expenseTypeId">
          <Select
            v-model:value="draft.expenseTypeId"
            show-search
            option-filter-prop="label"
            :options="options"
            placeholder="请选择"
          />
        </FormItem>
        <Alert
          v-if="options.length === 0"
          type="warning"
          message="请先在「分类管理（管理员）→ 支出分类」中启用公共支出类型"
        />
        <Alert v-else-if="error" type="error" :message="error" />
      </Form>
    </AppModal>
  </div>
</template>
