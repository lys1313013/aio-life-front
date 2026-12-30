<script setup lang="ts">
import type { UserThirdPartyAccountVO } from '#/api/payload';

import { computed, h, onBeforeUnmount, onMounted, ref, watch } from 'vue';

import { VbenIcon } from '@vben/common-ui';

import {
  Button,
  Empty,
  Form,
  Input,
  message,
  Popconfirm,
  Select,
  Skeleton,
  Spin,
  Tooltip,
} from 'ant-design-vue';

import {
  addUserBindApi,
  deleteUserBindApi,
  getManagedUserBindListApi,
  updateUserBindApi,
  verifyUserBindApi,
} from '#/api/core/user-bind';
import csdnIcon from '#/assets/platforms/csdn.png';
import { AppModal as Modal } from '#/components/app-modal';
import { platformOptions } from '#/utils/binding-platforms';

type UserBindForm = UserThirdPartyAccountVO & {
  accessToken?: string;
  platform: string;
};

const data = ref<UserThirdPartyAccountVO[]>([]);
const loading = ref(true);
const loaded = ref(false);
const loadFailed = ref(false);
const deletingIds = ref(new Set<UserThirdPartyAccountVO['id']>());
const modalVisible = ref(false);
const modalLoading = ref(false);
const verifying = ref(false);
const verificationError = ref('');
let verificationController: AbortController | undefined;
let listRevision = 0;

const formState = ref<UserBindForm>({
  platform: 'github',
  platformUsername: '',
  accessToken: '',
});
const isShanbay = computed(() => formState.value.platform === 'shanbay');
const apiKeyBinding = computed(
  () => isShanbay.value || formState.value.platform === 'weread',
);
const apiKeyRequired = computed(
  () => apiKeyBinding.value && !formState.value.id,
);
const apiKeyPrompt = computed(
  () => `请填写${getPlatform(formState.value.platform).label} API Key`,
);
const credentialPlaceholder = computed(() => {
  if (isShanbay.value) return '填写扇贝 API Key';
  if (apiKeyRequired.value) return 'wrk-xxxxxxxx';
  return '若不修改请留空';
});

function getPlatform(platform = '') {
  return (
    platformOptions.find((item) => item.value === platform) ?? {
      label: platform,
      value: platform,
      icon: 'lucide:link',
      color: '',
    }
  );
}

// 与首页 index.vue 共用：GitHub 绑定变更后清除本地决策缓存，回首页即时重新判断
const GITHUB_BIND_CACHE_KEY = 'aio-life:github-bind';

function clearGithubBindCache() {
  localStorage.removeItem(GITHUB_BIND_CACHE_KEY);
}

function resetVerification() {
  verificationController?.abort();
  verificationController = undefined;
  verifying.value = false;
  verificationError.value = '';
}

watch(
  [
    modalVisible,
    () => formState.value.id,
    () => formState.value.platform,
    () => formState.value.platformUsername,
    () => formState.value.accessToken,
  ],
  resetVerification,
  { flush: 'sync' },
);
watch(modalVisible, (open) => {
  if (!open) formState.value.accessToken = '';
});

function handlePlatformChange() {
  formState.value.accessToken = '';
}

async function handleVerify() {
  if (verifying.value || modalLoading.value) return;
  resetVerification();
  const { id, platform, platformUsername, accessToken } = formState.value;
  const username = platformUsername?.trim();
  const credential = accessToken?.trim();
  if (!apiKeyBinding.value && !username) {
    verificationError.value =
      platform === 'douban' ? '请填写豆瓣账号 ID' : '请填写账号或用户名';
    return;
  }
  if (apiKeyRequired.value && !credential) {
    verificationError.value = apiKeyPrompt.value;
    return;
  }

  const controller = new AbortController();
  verificationController = controller;
  verifying.value = true;
  try {
    const result = await verifyUserBindApi(
      {
        id,
        platform,
        platformUsername: apiKeyBinding.value ? undefined : username,
        accessToken:
          platform === 'github' || apiKeyBinding.value
            ? credential || undefined
            : undefined,
      },
      controller.signal,
    );
    if (controller.signal.aborted) return;
    message.success({
      content: h(
        'span',
        { class: 'break-all', role: 'status' },
        result.accountName ? `验证成功 · ${result.accountName}` : '验证成功',
      ),
      key: 'binding-verification',
    });
  } catch {
    if (!controller.signal.aborted) verificationError.value = '验证失败';
  } finally {
    if (!controller.signal.aborted) {
      verifying.value = false;
      verificationController = undefined;
    }
  }
}

