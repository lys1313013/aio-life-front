<script setup lang="ts">
import type { Preset } from '#/api/system/wardrobe-categories';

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
  InputNumber,
  Popconfirm,
  Select,
} from 'ant-design-vue';

import {
  deletePreset,
  listPresets,
  savePreset,
} from '#/api/system/wardrobe-categories';
import { AppModal } from '#/components/app-modal';
import GlobalFloatBtn from '#/components/global-float-btn/index.vue';
import CategoryArt from '#/views/wardrobe/categories/CategoryArt.vue';

defineOptions({ name: 'WardrobeCategoryAdmin' });

const user = useUserStore();
const admin = computed(() => user.userInfo?.roles?.includes('admin'));
const rows = ref<Preset[]>([]);
const loaded = ref(false);
const loading = ref(false);
const failed = ref(false);
const deleting = ref(new Set<string>());
const editor = ref(false);
const saving = ref(false);
const error = ref('');
const draft = ref({ id: '', name: '', parentId: '', sortOrder: 0, icon: '' });
const icons = [
  { label: '无', value: '' },
  { label: '衣物', value: 'ant-design:skin-outlined' },
  { label: '上衣', value: 'mdi:tshirt-crew' },
  { label: '鞋子', value: 'mdi:shoe-sneaker' },
  { label: '眼镜', value: 'solar:glasses-line-duotone' },
  { label: '手表', value: 'solar:watch-round-line-duotone' },
];
const iconOptions = computed(() => {
  const current = draft.value.icon;
  return current && !icons.some((icon) => icon.value === current)
    ? [...icons, { label: current, value: current }]
    : icons;
});
const ordered = computed(() =>
  [...rows.value].sort(
    (a, b) =>
      a.sortOrder - b.sortOrder ||
      a.id.length - b.id.length ||
      a.id.localeCompare(b.id),
  ),
);
const roots = computed(() => ordered.value.filter((row) => !row.parentId));
const tree = computed(() => {
  const children = new Map<string, Preset[]>();
  for (const row of ordered.value) {
    if (!row.parentId) continue;
    const group = children.get(row.parentId) ?? [];
    group.push(row);
    children.set(row.parentId, group);
  }
  return roots.value.flatMap((row) => [row, ...(children.get(row.id) ?? [])]);
});
const parents = computed(() => [
  { label: '无', value: '' },
  ...roots.value
    .filter((row) => row.id !== draft.value.id && !deleting.value.has(row.id))
    .map((row) => ({ label: row.name, value: row.id })),
]);
const hasChildren = computed(() =>
  rows.value.some((row) => row.parentId === draft.value.id),
);
let revision = 0;
let session = 0;

