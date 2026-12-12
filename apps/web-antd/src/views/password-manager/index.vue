<script setup lang="ts">
import type { PasswordVault } from '#/api/core/password-manager';

import { computed, onMounted, onUnmounted, ref } from 'vue';

import {
  CopyOutlined,
  DeleteOutlined,
  EditOutlined,
  EyeInvisibleOutlined,
  EyeOutlined,
  LockOutlined,
  PlusOutlined,
  SearchOutlined,
  StarFilled,
  StarOutlined,
  UnlockOutlined,
} from '@ant-design/icons-vue';
import {
  Button,
  Empty,
  Form,
  FormItem,
  Input,
  message,
  Popconfirm,
  Select,
  Spin,
  Tooltip,
} from 'ant-design-vue';
import dayjs from 'dayjs';

import {
  DEFAULT_PASSWORD_CATEGORIES,
  deletePasswordApi,
  getCategoriesApi,
  getPasswordListApi,
  updatePasswordApi,
} from '#/api/core/password-manager';
import { AppModal as Modal } from '#/components/app-modal';
import GlobalFloatBtn from '#/components/global-float-btn/index.vue';
import MaskedPasswordInput from '#/components/MaskedPasswordInput.vue';
import { usePasswordVaultStore } from '#/store/password-vault';
import { copyToClipboard } from '#/utils/clipboard';
import { decryptText } from '#/utils/crypto';

import PasswordModal from './PasswordModal.vue';

interface DecryptedPassword extends PasswordVault {
  decryptedPassword?: string;
  decryptedRemark?: string;
  showPassword?: boolean;
}

const store = usePasswordVaultStore();

const passwordModalRef = ref<InstanceType<typeof PasswordModal> | null>(null);

const passwords = ref<PasswordVault[]>([]);
const decryptedPasswords = ref<DecryptedPassword[]>([]);
const loading = ref(false);
const searchText = ref('');
const selectedCategory = ref<string | undefined>(undefined);
const categories = ref<string[]>([]);
const usedCategories = computed(() => [
  ...new Set(passwords.value.map((item) => item.category).filter(Boolean)),
]);
const categoryOptions = computed(() => [
  ...new Set([...categories.value, ...usedCategories.value]),
]);
const categoryShortcuts = computed(() => {
  let allLabel = '全部';
  while (usedCategories.value.includes(allLabel)) allLabel = `查看${allLabel}`;
  return [
    { label: allLabel, value: undefined },
    ...usedCategories.value.map((value) => ({ label: value, value })),
  ];
});

const showUnlockModal = ref(false);
const unlockLoading = ref(false);
const favoritePending = ref(new Set<string>());
const favoriteChanges = new Map<string, { revision: number; value: boolean }>();
let favoriteRevision = 0;
let passwordRequest = 0;
const masterPasswordInput = ref('');
const confirmPasswordInput = ref('');
const pendingAction = ref<(() => void) | null>(null);

const isFirstTime = computed(
  () => passwords.value.length === 0 && !loading.value,
);

const filteredPasswords = computed(() => {
  let result = [...decryptedPasswords.value];
  if (searchText.value) {
    const search = searchText.value.toLowerCase();
    result = result.filter(
      (p) =>
        p.title.toLowerCase().includes(search) ||
        (p.website && p.website.toLowerCase().includes(search)),
    );
  }
  if (selectedCategory.value) {
    result = result.filter((p) => p.category === selectedCategory.value);
  }
  return result.sort((a, b) => {
    if (a.favorite && !b.favorite) return -1;
    if (!a.favorite && b.favorite) return 1;
    return 0;
  });
});

const getCategoryColorClass = (category?: string) => {
  if (!category) return 'text-slate-500 dark:text-slate-400';

  // Create a simple hash to assign consistent colors to categories
  let hash = 0;
  for (let i = 0; i < category.length; i++) {
    hash = category.charCodeAt(i) + ((hash << 5) - hash);
  }

  const colors = [
    'text-blue-500 dark:text-blue-400',
    'text-emerald-500 dark:text-emerald-400',
    'text-violet-500 dark:text-violet-400',
    'text-amber-500 dark:text-amber-400',
    'text-orange-500 dark:text-orange-400',
    'text-rose-500 dark:text-rose-400',
    'text-pink-500 dark:text-pink-400',
    'text-fuchsia-500 dark:text-fuchsia-400',
    'text-purple-500 dark:text-purple-400',
    'text-indigo-500 dark:text-indigo-400',
    'text-cyan-500 dark:text-cyan-400',
    'text-sky-500 dark:text-sky-400',
    'text-teal-500 dark:text-teal-400',
  ];

  const index = Math.abs(hash) % colors.length;
  return colors[index];
};