const fetchList = async () => {
  const revision = ++listRevision;
  loading.value = true;
  loadFailed.value = false;
  try {
    const records = await getManagedUserBindListApi();
    if (revision !== listRevision) return;
    data.value = records;
    loaded.value = true;
  } catch {
    if (revision === listRevision) loadFailed.value = true;
  } finally {
    if (revision === listRevision) loading.value = false;
  }
};

const handleAdd = () => {
  formState.value = {
    platform: 'github',
    platformUsername: '',
    accessToken: '',
  };
  modalVisible.value = true;
};

const handleEdit = (record: UserThirdPartyAccountVO) => {
  formState.value = {
    ...record,
    platform: record.platform ?? '',
    accessToken: '',
  };
  modalVisible.value = true;
};

const handleDelete = async (id: UserThirdPartyAccountVO['id']) => {
  if (!id || deletingIds.value.has(id)) return;
  deletingIds.value.add(id);
  try {
    const record = data.value.find((item) => item.id === id);
    if (!(await deleteUserBindApi(id))) {
      message.error('解除绑定未保存，请重试');
      return;
    }
    if (record?.platform === 'github') {
      clearGithubBindCache();
    }
    message.success('已解除绑定');
    data.value = data.value.filter((item) => item.id !== id);
    // 保存后的查询可能早于本次删除，重新读取时继续展示当前列表。
    if (loading.value) void fetchList();
  } catch {
    // error handled by request interceptor usually
  } finally {
    deletingIds.value.delete(id);
  }
};

const handleOk = async () => {
  if (verifying.value || modalLoading.value) return;
  if (apiKeyRequired.value && !formState.value.accessToken?.trim()) {
    message.warning(apiKeyPrompt.value);
    return;
  }
  if (formState.value.platform === 'duolingo') {
    const username = formState.value.platformUsername?.trim();
    if (!username) {
      message.warning('请填写多邻国用户名');
      return;
    }
    formState.value.platformUsername = username;
    delete formState.value.accessToken;
  }
  const payload = {
    id: formState.value.id,
    platform: formState.value.platform,
    platformUsername: apiKeyBinding.value
      ? undefined
      : formState.value.platformUsername?.trim() || null,
    accessToken: formState.value.accessToken?.trim() || undefined,
  };
  modalLoading.value = true;
  try {
    const saved = await (payload.id
      ? updateUserBindApi({ ...payload, id: payload.id })
      : addUserBindApi(payload));
    if (!saved) {
      message.error('绑定未保存，请重试');
      return;
    }
    if (formState.value.platform === 'github') {
      clearGithubBindCache();
    }
    message.success('保存成功');
    modalVisible.value = false;
    // 写接口返回布尔值，后台读取服务端的绑定 ID 和账号名称。
    void fetchList();
  } catch {
    // 请求拦截器已提示错误，保留表单供用户重试。
  } finally {
    modalLoading.value = false;
  }
};

onMounted(fetchList);

onBeforeUnmount(() => {
  listRevision++;
  verificationController?.abort();
});
</script>