async function load() {
  if (!admin.value || loading.value) return;
  const version = ++revision;
  loading.value = true;
  failed.value = false;
  try {
    const data = await listPresets();
    if (version !== revision) return;
    rows.value = data;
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

function open(row?: Preset, parentId = '') {
  if (!admin.value || !loaded.value || (row && deleting.value.has(row.id)))
    return;
  draft.value = {
    id: row?.id ?? '',
    name: row?.name ?? '',
    icon: row?.icon ?? '',
    parentId: row?.parentId ?? parentId,
    sortOrder: row?.sortOrder ?? 0,
  };
  error.value = '';
  editor.value = true;
}
async function save() {
  if (!admin.value || saving.value || !editor.value) return;
  const { id, name, icon, parentId, sortOrder } = draft.value;
  if (!name.trim()) {
    error.value = '请输入分类名称';
    return;
  }
  if (!Number.isInteger(sortOrder)) {
    error.value = '请输入整数排序值';
    return;
  }
  if (parentId && !parents.value.some((p) => p.value === parentId)) {
    error.value = '请重新选择父分类';
    return;
  }
  const owner = session;
  saving.value = true;
  error.value = '';
  try {
    const saved = await savePreset(
      {
        name: name.trim(),
        icon: icon || null,
        parentId: parentId || null,
        sortOrder,
      },
      id,
    );
    if (owner !== session) return;
    invalidateRead();
    rows.value = [...rows.value.filter((row) => row.id !== saved.id), saved];
    editor.value = false;
  } catch {
    // 请求客户端提示错误，保留输入供重试。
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
    await deletePreset(id);
    if (owner !== session) return;
    invalidateRead();
    rows.value = rows.value.filter((row) => row.id !== id);
  } catch {
    // 请求客户端提示错误，保留原行。
  } finally {
    if (owner === session) deleting.value.delete(id);
  }
}
</script>

<template>
  <div class="mx-auto max-w-4xl p-3 pb-24 md:p-5 md:pb-24">
    <Alert v-if="!admin" type="error" message="仅管理员可管理衣橱公共分类" />
    <section v-else class="rounded-xl bg-card p-4 text-card-foreground">
      <header class="mb-2 flex items-center justify-between">
        <h2 class="text-base font-semibold">衣橱公共分类</h2>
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
      <div v-if="!loaded && loading" role="status" aria-label="加载中">
        <div v-for="i in 12" :key="i" class="flex h-12 items-center gap-3">
          <span class="size-8 animate-pulse rounded bg-muted"></span>
          <span class="h-4 w-28 animate-pulse rounded bg-muted"></span>
        </div>
      </div>
      <div
        v-else-if="!loaded && failed"
        class="grid h-[36rem] place-items-center"
      >
        分类加载失败，请点击右上角重试
      </div>
      <Empty v-else-if="tree.length === 0" description="暂无公共分类" />
      <ul v-else>
        <li
          v-for="row in tree"
          :key="row.id"
          class="flex min-h-12 items-center gap-2"
          :class="
            row.parentId ? 'pl-6' : 'rounded-lg bg-muted/50 pl-2 font-medium'
          "
        >
          <CategoryArt
            v-if="row.icon"
            :row="{ ...row, preset: true }"
            :class="row.parentId ? 'size-8' : 'size-10'"
          />
          <span class="min-w-0 flex-1 break-all">{{ row.name }}</span>
          <span
            class="text-xs tabular-nums text-muted-foreground"
            :aria-label="`排序 ${row.sortOrder}`"
            >{{ row.sortOrder }}</span
          >
          <div class="flex shrink-0 items-center">
            <Button
              v-if="!row.parentId"
              type="text"
              :disabled="deleting.has(row.id)"
              :aria-label="`为${row.name}新增子分类`"
              @click="open(undefined, row.id)"
            >
              <template #icon>
                <IconifyIcon class="text-lg" icon="mdi:plus" />
              </template>
            </Button>
            <Button
              type="text"
              :disabled="deleting.has(row.id)"
              :aria-label="`编辑${row.name}`"
              @click="open(row)"
            >
              <template #icon>
                <IconifyIcon class="text-lg" icon="mdi:pencil-outline" />
              </template>
            </Button>
            <Popconfirm
              :title="`删除公共分类「${row.name}」？所有用户将无法再选择它。`"
              ok-text="删除"
              cancel-text="取消"
              placement="topRight"
              :disabled="deleting.has(row.id)"
              @confirm="remove(row.id)"
            >
              <Button
                type="text"
                danger
                :aria-label="`删除${row.name}`"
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
        aria-label="新增公共分类"
        @click="open()"
      />
    </section>
    <AppModal
      :open="editor"
      :title="draft.id ? '编辑公共分类' : '新增公共分类'"
      :width="460"
      centered
      :confirm-loading="saving"
      @cancel="!saving && (editor = false)"
      @ok="save"
    >
      <Form layout="vertical" :model="draft" :disabled="saving">
        <FormItem label="名称" required name="name">
          <Input v-model:value="draft.name" :maxlength="50" />
        </FormItem>
        <FormItem label="父分类" name="parentId">
          <Select
            v-model:value="draft.parentId"
            :disabled="saving || hasChildren"
            :options="parents"
          />
        </FormItem>
        <div class="grid grid-cols-2 gap-3">
          <FormItem label="图标" name="icon">
            <div class="flex items-center gap-2">
              <CategoryArt
                v-if="draft.icon"
                :row="{ ...draft, preset: true }"
                class="size-8"
              />
              <Select
                v-model:value="draft.icon"
                class="min-w-0 flex-1"
                :options="iconOptions"
              />
            </div>
          </FormItem>
          <FormItem label="排序" name="sortOrder">
            <InputNumber
              v-model:value="draft.sortOrder"
              class="!w-full"
              :min="-2147483648"
              :max="2147483647"
              :precision="0"
            />
          </FormItem>
        </div>
        <p v-if="error" role="alert" class="text-destructive">{{ error }}</p>
        <p class="text-sm text-muted-foreground">保存后对所有用户生效。</p>
      </Form>
    </AppModal>
  </div>
</template>
