<script setup lang="ts">
import type { ExpenseTag, UserTag } from '#/api/core/expense-tag';
import type { UserTagCreateReq, UserTagUpdateReq } from '#/api/payload';
import { computed, ref, watch } from 'vue';
import { IconPicker } from '@vben/common-ui';
import { useAccessStore } from '@vben/stores';
import {
  ArrowDownOutlined,
  ArrowUpOutlined,
  CloseOutlined,
  DeleteOutlined,
  EditOutlined,
  PlusOutlined,
  ReloadOutlined,
  SettingOutlined,
} from '@ant-design/icons-vue';
import {
  Button,
  Empty,
  Input,
  Popconfirm,
  Radio,
  Select,
  Spin,
  Switch,
} from 'ant-design-vue';
import {
  createTag,
  orderTags,
  removeTag,
  tagSummary,
  updateTag,
} from '#/api/core/expense-tag';
import { AppModal } from '#/components/app-modal';
import ExpenseTagPills from './ExpenseTagPills.vue';
import { notifyTag } from './expense-tag-events';
import { useExpenseTags } from './use-expense-tags';

const props = defineProps<{ original: ExpenseTag[] }>();
const selected = defineModel<string[]>({ required: true });
const opened = defineModel<boolean>('opened', { required: true });
const access = useAccessStore();
const { catalog, loading, failed, ready, load, labels, pending } =
  useExpenseTags((tag, removed) => {
    if (
      removed ||
      (!tag.isEnabled && !props.original.some((t) => t.id === tag.id))
    )
      selected.value = selected.value.filter((id) => id !== tag.id);
  });
const choices = computed(() => [
  ...catalog.value
    .filter((t) => t.isEnabled || selected.value.includes(t.id))
    .map((t) => ({
      value: t.id,
      label: t.name + (t.isEnabled ? '' : '（已停用）'),
    })),
  ...labels(props.original.filter((t) => selected.value.includes(t.id))),
]);
const keyword = ref('');
const visible = computed(() =>
  catalog.value.filter((t) => t.name.includes(keyword.value.trim())),
);
const counts = ref(new Map<string, number>());
const counting = ref(false);
const editing = ref<UserTagCreateReq>();
const editingTag = ref<UserTag>();
const saving = ref(false),
  ordering = ref(false),
  countError = ref(false);
