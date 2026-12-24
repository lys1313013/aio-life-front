<script setup lang="ts">
import type { VaultState } from '#/api/core/password-manager';
import type { VaultArchiveReq } from '#/api/payload';

import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue';
import { Button, Form, FormItem, message } from 'ant-design-vue';
import {
  getVaultArchive,
  restoreVault,
  saveVaultKey,
} from '#/api/core/password-manager';
import { AppModal as Modal } from '#/components/app-modal';
import MaskedPasswordInput from '#/components/MaskedPasswordInput.vue';
import { prepareVault, unlockVault } from '#/utils/vault-key';
import { makeBackup, readBackup, VaultArchiveError } from './archive';

const props = defineProps<{ state: VaultState }>();
const emit = defineEmits<{ changed: [] }>();
const open = ref(false);
const master = ref('');
const next = ref('');
const confirm = ref('');
const file = shallowRef<File>();
const prepared = shallowRef<VaultArchiveReq>();
const pending = ref(false);
const error = ref('');
const downloaded = ref(false);
const change = ref(false);
const restore = computed(() => props.state.wrappedKey === null);
const confirmText = computed(() => {
  if (restore.value) return prepared.value ? '确认恢复' : '校验备份';
  return change.value ? '修改主密码' : '下载加密备份';
});
const counts = computed(() => {
  const rows = prepared.value?.rows ?? [];
  const deleted = rows.filter((row) => row.isDeleted === 1).length;
  return `共 ${rows.length} 条，有效 ${rows.length - deleted} 条，已删除 ${deleted} 条。`;
});

let epoch = 0;
function clear() {
  epoch++;
  master.value = next.value = confirm.value = error.value = '';
  prepared.value = undefined;
  file.value = undefined;
  pending.value = downloaded.value = false;
}
watch(
  open,
  (value) => {
    if (!value) clear();
  },
  { flush: 'sync' },
);
watch(
  () => props.state.wrappedKey,
  () => {
    open.value = false;
  },
);
onBeforeUnmount(clear);

function selectMode(changing: boolean) {
  clear();
  change.value = changing;
}
function selectFile(event: Event) {
  file.value = (event.target as HTMLInputElement).files?.[0];
  error.value = '';
}
function download(content: string) {
  const url = URL.createObjectURL(
    new Blob([content], { type: 'application/octet-stream' }),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = 'aio-vault-' + Date.now() + '.vault';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

async function submit() {
  if (pending.value || !open.value) return;
  if (!globalThis.crypto?.subtle) {
    error.value = '请在本机或 HTTPS 页面使用密码库';
    return;
  }
  const run = epoch;
  const { ownerId, wrappedKey } = props.state;
  const password = master.value;
  if (!prepared.value && !password) {
    error.value = '请输入主密码';
    return;
  }
  error.value = '';
  downloaded.value = false;
  pending.value = true;
  let api = false;
  let localError = '当前主密码不正确或密钥校验失败';
  try {
    if (wrappedKey === null) {
      if (!prepared.value) {
        if (!file.value) {
          error.value = '请选择加密备份文件';
          return;
        }
        localError = '无法读取备份，请检查文件格式、所属账号和备份时的主密码';
        const archive = await readBackup(
          await file.value.text(),
          password,
          ownerId,
        );
        if (run !== epoch) return;
        prepared.value = archive;
        master.value = '';
        file.value = undefined;
        return;
      }
      api = true;
      await restoreVault(prepared.value);
    } else if (change.value) {
      if (next.value.length < 12 || next.value !== confirm.value) {
        error.value = '新主密码至少 12 位，两次输入须一致';
        return;
      }
      const updated = await prepareVault(next.value, ownerId, {
        password,
        wrapped: wrappedKey,
      });
      if (run !== epoch) return;
      await unlockVault(next.value, ownerId, updated.wrappedKey);
      if (run !== epoch) return;
      api = true;
      await saveVaultKey(updated.wrappedKey, wrappedKey);
    } else {
      api = true;
      const snapshot = await getVaultArchive();
      if (run !== epoch) return;
      api = false;
      if (snapshot.wrappedKey !== wrappedKey) {
        error.value = '密码库已变化，请刷新后重新备份';
        return;
      }
      const content = await makeBackup(snapshot, ownerId, password);
      if (run !== epoch) return;
      localError = '浏览器未能下载加密备份';
      download(content);
      downloaded.value = true;
      master.value = '';
      return;
    }
    if (run !== epoch) return;
    message.success(
      change.value ? '主密码已更新，请重新解锁' : '备份已恢复，请重新解锁',
    );
    open.value = false;
    emit('changed');
  } catch (cause) {
    if (run === epoch && !api) {
      error.value =
        cause instanceof VaultArchiveError ? cause.message : localError;
    }
  } finally {
    if (run === epoch) pending.value = false;
  }
}
</script>

<template>
  <Button
    @click="
      selectMode(false);
      open = true;
    "
    >{{ restore ? '恢复备份' : '密码库管理' }}</Button
  >
  <Modal
    v-model:open="open"
    :title="restore ? '恢复备份' : '密码库管理'"
    centered
    destroy-on-close
    :confirm-loading="pending"
    :mask-closable="false"
    :ok-text="confirmText"
    @ok="submit"
  >
    <div v-if="prepared" class="space-y-2">
      <p>{{ counts }}</p>
      <p>所有记录已通过校验。恢复后已删除记录仍保持删除状态。</p>
    </div>
    <Form v-else layout="vertical" @submit.prevent="submit">
      <div v-if="!restore" class="mb-4 flex gap-2">
        <Button
          :type="change ? 'default' : 'primary'"
          :disabled="pending"
          @click="selectMode(false)"
          >加密备份</Button
        >
        <Button
          :type="change ? 'primary' : 'default'"
          :disabled="pending"
          @click="selectMode(true)"
          >修改主密码</Button
        >
      </div>
      <p v-if="restore" class="mb-4">
        仅支持当前账号的 AES-256-GCM 备份，恢复后沿用备份时的主密码。
      </p>
      <p v-else-if="change" class="mb-4">
        原有备份仍需要备份时的主密码。修改后请重新备份。
      </p>
      <p v-else class="mb-4">
        备份包含已删除记录，请妥善保管文件和备份时的主密码。
      </p>
      <FormItem v-if="restore" label="加密备份文件">
        <input
          type="file"
          accept=".vault"
          :disabled="pending"
          @change="selectFile"
        />
      </FormItem>
      <FormItem :label="restore ? '备份时的主密码' : '当前主密码'">
        <MaskedPasswordInput v-model:value="master" :disabled="pending" />
      </FormItem>
      <template v-if="change">
        <FormItem label="新主密码">
          <MaskedPasswordInput
            v-model:value="next"
            placeholder="至少 12 位"
            :disabled="pending"
          />
        </FormItem>
        <FormItem label="确认新主密码">
          <MaskedPasswordInput v-model:value="confirm" :disabled="pending" />
        </FormItem>
      </template>
      <p v-if="downloaded" role="status">加密备份已生成，请确认文件已保存。</p>
    </Form>
    <p v-if="error" class="text-destructive" role="alert">{{ error }}</p>
  </Modal>
</template>