<template>
  <div class="p-2 sm:p-4">
    <div class="relative mb-3 flex justify-end">
      <div class="absolute inset-y-0 left-0 flex items-center">
        <Button
          v-if="loadFailed"
          type="text"
          aria-label="重试读取绑定"
          @click="fetchList"
        >
          重试
        </Button>
        <Spin
          v-else-if="loaded && loading"
          aria-label="更新账号绑定"
          size="small"
        />
      </div>
      <Tooltip title="新增绑定">
        <Button
          type="text"
          shape="circle"
          aria-label="新增绑定"
          @click="handleAdd"
        >
          <template #icon>
            <VbenIcon icon="lucide:plus" class="size-5" />
          </template>
        </Button>
      </Tooltip>
    </div>

    <div
      v-if="loading && !loaded"
      class="grid gap-2 md:grid-cols-2"
      aria-label="加载账号绑定"
      aria-busy="true"
    >
      <div
        v-for="index in 2"
        :key="index"
        class="flex items-center gap-3 rounded-xl bg-muted/40 px-3 py-4"
      >
        <Skeleton.Avatar active :size="36" />
        <Skeleton.Input active size="small" class="max-w-[50%]" />
      </div>
    </div>
    <div v-else-if="data.length > 0" class="grid gap-2 md:grid-cols-2">
      <article
        v-for="record in data"
        :key="record.id"
        class="flex min-w-0 items-center gap-3 rounded-xl bg-muted/40 px-3 py-4 transition-colors hover:bg-muted/70"
        :aria-label="`${getPlatform(record.platform).label}账号绑定`"
      >
        <Tooltip :title="getPlatform(record.platform).label">
          <span class="flex size-9 shrink-0 items-center justify-center">
            <img
              v-if="record.platform === 'csdn'"
              :src="csdnIcon"
              alt=""
              class="size-7 rounded-md"
            />
            <VbenIcon
              v-else
              :icon="getPlatform(record.platform).icon"
              :style="{
                color: getPlatform(record.platform).color || undefined,
              }"
              :class="{
                'weread-icon': record.platform === 'weread',
                'douban-icon': record.platform === 'douban',
                'leetcode-icon': record.platform === 'leetcode',
              }"
              class="size-7"
            />
          </span>
        </Tooltip>
        <span
          class="min-w-0 flex-1 truncate text-sm"
          :title="record.platformUsername"
        >
          {{
            record.platform === 'weread'
              ? '微信读书'
              : record.platformUsername || getPlatform(record.platform).label
          }}
        </span>
        <span
          v-if="record.enabled === false"
          class="shrink-0 text-xs text-muted-foreground"
        >
          已停用
        </span>
        <div class="flex shrink-0 items-center gap-1 text-muted-foreground">
          <Tooltip title="编辑">
            <Button
              type="text"
              shape="circle"
              :disabled="deletingIds.has(record.id)"
              :aria-label="`编辑${getPlatform(record.platform).label}绑定`"
              @click="handleEdit(record)"
            >
              <template #icon>
                <VbenIcon icon="lucide:pencil" class="size-4" />
              </template>
            </Button>
          </Tooltip>
          <Popconfirm
            title="确定解除此账号绑定吗？"
            ok-text="解除绑定"
            cancel-text="取消"
            :ok-button-props="{ danger: true }"
            @confirm="handleDelete(record.id)"
          >
            <Tooltip title="解除绑定">
              <Button
                type="text"
                shape="circle"
                :loading="deletingIds.has(record.id)"
                :disabled="deletingIds.has(record.id)"
                :aria-label="`解除${getPlatform(record.platform).label}绑定`"
              >
                <template #icon>
                  <VbenIcon icon="lucide:unlink" class="size-4" />
                </template>
              </Button>
            </Tooltip>
          </Popconfirm>
        </div>
      </article>
    </div>
    <Empty v-else-if="loaded" description="还没有绑定账号" class="py-12">
      <Button type="primary" @click="handleAdd">绑定第一个账号</Button>
    </Empty>
    <div v-else class="min-h-[68px]"></div>

    <Modal
      v-model:open="modalVisible"
      title="绑定账号"
      centered
      @ok="handleOk"
      :confirm-loading="modalLoading"
      :ok-button-props="{ disabled: verifying }"
    >
      <Form layout="vertical" :model="formState">
        <Form.Item label="平台" required>
          <Select
            v-model:value="formState.platform"
            :disabled="!!formState.id && isShanbay"
            @change="handlePlatformChange"
          >
            <Select.Option
              v-for="platform in platformOptions"
              :key="platform.value"
              :value="platform.value"
              :disabled="!!formState.id && platform.value === 'shanbay'"
            >
              <span class="inline-flex items-center gap-2">
                <img
                  v-if="platform.value === 'csdn'"
                  :src="csdnIcon"
                  alt=""
                  class="size-4 rounded-sm"
                />
                <VbenIcon
                  v-else
                  :icon="platform.icon"
                  :style="{ color: platform.color || undefined }"
                  :class="{
                    'weread-icon': platform.value === 'weread',
                    'douban-icon': platform.value === 'douban',
                    'leetcode-icon': platform.value === 'leetcode',
                  }"
                  class="size-4"
                />
                {{ platform.label }}
              </span>
            </Select.Option>
          </Select>
        </Form.Item>
        <Form.Item
          v-if="!apiKeyBinding"
          :label="
            formState.platform === 'douban' ? '豆瓣账号 ID' : '账号/用户名'
          "
          required
        >
          <Input
            v-model:value="formState.platformUsername"
            :placeholder="
              formState.platform === 'douban'
                ? '例如：1234567 或 doubanfilm'
                : undefined
            "
          />
          <template v-if="formState.platform === 'douban'" #extra>
            <div class="flex flex-col gap-1 text-xs text-gray-500">
              <span>
                获取方式：登录豆瓣后打开
                <a
                  class="text-blue-500"
                  href="https://www.douban.com/mine/"
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  我的豆瓣
                </a>
                ，进入个人主页。
              </span>
              <span>
                复制主页地址中 <code>/people/</code> 后面的内容。例如地址为
                <code>douban.com/people/doubanfilm/</code>，这里填写
                <code>doubanfilm</code>。
              </span>
              <span>请勿填写昵称、手机号或完整的个人主页地址。</span>
            </div>
          </template>
          <template v-else-if="formState.platform === 'leetcode'" #extra>
            <span class="text-xs text-gray-500">
              <a
                class="text-blue-500"
                href="https://leetcode.cn"
                rel="noopener noreferrer"
                target="_blank"
              >
                leetcode.cn
              </a>
              → 点击右上角头像 → 个人主页，URL：leetcode.cn/u/{用户名}
            </span>
          </template>
          <template v-else-if="formState.platform === 'csdn'" #extra>
            <span class="text-xs text-gray-500">
              <a
                class="text-blue-500"
                href="https://www.csdn.net"
                rel="noopener noreferrer"
                target="_blank"
              >
                csdn.net
              </a>
              → 点击右上角头像 → 个人主页，URL：blog.csdn.net/{用户名}
            </span>
          </template>
          <template v-else-if="formState.platform === 'duolingo'" #extra>
            填写多邻国国际站公开主页 /profile/ 后的用户名。
          </template>
        </Form.Item>
        <Form.Item
          v-if="formState.platform === 'github' || apiKeyBinding"
          :label="apiKeyBinding ? 'API Key' : 'Access Token'"
          :required="apiKeyRequired"
        >
          <Input.Password
            v-model:value="formState.accessToken"
            :aria-label="apiKeyBinding ? 'API Key' : 'Access Token'"
            :placeholder="credentialPlaceholder"
          />
          <template #extra>
            <span
              v-if="formState.platform === 'github'"
              class="text-xs text-gray-500"
            >
              注：只需读取公开仓库的权限 (public_repo)。
              <a
                class="text-blue-500"
                href="https://github.com/settings/tokens/new"
                rel="noopener noreferrer"
                target="_blank"
              >
                生成token
              </a>
            </span>
            <a
              v-else-if="isShanbay"
              class="text-xs text-blue-500"
              href="https://web.shanbay.com/web/main/skill#api-key"
              rel="noopener noreferrer"
              target="_blank"
            >
              获取扇贝 API Key
            </a>
            <span v-else class="text-xs text-gray-500">
              在
              <a
                class="text-blue-500"
                href="https://weread.qq.com/r/weread-skills"
                rel="noopener noreferrer"
                target="_blank"
              >
                微信读书官方授权页
              </a>
              获取。密钥仅由服务端用于查询你的阅读统计。
            </span>
          </template>
        </Form.Item>
      </Form>
      <p
        v-if="verificationError"
        role="alert"
        class="text-sm text-red-600 dark:text-red-400"
      >
        {{ verificationError }}
      </p>
      <template #footer-leading>
        <Button
          :loading="verifying"
          :disabled="modalLoading"
          @click="handleVerify"
        >
          验证
        </Button>
      </template>
    </Modal>
  </div>
</template>

<style scoped>
/* 保留品牌图标的白色镂空，不随页面主题变化。 */
.weread-icon {
  background-color: #fff;
  border-radius: 21.3333%;
}

/* 只让黑色笔画跟随主题，保留 LeetCode 的金色和灰色。 */
.leetcode-icon :deep(path[fill='#070706']) {
  fill: currentColor;
}

/* 豆瓣使用绿底白字的应用图标样式，保留矢量字形。 */
.douban-icon {
  padding: 4px;
  color: #fff;
  background-color: #00b51d;
  border-radius: 20%;
}
</style>