const fetchPasswords = async () => {
  const request = ++passwordRequest;
  const startedAfter = favoriteRevision;
  loading.value = true;
  try {
    const items = await getPasswordListApi();
    if (request !== passwordRequest) return;
    passwords.value = items.map((item) => {
      const change = favoriteChanges.get(item.id);
      return change &&
        (change.revision > startedAfter || favoritePending.value.has(item.id))
        ? { ...item, favorite: change.value }
        : item;
    });
    decryptedPasswords.value = passwords.value.map((p) => ({
      ...p,
      showPassword: false,
    }));

    if (store.isUnlocked) {
      await decryptPasswords();
    }
  } catch {
    // 全局拦截器已提示
  } finally {
    if (request === passwordRequest) loading.value = false;
  }
};

const fetchCategories = async () => {
  try {
    categories.value = await getCategoriesApi();
  } catch {
    categories.value = [...DEFAULT_PASSWORD_CATEGORIES];
  }
};

const decryptPasswords = async () => {
  if (!store.masterKey) return;

  for (const p of decryptedPasswords.value) {
    try {
      p.decryptedPassword = await decryptText(
        p.password,
        store.masterKey,
        p.salt,
      );
    } catch {
      p.decryptedPassword = '解密失败';
    }

    try {
      if (p.remark) {
        p.decryptedRemark = await decryptText(
          p.remark,
          store.masterKey,
          p.salt,
        );
      }
    } catch {
      p.decryptedRemark = '解密失败';
    }
  }
};

const requireUnlock = (action: () => void) => {
  if (store.isUnlocked) {
    action();
  } else {
    masterPasswordInput.value = '';
    confirmPasswordInput.value = '';
    pendingAction.value = action;
    showUnlockModal.value = true;
  }
};

const handleUnlockSubmit = async () => {
  if (!masterPasswordInput.value) {
    message.warning('请输入主密码');
    return;
  }

  if (isFirstTime.value) {
    if (masterPasswordInput.value !== confirmPasswordInput.value) {
      message.warning('两次输入的密码不一致');
      return;
    }
    if (masterPasswordInput.value.length < 6) {
      message.warning('主密码长度至少6位');
      return;
    }
  }

  unlockLoading.value = true;
  try {
    if (!isFirstTime.value && passwords.value.length > 0) {
      const testItem = passwords.value[0]!;
      try {
        await decryptText(
          testItem.password,
          masterPasswordInput.value,
          testItem.salt,
        );
      } catch {
        message.error('主密码不正确，解密验证失败');
        return;
      }
    }

    store.unlock(masterPasswordInput.value);
    showUnlockModal.value = false;

    await decryptPasswords();

    if (pendingAction.value) {
      pendingAction.value();
      pendingAction.value = null;
    }
  } finally {
    unlockLoading.value = false;
  }
};

const handleTogglePassword = (item: DecryptedPassword) => {
  requireUnlock(() => {
    item.showPassword = !item.showPassword;
    store.updateActivity();
  });
};

const handleCopy = (item: DecryptedPassword, type: 'password' | 'username') => {
  const executeCopy = async (text: string, typeName: string) => {
    try {
      if (!text || text === '解密失败') {
        message.error('未找到有效内容可复制');
        return;
      }
      await copyToClipboard(text);
      if (typeName === 'username') {
        message.success('账号已复制到剪贴板');
      } else {
        message.success('密码已复制到剪贴板');
      }
    } catch {
      message.error('复制失败');
    }
  };

  if (type === 'username' && item.username) {
    executeCopy(item.username, 'username');
    return;
  }

  requireUnlock(async () => {
    const text = type === 'username' ? item.username : item.decryptedPassword;
    if (text) {
      await executeCopy(text, type);
    }
  });
};

