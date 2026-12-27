<script setup lang="ts">
import type { PasswordVaultUpdateReq } from '#/api/payload';
import type { PasswordGeneratorOptions } from '#/utils/crypto';

import { ref, watch, onBeforeUnmount } from 'vue';

import { CopyOutlined, LockOutlined } from '@ant-design/icons-vue';
import {
  AutoComplete,
  Button,
  Form,
  FormItem,
  Input,
  message,
  Spin,
  Switch,
} from 'ant-design-vue';

import {
  createPasswordApi,
  DEFAULT_PASSWORD_CATEGORIES,
  getCategoriesApi,
  getPasswordApi,
  updatePasswordApi,
} from '#/api/core/password-manager';
import { changedFields } from '#/api/payload';
import { AppModal as Modal } from '#/components/app-modal';
import MaskedPasswordInput from '#/components/MaskedPasswordInput.vue';
import { usePasswordVaultStore } from '#/store/password-vault';
import {
  decryptText,
  encryptText,
  generatePassword,
  generateSalt,
} from '#/utils/crypto';

const emit = defineEmits(['success']);
const store = usePasswordVaultStore();

const visible = ref(false);
const loading = ref(false);
const categories = ref<string[]>([]);
const showGenerator = ref(false);
const generatorLoading = ref(false);

// Form state
const formState = ref({
  title: '',
  website: '',
  category: '其他',
  username: '',
  password: '',
  salt: '',
  remark: '',
  favorite: false,
});

// Generator options
const generatorOptions = ref<PasswordGeneratorOptions>({
  length: 16,
  uppercase: true,
  lowercase: true,
  numbers: true,
  symbols: false,
  excludeAmbiguous: false,
});

const generatedPassword = ref('');

function metadata() {
  const form = formState.value;
  return {
    title: form.title,
    website: form.website || null,
    category: form.category || null,
    username: form.username || null,
    favorite: form.favorite,
  };
}

// 原值只在本次解锁的编辑弹窗内有效。重试复用同一份已加密请求，避免重新生成密文。
let original:
  | {
      fields: ReturnType<typeof metadata>;
      password: string;
      remark: string;
      previousPassword: string;
      previousRemark: null | string;
    }
  | undefined;
let pendingSave: PasswordVaultUpdateReq | undefined;
let editorVersion = 0;
let draftRevision = 0;
watch(
  formState,
  () => {
    pendingSave = undefined;
    draftRevision++;
  },
  { deep: true, flush: 'sync' },
);

const isEdit = ref(false);
const editId = ref<null | string>(null);

const fetchCategories = async () => {
  try {
    categories.value = await getCategoriesApi();
  } catch {
    categories.value = [...DEFAULT_PASSWORD_CATEGORIES];
  }
};

const fetchPasswordForEdit = async (id: string) => {
  const version = editorVersion;
  const key = store.masterKey;
  const current = () =>
    version === editorVersion && visible.value && key === store.masterKey;
  loading.value = true;
  try {
    const data = await getPasswordApi(id);
    if (!key || !current()) return;
    if (data?.id !== id || !data.salt) {
      message.error('密码记录已变化，请重新打开核对');
      visible.value = false;
      return;
    }
    try {
      const password = await decryptText(data.password, key, data.salt);
      const remark = data.remark
        ? await decryptText(data.remark, key, data.salt, 'remark')
        : '';
      if (!current()) return;
      formState.value.password = password;
      formState.value.remark = remark;
    } catch {
      if (!current()) return;
      message.error('密码或备注校验失败，无法编辑');
      visible.value = false;
      return;
    }

    formState.value.username = data.username || '';
    formState.value.title = data.title;
    formState.value.website = data.website || '';
    formState.value.category = data.category || '';
    formState.value.salt = data.salt;
    formState.value.favorite = data.favorite || false;
    original = {
      fields: metadata(),
      password: formState.value.password,
      remark: formState.value.remark,
      previousPassword: data.password,
      previousRemark: data.remark ?? null,
    };
  } catch {
    // 全局拦截器已提示
    if (current()) visible.value = false;
  } finally {
    if (version === editorVersion) loading.value = false;
  }
};

