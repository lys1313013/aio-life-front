<script setup lang="ts">
import type { HouseholdCreateReq, HouseholdItemVO } from '#/api/payload';

import { computed, onMounted, ref, watch } from 'vue';
import {
  onBeforeRouteLeave,
  onBeforeRouteUpdate,
  useRoute,
  useRouter,
} from 'vue-router';

import { getTabKey } from '@vben/stores';

import {
  ArrowLeftOutlined,
  DeleteOutlined,
  EditOutlined,
  ShoppingOutlined,
} from '@ant-design/icons-vue';
import {
  Button,
  DatePicker,
  Empty,
  Form,
  Input,
  InputNumber,
  message,
  Pagination,
  Popconfirm,
  Select,
  Tag,
  TreeSelect,
} from 'ant-design-vue';

import { ATTACHMENT_BIZ_TYPE, uploadFile } from '#/api/core/common';
import {
  createItems,
  deleteItem,
  getItem,
  listItems,
  updateItem,
} from '#/api/core/household';
import { getByDictType } from '#/api/core/userDictType';
import AuthImage from '#/components/AuthImage.vue';
import GlobalFloatBtn from '#/components/global-float-btn/index.vue';
import ImageUpload from '#/components/ImageUpload.vue';
import ItemOrderButton from '#/components/ItemOrderButton.vue';