const handleToggleFavorite = async (item: DecryptedPassword) => {
  const { id } = item;
  if (favoritePending.value.has(id)) return;
  const previous = item.favorite;
  const favorite = !previous;
  const applyFavorite = (value: boolean) => {
    favoriteChanges.set(id, { revision: ++favoriteRevision, value });
    const encrypted = passwords.value.find((record) => record.id === id);
    const decrypted = decryptedPasswords.value.find(
      (record) => record.id === id,
    );
    if (encrypted) encrypted.favorite = value;
    if (decrypted) decrypted.favorite = value;
  };

  favoritePending.value.add(id);
  applyFavorite(favorite);
  try {
    await updatePasswordApi(id, {
      title: item.title,
      website: item.website,
      category: item.category,
      username: item.username,
      password: item.password,
      salt: item.salt,
      remark: item.remark,
      favorite,
    });
    applyFavorite(favorite);
  } catch {
    applyFavorite(previous);
  } finally {
    favoritePending.value.delete(id);
  }
};

const handleDelete = async (id: string) => {
  if (favoritePending.value.has(id)) return;
  try {
    await deletePasswordApi(id);
    message.success('删除成功');
    fetchPasswords();
  } catch {
    // 全局拦截器已提示
  }
};

const handleEdit = (id: string) => {
  if (favoritePending.value.has(id)) return;
  requireUnlock(() => {
    store.updateActivity();
    passwordModalRef.value?.openModal(id);
  });
};

const handleAdd = () => {
  requireUnlock(() => {
    store.updateActivity();
    passwordModalRef.value?.openModal();
  });
};

const handleManualLock = () => {
  store.lock();
  for (const p of decryptedPasswords.value) {
    p.showPassword = false;
    p.decryptedPassword = undefined;
    p.decryptedRemark = undefined;
  }
  message.success('已锁定密码库');
};

const formatTime = (time: string) => {
  try {
    return dayjs(time).format('YYYY-MM-DD HH:mm');
  } catch {
    return time;
  }
};

// Activity tracking for auto-lock
let activityCheckInterval: number;
const handleActivity = () => store.updateActivity();

onMounted(() => {
  fetchPasswords();
  fetchCategories();

  // Check for timeout every minute
  activityCheckInterval = window.setInterval(() => {
    if (store.checkTimeout()) {
      message.warning('由于长时间无操作，已自动锁定');
      // Hide decrypted passwords
      for (const p of decryptedPasswords.value) {
        p.showPassword = false;
        p.decryptedPassword = undefined;
        p.decryptedRemark = undefined;
      }
    }
  }, 60_000);

  // Track user activity
  document.addEventListener('click', handleActivity);
  document.addEventListener('keypress', handleActivity);
});

onUnmounted(() => {
  clearInterval(activityCheckInterval);
  document.removeEventListener('click', handleActivity);
  document.removeEventListener('keypress', handleActivity);
});
</script>