const handleGeneratePassword = async () => {
  generatorLoading.value = true;
  try {
    generatedPassword.value = generatePassword(generatorOptions.value);
    formState.value.password = generatedPassword.value;
  } finally {
    generatorLoading.value = false;
  }
};

const handleCopyGenerated = async () => {
  if (generatedPassword.value) {
    try {
      await navigator.clipboard.writeText(generatedPassword.value);
      message.success('密码已复制到剪贴板');
    } catch {
      message.error('复制失败');
    }
  }
};

async function buildPayload(key: CryptoKey) {
  const { password, remark, salt } = formState.value;
  const initial = original;
  const data: PasswordVaultUpdateReq = initial
    ? changedFields(initial.fields, metadata())
    : metadata();
  if (!initial || password !== initial.password) {
    data.salt = salt;
    if (initial) data.previousPassword = initial.previousPassword;
    data.password = await encryptText(password, key, salt);
  }
  if (!initial || remark !== initial.remark) {
    data.salt = salt;
    if (initial) data.previousRemark = initial.previousRemark;
    data.remark = remark
      ? await encryptText(remark, key, salt, 'remark')
      : null;
  }
  return data;
}

const handleSubmit = async () => {
  if (loading.value || !visible.value || store.checkTimeout()) return;
  if (!formState.value.title) {
    message.warning('请输入标题');
    return;
  }
  if (!formState.value.password) {
    message.warning('请输入密码');
    return;
  }
  if (!store.masterKey) {
    message.warning('请先解锁主密码');
    return;
  }

  const key = store.masterKey;
  const id = editId.value;
  if (id && !original) return;
  const version = editorVersion;
  loading.value = true;
  try {
    let data: PasswordVaultUpdateReq;
    let revision: number;
    try {
      if (!id && !formState.value.salt) formState.value.salt = generateSalt();
      revision = draftRevision;
      data = pendingSave ?? (await buildPayload(key));
    } catch {
      if (version === editorVersion) message.error('加密失败，请重试');
      return;
    }
    const current = () =>
      version === editorVersion &&
      revision === draftRevision &&
      key === store.masterKey;
    if (!current() || store.checkTimeout()) return;
    if (id && Object.keys(data).length === 0) {
      visible.value = false;
      return;
    }
    pendingSave = data;
    if (id) await updatePasswordApi(id, data);
    else await createPasswordApi(data);
    if (!current()) return;
    visible.value = false;
    emit('success');
  } catch {
    // 全局拦截器已提示
  } finally {
    if (version === editorVersion) loading.value = false;
  }
};

const openModal = async (id?: string) => {
  editorVersion++;
  original = undefined;
  loading.value = false;
  visible.value = true;
  isEdit.value = !!id;
  editId.value = id || null;
  formState.value = {
    title: '',
    website: '',
    category: '其他',
    username: '',
    password: '',
    salt: '',
    remark: '',
    favorite: false,
  };

  void fetchCategories();

  if (id) {
    await fetchPasswordForEdit(id);
  }
};

function clearSecrets() {
  editorVersion++;
  original = undefined;
  pendingSave = undefined;
  loading.value = false;
  showGenerator.value = false;
  visible.value = false;
  generatedPassword.value = '';
  formState.value.password = '';
  formState.value.remark = '';
}
watch(() => store.epoch, clearSecrets, { flush: 'sync' });
watch(
  visible,
  (value) => {
    if (!value) clearSecrets();
  },
  { flush: 'sync' },
);
onBeforeUnmount(clearSecrets);
defineExpose({ openModal });
</script>