const statuses = ['未使用', '使用中', '已用完', '已丢弃'].map(
  (label, value) => ({ label, value }),
);
const textFields = [
  ['brand', '品牌'],
  ['spec', '规格'],
  ['location', '存放位置'],
  ['purchasePlace', '购买地点'],
] as const;
const dates = [
  ['purchaseDate', '购买日期'],
  ['expiryDate', '到期日期'],
  ['startDate', '开始使用 / 开封'],
  ['endDate', '结束使用'],
] as const;
interface Category {
  children?: Category[];
  name: string;
  title: string;
  value: string;
}
const types = ref<Category[]>([]);
const typeNames = computed(() => {
  const names = new Map<string, string>();
  for (const root of types.value) {
    names.set(root.value, root.name);
    for (const child of root.children ?? []) names.set(child.value, child.name);
  }
  return names;
});
const keyword = ref('');
const status = ref<number>();
const typeId = ref<string>();
const rows = ref<HouseholdItemVO[]>([]);
const page = ref(1);
const pageSize = 24;
const total = ref(0);
const ready = ref(false);
const loading = ref(false);
const loadingItem = ref(false);
const failed = ref(false);
const route = useRoute();
const router = useRouter();
const listPath = route.path;
const editing = ref<HouseholdItemVO>();
const uploading = ref(false);
const title = computed(() => (editing.value ? '编辑' : '新增'));
type ItemForm = {
  [K in keyof HouseholdCreateReq]: Exclude<HouseholdCreateReq[K], null>;
};
const form = ref<ItemForm>();
const saving = ref(false);
const busy = computed(() => saving.value || uploading.value);
const deleting = ref(new Set<string>());
let revision = 0;
let requested = 1;
function typeName(item: HouseholdItemVO) {
  // 停用分类可能只在用品响应中保留「一级 / 二级」路径。
  return (
    typeNames.value.get(item.typeId ?? '') ||
    item.typeName?.replace(/^.*? \/ /, '')
  );
}
const options = computed(() => {
  const item = editing.value;
  return item?.typeId && !typeNames.value.has(item.typeId)
    ? [
        ...types.value,
        {
          value: item.typeId,
          name: typeName(item) || '已停用',
          title: item.typeName || '已停用',
          disabled: true,
        },
      ]
    : types.value;
});
const appliedKeyword = ref('');
function fetchPage(next: number, search = appliedKeyword.value) {
  return listItems({
    keyword: search || undefined,
    page: next,
    pageSize,
    status: status.value,
    typeId: typeId.value,
  });
}
async function load(next = 1) {
  const request = ++revision;
  requested = next;
  loading.value = true;
  failed.value = false;
  try {
    const search = keyword.value.trim();
    const [data, dict] = await Promise.all([
      fetchPage(next, search),
      ready.value ? undefined : getByDictType('household_type'),
    ]);
    if (request !== revision) return;
    if (dict) {
      const all = dict.dictDetailList;
      types.value = all
        .filter((t) => !t.parentId)
        .map((root) => ({
          name: root.dictLabel,
          title: root.dictLabel,
          value: root.id,
          children: all
            .filter((t) => t.parentId === root.id)
            .map((t) => ({
              name: t.dictLabel,
              title: `${root.dictLabel} / ${t.dictLabel}`,
              value: t.id,
            })),
        }));
    }
    appliedKeyword.value = search;
    page.value = next;
    rows.value = data.items;
    total.value =
      data.total ??
      (next - 1) * pageSize +
        data.items.length +
        (data.items.length > 0 ? 1 : 0);
    ready.value = true;
  } catch {
    if (request === revision) failed.value = true;
  } finally {
    if (request === revision) loading.value = false;
  }
}
onMounted(() => load());
function open(item?: HouseholdItemVO) {
  if (
    !ready.value ||
    busy.value ||
    (item && (!item.id || deleting.value.has(item.id)))
  )
    return;
  void router.push({
    path: listPath,
    query: {
      ...route.query,
      pageKey: getTabKey(route),
      edit: item?.id ?? 'new',
    },
    state: { householdList: route.fullPath },
  });
}
function back() {
  if (busy.value) return;
  if (window.history.state?.householdList) {
    router.back();
  } else {
    void router.replace({ path: listPath });
  }
}
onBeforeRouteUpdate(() => !busy.value);
onBeforeRouteLeave(() => !busy.value);
watch(
  [() => route.query.edit, ready],
  async ([target, loaded], _, onCleanup) => {
    if (route.path !== listPath || !loaded) return;
    form.value = undefined;
    editing.value = undefined;
    if (!target) return;
    let item = rows.value.find((row) => row.id === target);
    if (target !== 'new' && !item) {
      if (typeof target !== 'string' || !/^\d{1,19}$/.test(target)) {
        message.warning('生活用品编号无效');
        back();
        return;
      }
      // 从插件打开的记录可能不在当前页，切换记录后忽略旧请求。
      let stale = false;
      loadingItem.value = true;
      onCleanup(() => {
        stale = true;
        loadingItem.value = false;
      });
      try {
        item = await getItem(target);
      } catch {
        if (!stale && route.path === listPath) back();
        return;
      } finally {
        if (!stale) loadingItem.value = false;
      }
      if (stale || route.path !== listPath) return;
      if (item?.id !== target) {
        message.warning('未找到对应的生活用品');
        back();
        return;
      }
    }
    editing.value = item;
    form.value = item
      ? {
          ...Object.fromEntries(
            Object.entries(item).filter(([, value]) => value != null),
          ),
          name: item.name ?? '',
          status: item.status ?? 0,
        }
      : { name: '', quantity: 1, status: 0, typeId: typeId.value };
  },
);
async function upload(file: File) {
  uploading.value = true;
  try {
    return await uploadFile(file, ATTACHMENT_BIZ_TYPE.HOUSEHOLD_ITEM);
  } finally {
    uploading.value = false;
  }
}
async function save() {
  const data = form.value;
  if (!data || busy.value) return;
  if (!data.name.trim()) {
    message.warning('请填写用品名称');
    return;
  }
  const id = editing.value?.id;
  saving.value = true;
  try {
    const saved = id ? [await updateItem(id, data)] : await createItems(data);
    saving.value = false;
    back();
    if (
      loading.value ||
      failed.value ||
      status.value !== undefined ||
      keyword.value ||
      typeId.value ||
      (!id && page.value !== 1)
    ) {
      await load(id ? requested : 1);
    } else if (id) {
      rows.value = rows.value.map((row) => (row.id === id ? saved[0]! : row));
    } else {
      rows.value = [...saved, ...rows.value].slice(0, pageSize);
      total.value += saved.length;
    }
  } catch {
    /* 请求客户端已提示，保留编辑内容。 */
  } finally {
    saving.value = false;
  }
}
async function remove(id: string) {
  if (deleting.value.has(id)) return;
  deleting.value.add(id);
  try {
    await deleteItem(id);
    if (loading.value || failed.value) {
      await load(requested);
      return;
    }
    if (!rows.value.some((item) => item.id === id)) return;
    rows.value = rows.value.filter((item) => item.id !== id);
    total.value--;
    if (rows.value.length === 0 && page.value > 1) await load(page.value - 1);
    else if (total.value >= page.value * pageSize) await load(page.value);
  } finally {
    deleting.value.delete(id);
  }
}
</script>
<template>
  <div>
    <section
      v-show="!form"
      class="household-page space-y-4 overflow-y-auto p-4"
    >
      <div class="flex flex-wrap gap-3 rounded-xl bg-card p-4">
        <Input.Search
          v-model:value="keyword"
          class="min-w-44 flex-1"
          placeholder="搜索名称、品牌、规格或位置"
          allow-clear
          @search="load()"
        />
        <TreeSelect
          v-model:value="typeId"
          class="min-w-44 flex-1"
          allow-clear
          show-search
          tree-node-filter-prop="title"
          tree-node-label-prop="name"
          placeholder="全部分类"
          :tree-data="types"
          @change="load()"
        />
        <Select
          v-model:value="status"
          class="min-w-28"
          allow-clear
          placeholder="全部状态"
          :options="statuses"
          @change="load()"
        />
        <ItemOrderButton
          label="生活用品"
          resource="/household/items"
          :items="rows"
          :disabled="loading || failed || busy || deleting.size > 0"
          :page="page"
          :page-size="pageSize"
          :total="total"
          :load-page="fetchPage"
          @ordered="rows = $event"
        >
          <template #default="{ row }">
            {{
              [row.brand, row.spec, row.location].filter(Boolean).join(' · ')
            }}
          </template>
        </ItemOrderButton>
      </div>
      <div v-if="failed" class="text-center">
        <Button @click="load(requested)">加载失败，重试</Button>
      </div>
      <div
        v-if="(!ready && loading) || loadingItem"
        class="items-grid"
        aria-label="正在加载生活用品"
      >
        <div
          v-for="n in 6"
          :key="n"
          class="min-h-36 animate-pulse rounded-xl bg-card p-4"
        >
          <div class="h-20 w-20 rounded-lg bg-muted"></div>
        </div>
      </div>
      <Empty
        v-else-if="ready && rows.length === 0"
        description="暂无生活用品"
      />
      <div v-else class="items-grid" :aria-busy="loading">
        <article
          v-for="item in rows"
          :key="item.id!"
          class="flex min-h-36 gap-3 rounded-xl bg-card p-4"
        >
          <AuthImage
            v-if="item.fileId"
            :file-id="item.fileId"
            class="size-20 shrink-0 rounded-lg object-cover"
            :alt="item.name"
          />
          <div
            v-else
            class="flex size-20 shrink-0 items-center justify-center rounded-lg bg-muted text-2xl text-muted-foreground"
          >
            <ShoppingOutlined />
          </div>
          <div class="min-w-0 flex-1 space-y-1 break-words">
            <div class="flex items-start justify-between gap-2">
              <strong>{{ item.name }}</strong
              ><Tag
                :color="item.status === 1 ? 'green' : undefined"
                class="m-0"
              >
                {{ statuses[item.status!]?.label }}
              </Tag>
            </div>
            <div class="text-xs text-muted-foreground">
              {{
                [
                  typeName(item) || '未分类',
                  item.brand,
                  item.spec,
                  item.location,
                ]
                  .filter(Boolean)
                  .join(' · ')
              }}
            </div>
            <div
              v-if="item.status! < 2 && item.effectiveExpiryDate"
              class="text-xs"
            >
              到期 {{ item.effectiveExpiryDate }}
            </div>
            <div
              v-if="item.status === 1 && item.replacementDate"
              class="text-xs"
            >
              建议更换 {{ item.replacementDate }}
            </div>
            <div class="flex items-center">
              <span class="mr-auto">{{
                item.purchasePrice == null ? '' : `¥${item.purchasePrice}`
              }}</span>
              <Button
                type="text"
                :aria-label="`编辑${item.name}`"
                :disabled="deleting.has(item.id!)"
                @click="open(item)"
              >
                <EditOutlined />
              </Button>
              <Popconfirm
                :title="`删除「${item.name}」？`"
                @confirm="remove(item.id!)"
              >
                <Button
                  type="text"
                  danger
                  :loading="deleting.has(item.id!)"
                  :aria-label="`删除${item.name}`"
                >
                  <DeleteOutlined />
                </Button>
              </Popconfirm>
            </div>
          </div>
        </article>
      </div>
      <Pagination
        v-if="total > pageSize"
        :current="page"
        :page-size="pageSize"
        :total="total"
        :show-size-changer="false"
        @change="load"
      />
      <GlobalFloatBtn v-if="ready && !form && !loadingItem" @click="open()" />
    </section>
    <section
      v-if="form"
      class="household-page flex flex-col"
      :aria-label="title"
    >
      <div
        class="mx-auto flex min-h-0 w-full max-w-5xl flex-1 flex-col bg-card sm:my-4 sm:rounded-xl"
      >
        <header class="flex shrink-0 items-center gap-2 px-3 py-3">
          <Button type="text" aria-label="返回" :disabled="busy" @click="back">
            <ArrowLeftOutlined />
          </Button>
          <h1 class="m-0 text-lg font-semibold">{{ title }}</h1>
        </header>
        <Form
          layout="vertical"
          class="grid min-h-0 flex-1 grid-cols-1 content-start gap-x-5 overflow-y-auto px-5 md:grid-cols-2 xl:grid-cols-3"
          :disabled="saving"
        >
          <Form.Item required label="名称">
            <Input v-model:value="form.name" :maxlength="100" />
          </Form.Item>
          <Form.Item label="分类">
            <TreeSelect
              v-model:value="form.typeId"
              allow-clear
              show-search
              tree-node-filter-prop="title"
              tree-node-label-prop="name"
              :tree-data="options"
              placeholder="未分类"
            />
          </Form.Item>
          <Form.Item label="状态">
            <Select v-model:value="form.status" :options="statuses" />
          </Form.Item>
          <Form.Item v-if="!editing" label="数量">
            <InputNumber
              v-model:value="form.quantity"
              class="w-full"
              :min="1"
              :max="100"
              :precision="0"
            />
          </Form.Item>
          <Form.Item
            v-for="[key, label] in textFields"
            :key="key"
            :label="label"
          >
            <Input
              v-model:value="form[key]"
              :maxlength="key === 'spec' || key === 'purchasePlace' ? 255 : 100"
              :placeholder="key === 'spec' ? '容量、色号等' : undefined"
            />
          </Form.Item>
          <Form.Item label="购买单价（元）">
            <InputNumber
              v-model:value="form.purchasePrice"
              class="w-full"
              :min="0"
              :precision="2"
            />
          </Form.Item>
          <Form.Item v-for="[key, label] in dates" :key="key" :label="label">
            <DatePicker
              v-model:value="form[key]"
              class="w-full"
              value-format="YYYY-MM-DD"
            />
          </Form.Item>
          <Form.Item label="开封有效期（月）">
            <InputNumber
              v-model:value="form.afterOpenMonths"
              class="w-full"
              :min="1"
              :max="1200"
              :precision="0"
            />
          </Form.Item>
          <Form.Item label="更换周期（天）">
            <InputNumber
              v-model:value="form.replacementDays"
              class="w-full"
              :min="1"
              :max="36525"
              :precision="0"
            />
          </Form.Item>
          <Form.Item label="图片">
            <ImageUpload v-model:file-id="form.fileId" :upload-fn="upload" />
          </Form.Item>
          <Form.Item label="备注" class="md:col-span-full xl:col-span-2">
            <Input.TextArea
              v-model:value="form.remark"
              :maxlength="500"
              :rows="3"
            />
          </Form.Item>
        </Form>
        <footer class="flex shrink-0 justify-end gap-3 px-5 py-3">
          <Button :disabled="busy" @click="back">取消</Button>
          <Button
            type="primary"
            :disabled="uploading"
            :loading="saving"
            @click="save"
          >
            保存
          </Button>
        </footer>
      </div>
    </section>
  </div>
</template>
<style scoped>
.household-page {
  height: var(--vben-content-height, calc(100dvh - 90px));
}

.items-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 335px), 1fr));
  gap: 16px;
}
</style>