<template>
  <div class="flex h-full flex-col overflow-hidden p-4 sm:p-5">
    <!-- Header Search -->
    <div class="mb-2 flex flex-col gap-3 sm:flex-row sm:items-center">
      <Input
        v-model:value="searchText"
        placeholder="搜索标题或网站..."
        class="w-full sm:max-w-xs"
        allow-clear
      >
        <template #prefix>
          <SearchOutlined class="text-muted-foreground" />
        </template>
      </Input>
      <Select
        v-model:value="selectedCategory"
        placeholder="所有分类"
        class="w-full sm:w-32"
        allow-clear
        show-search
      >
        <Select.Option v-for="cat in categoryOptions" :key="cat" :value="cat">
          {{ cat }}
        </Select.Option>
      </Select>
      <div class="flex items-center gap-2 sm:ml-auto">
        <Tooltip :title="store.isUnlocked ? '锁定密码库' : '解锁密码库'">
          <Button
            @click="
              store.isUnlocked ? handleManualLock() : requireUnlock(() => {})
            "
            :danger="store.isUnlocked"
          >
            <template #icon>
              <UnlockOutlined v-if="store.isUnlocked" />
              <LockOutlined v-else class="text-muted-foreground" />
            </template>
            <span class="hidden sm:inline">{{
              store.isUnlocked ? '锁定' : '解锁'
            }}</span>
          </Button>
        </Tooltip>
      </div>
    </div>

    <div
      v-if="usedCategories.length > 0"
      class="mb-3 flex shrink-0 gap-2 overflow-x-auto"
      role="group"
      aria-label="密码分类快捷筛选"
    >
      <button
        v-for="option in categoryShortcuts"
        :key="option.value ?? ''"
        type="button"
        class="min-h-10 shrink-0 whitespace-nowrap rounded-xl px-3 text-sm transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
        :class="
          selectedCategory === option.value
            ? 'bg-primary/10 font-medium text-primary'
            : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
        "
        :aria-pressed="selectedCategory === option.value"
        @click="selectedCategory = option.value"
      >
        {{ option.label }}
      </button>
    </div>
    <div
      v-else-if="loading"
      class="mb-3 min-h-10 shrink-0"
      aria-hidden="true"
    ></div>

    <!-- Password List -->
    <div class="flex-1 overflow-y-auto pr-1">
      <Spin :spinning="loading" class="min-h-[200px]">
        <div
          v-if="filteredPasswords.length > 0"
          class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
        >
          <div
            v-for="item in filteredPasswords"
            :key="item.id"
            class="group relative flex flex-col justify-between rounded-xl border border-border bg-card p-4 transition-colors hover:border-foreground/20"
          >
            <!-- Top part: Title and Category -->
            <div class="mb-3 flex flex-col">
              <div class="flex items-center justify-between gap-3">
                <div class="flex min-w-0 flex-1 items-center gap-2">
                  <h3
                    class="truncate text-base font-semibold text-card-foreground"
                    :title="item.title"
                  >
                    {{ item.title }}
                  </h3>
                  <span
                    v-if="item.category"
                    class="shrink-0 text-xs font-medium"
                    :class="getCategoryColorClass(item.category)"
                  >
                    {{ item.category }}
                  </span>
                </div>
                <Tooltip v-if="item.favorite" title="取消收藏">
                  <Button
                    type="text"
                    size="small"
                    class="shrink-0 !px-1"
                    aria-label="取消收藏"
                    :disabled="favoritePending.has(item.id)"
                    @click="handleToggleFavorite(item)"
                  >
                    <template #icon>
                      <StarFilled class="text-yellow-500" />
                    </template>
                  </Button>
                </Tooltip>
                <Tooltip v-else title="设为收藏">
                  <Button
                    type="text"
                    size="small"
                    class="shrink-0 !px-1 transition-opacity focus-visible:opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
                    aria-label="设为收藏"
                    :disabled="favoritePending.has(item.id)"
                    @click="handleToggleFavorite(item)"
                  >
                    <template #icon>
                      <StarOutlined
                        class="text-muted-foreground hover:text-yellow-500"
                      />
                    </template>
                  </Button>
                </Tooltip>
              </div>
              <a
                v-if="item.website"
                :href="
                  item.website.startsWith('http')
                    ? item.website
                    : `https://${item.website}`
                "
                target="_blank"
                class="mt-1 truncate text-xs text-muted-foreground transition-colors hover:text-primary"
                :title="item.website"
              >
                {{ item.website }}
              </a>
            </div>

            <!-- Credentials part -->
            <div class="flex flex-col gap-1.5 pt-1">
              <!-- Username -->
              <div
                v-if="item.username"
                class="flex items-center justify-between gap-2"
              >
                <span class="shrink-0 text-xs text-muted-foreground">账号</span>
                <div
                  class="group/copy flex min-w-0 flex-1 items-center justify-end gap-2"
                >
                  <span
                    class="truncate font-mono text-sm text-foreground"
                    :title="item.username"
                  >
                    {{ item.username }}
                  </span>
                  <Tooltip title="复制账号">
                    <CopyOutlined
                      class="shrink-0 cursor-pointer text-muted-foreground opacity-0 transition-all hover:text-primary group-hover/copy:opacity-100"
                      @click="handleCopy(item, 'username')"
                    />
                  </Tooltip>
                </div>
              </div>

              <!-- Password -->
              <div class="flex items-center justify-between gap-2">
                <span class="shrink-0 text-xs text-muted-foreground">密码</span>
                <div
                  class="group/copy flex min-w-0 flex-1 items-center justify-end gap-2"
                >
                  <span class="truncate font-mono text-sm text-foreground">
                    {{
                      item.showPassword
                        ? item.decryptedPassword || '******'
                        : '••••••••'
                    }}
                  </span>
                  <div
                    class="flex shrink-0 items-center gap-2 opacity-0 transition-all group-hover/copy:opacity-100"
                  >
                    <Tooltip
                      :title="item.showPassword ? '隐藏密码' : '显示密码'"
                    >
                      <EyeOutlined
                        v-if="!item.showPassword"
                        class="cursor-pointer text-muted-foreground transition-colors hover:text-primary"
                        @click="handleTogglePassword(item)"
                      />
                      <EyeInvisibleOutlined
                        v-else
                        class="cursor-pointer text-muted-foreground transition-colors hover:text-primary"
                        @click="handleTogglePassword(item)"
                      />
                    </Tooltip>
                    <Tooltip title="复制密码">
                      <CopyOutlined
                        class="cursor-pointer text-muted-foreground transition-colors hover:text-primary"
                        @click="handleCopy(item, 'password')"
                      />
                    </Tooltip>
                  </div>
                </div>
              </div>
            </div>

            <!-- Remark -->
            <p
              v-if="item.decryptedRemark && item.showPassword"
              class="mt-2 line-clamp-1 text-xs text-muted-foreground"
              :title="item.decryptedRemark"
            >
              {{ item.decryptedRemark }}
            </p>

            <!-- Bottom Actions & Time -->
            <div class="mt-3 flex items-center justify-between">
              <span class="text-[11px] text-muted-foreground">{{
                formatTime(item.updateTime)
              }}</span>
              <div
                class="flex items-center gap-1 opacity-100 transition-opacity duration-200 group-hover:opacity-100 sm:opacity-0"
              >
                <Tooltip title="编辑">
                  <Button
                    type="text"
                    size="small"
                    class="!text-muted-foreground hover:!text-primary"
                    @click="handleEdit(item.id)"
                  >
                    <template #icon><EditOutlined /></template>
                  </Button>
                </Tooltip>
                <Popconfirm
                  title="确定要删除这条记录吗？"
                  ok-text="是"
                  cancel-text="否"
                  placement="topRight"
                  @confirm="handleDelete(item.id)"
                >
                  <Tooltip title="删除">
                    <Button
                      type="text"
                      size="small"
                      class="!text-muted-foreground hover:!text-destructive"
                    >
                      <template #icon><DeleteOutlined /></template>
                    </Button>
                  </Tooltip>
                </Popconfirm>
              </div>
            </div>
          </div>
        </div>

        <!-- Empty States -->
        <div
          v-else-if="!loading"
          class="flex h-[400px] flex-col items-center justify-center"
        >
          <Empty
            :description="
              isFirstTime
                ? '首次使用，请先设置主密码并添加密码'
                : searchText || selectedCategory
                  ? '未找到匹配的密码'
                  : '暂无密码'
            "
          >
            <Button type="primary" @click="handleAdd" class="mt-2">
              <PlusOutlined /> 添加密码
            </Button>
          </Empty>
        </div>
      </Spin>
    </div>

    <!-- Add Float Button -->
    <GlobalFloatBtn @click="handleAdd" />

    <!-- Unlock Modal -->
    <Modal
      v-model:open="showUnlockModal"
      :title="isFirstTime ? '设置主密码' : '解锁密码库'"
      :ok-text="isFirstTime ? '设置' : '解锁'"
      :confirm-loading="unlockLoading"
      centered
      @ok="handleUnlockSubmit"
      @cancel="showUnlockModal = false"
    >
      <Form layout="vertical" class="mt-4" @submit.prevent="handleUnlockSubmit">
        <FormItem :label="isFirstTime ? '设置主密码' : '主密码'">
          <MaskedPasswordInput
            v-model:value="masterPasswordInput"
            placeholder="请输入主密码"
          />
        </FormItem>
        <FormItem v-if="isFirstTime" label="确认主密码">
          <MaskedPasswordInput
            v-model:value="confirmPasswordInput"
            placeholder="请再次输入主密码"
          />
        </FormItem>
      </Form>
    </Modal>
    <!-- Password Add/Edit Modal -->
    <PasswordModal ref="passwordModalRef" @success="fetchPasswords" />
  </div>
</template>

<style scoped></style>