let countRevision = 0;
async function usage() {
  const current = ++countRevision;
  counting.value = true;
  countError.value = false;
  try {
    const rows = await tagSummary();
    if (current === countRevision)
      counts.value = new Map(
        rows.map((row) => [row.tagId!, row.expenseCount!]),
      );
  } catch {
    if (current === countRevision) countError.value = true;
  } finally {
    if (current === countRevision) counting.value = false;
  }
}
watch(opened, (value) => {
  editing.value = undefined;
  keyword.value = '';
  if (value) {
    void load();
    void usage();
  } else countRevision++;
});
watch(
  () => access.accessToken,
  () => {
    opened.value = false;
    counts.value.clear();
  },
);
function edit(tag?: UserTag) {
  editingTag.value = tag;
  editing.value = tag
    ? {
        name: tag.name,
        scope: tag.scope,
        bizTypes: [...tag.bizTypes],
        color: tag.color,
        icon: tag.icon,
        remark: tag.remark,
        isEnabled: tag.isEnabled,
      }
    : {
        name: '',
        scope: 'SELECTED',
        bizTypes: ['expense'],
        color: '#1677ff',
        icon: null,
        remark: null,
        isEnabled: 1,
      };
}
async function save() {
  const draft = editing.value;
  if (!draft?.name.trim() || saving.value) return;
  const before = editingTag.value;
  const token = access.accessToken;
  saving.value = true;
  try {
    const data = {
      ...draft,
      name: draft.name.trim(),
      remark: draft.remark?.trim() || null,
      bizTypes: draft.scope === 'GLOBAL' ? [] : ['expense'],
    };
    let saved: UserTag;
    if (before) {
      const patch: UserTagUpdateReq = {};
      if (before.name !== data.name) patch.name = data.name;
      if (before.color !== data.color) patch.color = data.color;
      if (before.icon !== data.icon) patch.icon = data.icon;
      if (before.remark !== data.remark) patch.remark = data.remark;
      if (before.isEnabled !== data.isEnabled) patch.isEnabled = data.isEnabled;
      if (before.scope !== data.scope) {
        patch.scope = data.scope;
        patch.bizTypes = data.bizTypes;
      }
      saved = Object.keys(patch).length
        ? await updateTag(before.id, patch)
        : before;
    } else saved = await createTag(data);
    if (token !== access.accessToken) return;
    notifyTag(saved);
    editing.value = undefined;
    if (!before && saved.isEnabled) {
      selected.value = [...selected.value, saved.id];
      opened.value = false;
    }
  } catch {
    // 请求客户端已经提示错误，保留当前草稿。
  } finally {
    saving.value = false;
  }
}
async function toggle(tag: UserTag) {
  if (pending.value.has(tag.id)) return;
  const token = access.accessToken;
  const before = tag.isEnabled;
  pending.value.add(tag.id);
  tag.isEnabled = 1 - before;
  try {
    const saved = await updateTag(tag.id, { isEnabled: tag.isEnabled });
    if (token === access.accessToken) notifyTag(saved);
  } catch {
    tag.isEnabled = before;
  } finally {
    pending.value.delete(tag.id);
  }
}
async function remove(tag: UserTag) {
  const token = access.accessToken;
  pending.value.add(tag.id);
  try {
    await removeTag(tag.id);
    if (token === access.accessToken) notifyTag(tag, true);
  } catch {
    // 删除失败保持原关联及当前列表。
  } finally {
    pending.value.delete(tag.id);
  }
}
async function move(index: number, offset: number) {
  if (ordering.value || loading.value) return;
  const token = access.accessToken;
  const ids = catalog.value.map((t) => t.id);
  ids.splice(index + offset, 0, ids.splice(index, 1)[0]!);
  ordering.value = true;
  try {
    const sorted = await orderTags(ids);
    if (token === access.accessToken) {
      const positions = new Map(sorted.map((t) => [t.id, t.sortOrder]));
      for (const item of catalog.value)
        item.sortOrder = positions.get(item.id) ?? item.sortOrder;
      catalog.value.sort((a, b) => a.sortOrder - b.sortOrder);
    }
  } catch {
    // 排序结果只在成功后应用。
  } finally {
    ordering.value = false;
  }
}
</script>
<template>
  <div class="flex w-full items-center gap-1">
    <Select
      v-model:value="selected"
      mode="multiple"
      allow-clear
      show-search
      option-filter-prop="label"
      :options="choices"
      :loading="loading"
      class="min-w-0 flex-1"
      aria-label="支出标签"
      placeholder="选择标签"
      :not-found-content="failed ? '加载失败，请重试' : '暂无标签'"
      @dropdown-visible-change="(value) => value && load()"
    />
    <Button v-if="failed" type="text" aria-label="重试加载标签" @click="load"
      ><ReloadOutlined
    /></Button>
    <Button type="text" aria-label="管理标签" @click="opened = true"
      ><SettingOutlined
    /></Button>
    <AppModal
      :open="opened"
      :title="editing ? (editingTag ? '编辑标签' : '新增标签') : '标签管理'"
      centered
      :width="520"
      :footer="editing ? undefined : null"
      :confirm-loading="saving"
      :ok-button-props="{ disabled: !editing?.name.trim() }"
      :submit-on-enter="!!editing"
      @ok="save"
      @cancel="editing ? (editing = undefined) : (opened = false)"
    >
      <div v-if="editing" class="flex flex-col gap-4" :inert="saving">
        <Input
          v-model:value="editing.name"
          :disabled="saving"
          aria-label="标签名称"
          placeholder="标签名称"
          :maxlength="50"
        />
        <div class="flex flex-wrap items-center gap-2">
          <span>颜色</span
          ><input
            type="color"
            aria-label="标签颜色"
            :value="editing.color || '#1677ff'"
            @input="editing.color = ($event.target as HTMLInputElement).value"
          />
          <Button
            type="text"
            aria-label="清除颜色"
            @click="editing.color = null"
            ><CloseOutlined
          /></Button>
          <span>图标</span
          ><IconPicker
            :model-value="editing.icon || ''"
            prefix="lucide"
            @change="
              (icon) => {
                if (editing && !saving) editing.icon = icon || null;
              }
            "
          />
          <Button type="text" aria-label="清除图标" @click="editing.icon = null"
            ><CloseOutlined
          /></Button>
        </div>
        <Radio.Group v-model:value="editing.scope" aria-label="适用范围"
          ><Radio value="SELECTED">仅支出</Radio
          ><Radio value="GLOBAL">全局</Radio></Radio.Group
        >
        <span
          v-if="editing.scope === 'GLOBAL'"
          class="text-xs text-muted-foreground"
          >本人当前和今后接入标签的业务均可使用</span
        >
        <div class="flex items-center gap-2">
          启用<Switch
            :checked="editing.isEnabled === 1"
            aria-label="启用标签"
            @change="
              (value) => {
                if (editing) editing.isEnabled = value ? 1 : 0;
              }
            "
          />
        </div>
        <Input.TextArea
          :value="editing.remark ?? ''"
          @update:value="editing.remark = $event"
          placeholder="备注"
          aria-label="标签备注"
          :maxlength="500"
          :rows="2"
        />
      </div>
      <div v-else class="flex flex-col gap-3">
        <div class="flex gap-2">
          <Input
            v-model:value="keyword"
            allow-clear
            placeholder="搜索标签"
          /><Button type="primary" aria-label="新增标签" @click="edit()"
            ><PlusOutlined
          /></Button>
        </div>
        <Button
          v-if="failed || countError"
          @click="
            load();
            usage();
          "
          >重试加载标签</Button
        >
        <Spin :spinning="loading && !ready">
          <div class="max-h-[54vh] min-h-24 overflow-auto">
            <Empty v-if="ready && !visible.length" description="暂无标签" />
            <div
              v-for="(tag, index) in visible"
              :key="tag.id"
              class="flex flex-wrap items-center gap-1 py-2"
            >
              <div class="min-w-24 flex-1">
                <ExpenseTagPills :tags="[tag]" /><span
                  class="text-xs text-muted-foreground"
                  >{{ tag.scope === 'GLOBAL' ? '全局' : '仅支出' }} ·
                  {{ counting || countError ? '—' : (counts.get(tag.id) ?? 0) }}
                  笔</span
                >
              </div>
              <Switch
                size="small"
                :disabled="pending.has(tag.id) || loading"
                :checked="tag.isEnabled === 1"
                :aria-label="tag.isEnabled ? '停用标签' : '启用标签'"
                @change="toggle(tag)"
              />
              <template v-if="!keyword.trim()">
                <Button
                  size="small"
                  type="text"
                  :disabled="ordering || index === 0"
                  aria-label="上移"
                  @click="move(index, -1)"
                  ><ArrowUpOutlined
                /></Button>
                <Button
                  size="small"
                  type="text"
                  :disabled="ordering || index === visible.length - 1"
                  aria-label="下移"
                  @click="move(index, 1)"
                  ><ArrowDownOutlined
                /></Button>
              </template>
              <Button
                size="small"
                type="text"
                :disabled="pending.has(tag.id)"
                aria-label="编辑标签"
                @click="edit(tag)"
                ><EditOutlined
              /></Button>
              <Popconfirm title="删除未使用的标签？" @confirm="remove(tag)">
                <Button
                  size="small"
                  danger
                  type="text"
                  :disabled="pending.has(tag.id)"
                  aria-label="删除标签"
                  ><DeleteOutlined
                /></Button>
              </Popconfirm>
            </div>
          </div>
        </Spin>
      </div>
    </AppModal>
  </div>
</template>