<template>
  <Modal
    v-model:open="visible"
    :title="isEdit ? '编辑密码' : '添加密码'"
    :confirm-loading="loading"
    width="500px"
    centered
    destroy-on-close
    @ok="handleSubmit"
  >
    <Spin :spinning="loading">
      <Form layout="vertical" class="mt-4 flex flex-col gap-3">
        <div class="flex gap-4">
          <FormItem label="标题" required class="mb-0 flex-1">
            <Input v-model:value="formState.title" placeholder="如：GitHub" />
          </FormItem>

          <FormItem label="分类" class="mb-0 w-32 shrink-0">
            <AutoComplete
              v-model:value="formState.category"
              :options="categories.map((c) => ({ value: c }))"
              placeholder="分类"
            />
          </FormItem>
        </div>

        <FormItem label="账号" class="mb-0">
          <Input
            v-model:value="formState.username"
            placeholder="请输入账号"
            autocomplete="off"
          />
        </FormItem>

        <FormItem label="密码" required class="mb-0">
          <div class="flex gap-2">
            <MaskedPasswordInput
              v-model:value="formState.password"
              placeholder="请输入密码"
              class="flex-1"
            />
            <Button @click="showGenerator = true">
              <LockOutlined /> 生成
            </Button>
          </div>
        </FormItem>

        <FormItem label="网站/应用" class="mb-0">
          <Input
            v-model:value="formState.website"
            placeholder="如：https://github.com"
          />
        </FormItem>

        <FormItem label="备注" class="mb-0">
          <Input.TextArea
            v-model:value="formState.remark"
            placeholder="可选备注信息"
            :rows="2"
          />
        </FormItem>

        <FormItem label="收藏" class="mb-0">
          <Switch v-model:checked="formState.favorite" />
        </FormItem>
      </Form>
    </Spin>
  </Modal>

  <!-- Password Generator Modal -->
  <Modal
    v-model:open="showGenerator"
    title="密码生成器"
    :footer="null"
    width="400px"
    centered
  >
    <div class="space-y-4">
      <FormItem label="密码长度">
        <Input
          v-model:value="generatorOptions.length"
          type="number"
          :min="8"
          :max="32"
        />
      </FormItem>

      <FormItem label="字符类型">
        <div class="space-y-2">
          <div>
            <Switch v-model:checked="generatorOptions.uppercase" />
            <span class="ml-2">大写字母 (A-Z)</span>
          </div>
          <div>
            <Switch v-model:checked="generatorOptions.lowercase" />
            <span class="ml-2">小写字母 (a-z)</span>
          </div>
          <div>
            <Switch v-model:checked="generatorOptions.numbers" />
            <span class="ml-2">数字 (0-9)</span>
          </div>
          <div>
            <Switch v-model:checked="generatorOptions.symbols" />
            <span class="ml-2">特殊字符 (!@#$%^&*)</span>
          </div>
          <div>
            <Switch v-model:checked="generatorOptions.excludeAmbiguous" />
            <span class="ml-2">排除易混淆字符 (0/O, 1/l/I)</span>
          </div>
        </div>
      </FormItem>

      <div class="flex gap-2">
        <Button
          type="primary"
          :loading="generatorLoading"
          @click="handleGeneratePassword"
        >
          生成
        </Button>
        <Button :disabled="!generatedPassword" @click="handleCopyGenerated">
          <CopyOutlined /> 复制
        </Button>
      </div>

      <div
        v-if="generatedPassword"
        class="rounded bg-slate-100 p-3 dark:bg-slate-700"
      >
        <p class="text-sm text-slate-500">生成的密码：</p>
        <p class="break-all font-mono text-lg">{{ generatedPassword }}</p>
      </div>
    </div>
  </Modal>
</template>

<style scoped>
:deep(.ant-form-item-label) {
  padding-bottom: 2px;
}

:deep(.ant-form-item-label > label) {
  height: 22px;
}
</style>
