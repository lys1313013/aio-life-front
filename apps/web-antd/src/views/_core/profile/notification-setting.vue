<script setup lang="ts">
import type {
  ChannelState,
  FeishuChannelConfig,
  FeishuRecipient,
  NotificationPreference,
  ReminderCard,
  WechatSubscriptionConfig,
} from '#/api/core/notification';

import { computed, onMounted, reactive, ref } from 'vue';

import { handleEnterSubmit } from '@vben/utils';

import {
  Alert,
  Button,
  Card,
  Form,
  Input,
  message,
  Popconfirm,
  Select,
  Skeleton,
  Spin,
  Switch,
  Tag,
} from 'ant-design-vue';

import {
  deleteFeishuChannelConfigApi,
  getFeishuChannelConfigApi,
  getFeishuRecipientsApi,
  getNotificationPreferencesApi,
  getReminderCardsApi,
  getWechatSubscriptionConfigApi,
  saveFeishuChannelConfigApi,
  setReminderCardApi,
  testFeishuChannelConfigApi,
  updateNotificationPreferencesApi,
} from '#/api/core/notification';
import { AppModal as Modal } from '#/components/app-modal';

const CHANNEL_LABELS: Record<string, string> = {
  STATION: '站内',
  EMAIL: '邮件',
  FEISHU: '飞书',
  WECHAT_MINI: '微信',
};

const loading = ref(false);
const saving = ref(false);
const recipientLoading = ref(false);
const testing = ref(false);
const deleting = ref(false);
const pending = new Set<string>();
const cards = ref<ReminderCard[]>([]);
const loadFailed = ref(false);
const editingCredentials = ref(false);
const manualOpenId = ref(false);
const feishuModalVisible = ref(false);

const config = ref<FeishuChannelConfig>({
  bound: false,
  configured: false,
  isEnabled: 0,
});
const recipients = ref<FeishuRecipient[]>([]);
const recipientWarning = ref('');
const preferences = ref<NotificationPreference[]>([]);
const wechat = ref<WechatSubscriptionConfig>({
  enabled: false,
  bound: false,
  bizType: 'HOME_CARD_REMINDER',
  templateId: null,
});
const formState = reactive({
  appId: '',
  appSecret: '',
  isEnabled: 0,
  openId: '',
});

const feishuStatus = computed(() => {
  if (!config.value.configured) return '未配置';
  if (!config.value.bound) return '已配置凭证，待绑定接收人';
  return config.value.isEnabled ? '已启用' : '已停用';
});

const feishuStatusColor = computed(() => {
  if (!config.value.configured) return 'default';
  if (config.value.isEnabled) return 'success';
  return 'warning';
});

const visiblePreferences = computed(() =>
  preferences.value.filter((p) => p.visible),
);

const receiverLabel = computed(() => {
  if (!config.value.bound) return '尚未选择';
  return config.value.receiverName || config.value.openIdMasked || '已配置';
});

function maskOpenId(openId: string) {
  if (openId.length <= 10) return 'ou_…';
  return `${openId.slice(0, 6)}…${openId.slice(-4)}`;
}

function recipientLabel(item: FeishuRecipient) {
  return item.name
    ? `${item.name}（${maskOpenId(item.openId)}）`
    : maskOpenId(item.openId);
}

function resetCredentialForm() {
  formState.appId = config.value.appId || '';
  formState.appSecret = '';
  editingCredentials.value = !config.value.configured;
}

async function fetchRecipients() {
  if (!config.value.configured) return;
  recipientLoading.value = true;
  try {
    const result = await getFeishuRecipientsApi();
    recipients.value = result.items;
    recipientWarning.value = result.warning || '';
  } finally {
    recipientLoading.value = false;
  }
}

async function openFeishuModal() {
  formState.openId = config.value.receiverOpenId || '';
  formState.isEnabled = config.value.isEnabled;
  resetCredentialForm();
  feishuModalVisible.value = true;
  await fetchRecipients();
}

async function fetchData() {
  loading.value = true;
  loadFailed.value = false;
  try {
    const [channelConfig, preferenceList, wechatConfig, cardList] =
      await Promise.all([
        getFeishuChannelConfigApi(),
        getNotificationPreferencesApi(),
        getWechatSubscriptionConfigApi(),
        getReminderCardsApi(),
      ]);
    config.value = channelConfig;
    preferences.value = preferenceList;
    cards.value = cardList;
    wechat.value = wechatConfig;
    formState.isEnabled = channelConfig.isEnabled;
    formState.openId = channelConfig.receiverOpenId || '';
    resetCredentialForm();
  } catch {
    loadFailed.value = true;
  } finally {
    loading.value = false;
  }
}

async function handleSaveConfig() {
  if (editingCredentials.value) {
    if (!formState.appId.trim()) {
      message.warning('请填写飞书 App ID');
      return;
    }
    if (!formState.appSecret.trim()) {
      message.warning('请填写飞书 App Secret');
      return;
    }
  }
  const openId = formState.openId?.trim() || null;
  saving.value = true;
  try {
    config.value = await saveFeishuChannelConfigApi(
      editingCredentials.value
        ? {
            appId: formState.appId.trim(),
            appSecret: formState.appSecret.trim(),
          }
        : {
            isEnabled: openId ? (config.value.bound ? formState.isEnabled : 1) : 0,
            openId,
          },
    );
    formState.isEnabled = config.value.isEnabled;
    formState.openId = config.value.receiverOpenId || '';
    resetCredentialForm();
    await fetchRecipients();
    if (config.value.bound) {
      message.success('飞书通知已配置并绑定接收人');
    } else if (recipients.value.length > 1) {
      message.info('应用凭证有效，请选择通知接收人');
    } else {
      message.info('应用凭证有效，请配置通知接收人');
    }
  } finally {
    saving.value = false;
  }
}

async function handleTest() {
  if (!config.value.bound) {
    message.warning('请先选择通知接收人');
    return;
  }
  testing.value = true;
  try {
    await testFeishuChannelConfigApi();
    message.success('测试消息已发送，请在飞书中查看');
  } finally {
    testing.value = false;
  }
}

async function handleDelete() {
  deleting.value = true;
  try {
    await deleteFeishuChannelConfigApi();
    config.value = { bound: false, configured: false, isEnabled: 0 };
    recipients.value = [];
    recipientWarning.value = '';
    formState.isEnabled = 0;
    formState.openId = '';
    manualOpenId.value = false;
    resetCredentialForm();
    message.success('飞书配置已删除');
  } finally {
    deleting.value = false;
  }
}

async function toggle(
  key: string,
  row: { isEnabled: number },
  save: () => Promise<unknown>,
) {
  if (pending.has(key)) return;
  pending.add(key);
  const previous = row.isEnabled;
  row.isEnabled = previous === 1 ? 0 : 1;
  try {
    await save();
  } catch {
    row.isEnabled = previous;
  } finally {
    pending.delete(key);
  }
}

function toggleChannel(item: NotificationPreference, channel: ChannelState) {
  return toggle(`${item.bizType}:${channel.channel}`, channel, () =>
    updateNotificationPreferencesApi([{ ...item, channels: [channel] }]),
  );
}

function toggleCard(card: ReminderCard) {
  return toggle(card.cardKey, card, () =>
    setReminderCardApi(card.cardKey, card.isEnabled),
  );
}

onMounted(fetchData);
</script>

<template>
  <Spin :spinning="loading">
    <div v-if="loading || loadFailed" class="relative max-w-3xl space-y-4">
      <div :class="{ invisible: loadFailed }" aria-hidden="true">
        <Skeleton :paragraph="{ rows: 2 }" />
        <Card class="mt-4" :bordered="false">
          <Skeleton :paragraph="{ rows: 1 }" />
          <div class="reminder-cards">
            <div v-for="row in 6" :key="row" class="reminder-card">
              <Skeleton.Input size="small" />
            </div>
          </div>
          <Skeleton :paragraph="{ rows: 3 }" />
        </Card>
      </div>
      <div v-if="loadFailed" class="absolute inset-0 grid place-items-center">
        <Button @click="fetchData">重新加载通知设置</Button>
      </div>
    </div>
    <div v-else class="notification-setting max-w-3xl space-y-4">
      <!-- 飞书配置入口 -->
      <div
        class="feishu-entry flex cursor-pointer items-center justify-between rounded-md border border-gray-200 p-4 transition-colors hover:border-blue-300 dark:border-gray-700 dark:hover:border-blue-600"
        @click="openFeishuModal"
      >
        <div class="flex items-center gap-3">
          <span class="text-base font-medium">飞书通知</span>
          <Tag :color="feishuStatusColor">{{ feishuStatus }}</Tag>
        </div>
        <Button type="link" size="small">配置</Button>
      </div>

      <!-- 飞书配置弹窗 -->
      <Modal
        v-model:open="feishuModalVisible"
        title="飞书通知配置"
        :footer="null"
        width="560px"
        destroy-on-close
      >
        <Alert
          show-icon
          type="info"
          message="填写 App ID 和 App Secret 即可配置飞书通知"
          description="应用只有一个可见用户时会自动绑定；有多个用户时可直接选择。AIO Life 不会读取飞书消息。"
          class="mb-4"
        />
        <Form
          :model="formState"
          layout="vertical"
          data-enter-submit-scope
          @keydown.capture="
            (event: KeyboardEvent) =>
              handleEnterSubmit(event, handleSaveConfig, saving)
          "
        >
          <template v-if="!editingCredentials && config.configured">
            <Form.Item label="应用凭证">
              <div
                class="config-row rounded-md border border-gray-200 p-3 dark:border-gray-700"
              >
                <div class="min-w-0">
                  <div class="break-all text-sm">{{ config.appId }}</div>
                  <div class="mt-1 text-xs text-gray-500 dark:text-gray-400">
                    App Secret 已加密保存
                  </div>
                </div>
                <Button type="link" @click="editingCredentials = true">
                  更换应用
                </Button>
              </div>
            </Form.Item>
          </template>

          <template v-else>
            <Form.Item label="App ID" required>
              <Input
                v-model:value="formState.appId"
                autocomplete="off"
                placeholder="cli_xxxxxxxxxxxxxxxx"
              />
            </Form.Item>
            <Form.Item label="App Secret" required>
              <Input.Password
                v-model:value="formState.appSecret"
                autocomplete="new-password"
                placeholder="请输入当前应用的 App Secret"
              />
            </Form.Item>
            <Button
              v-if="config.configured"
              class="mb-4"
              @click="resetCredentialForm"
            >
              取消更换
            </Button>
          </template>

          <Form.Item v-if="config.configured && !editingCredentials" label="通知接收人">
            <div v-if="config.bound" class="mb-2 flex items-center gap-2">
              <Tag color="success">已绑定</Tag>
              <span class="text-sm">{{ receiverLabel }}</span>
              <span
                v-if="config.openIdMasked"
                class="text-xs text-gray-500 dark:text-gray-400"
              >
                {{ config.openIdMasked }}
              </span>
            </div>

            <Select
              v-if="!manualOpenId"
              v-model:value="formState.openId"
              :loading="recipientLoading"
              class="w-full"
              allow-clear
              placeholder="请选择应用可见用户"
              show-search
              :filter-option="true"
            >
              <Select.Option
                v-for="item in recipients"
                :key="item.openId"
                :value="item.openId"
              >
                {{ recipientLabel(item) }}
              </Select.Option>
            </Select>
            <Input
              v-else
              v-model:value="formState.openId"
              autocomplete="off"
              placeholder="ou_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
            />

            <Alert
              v-if="recipientWarning"
              class="mt-2"
              show-icon
              type="warning"
              :message="recipientWarning"
            />
            <Button
              class="mt-2 px-0"
              type="link"
              @click="manualOpenId = !manualOpenId"
            >
              {{ manualOpenId ? '返回用户列表' : '高级设置：手动填写 open_id' }}
            </Button>
          </Form.Item>

          <Form.Item v-if="!editingCredentials" label="启用飞书渠道">
            <div class="flex items-center gap-3">
              <Switch
                v-model:checked="formState.isEnabled"
                :checked-value="1"
                :un-checked-value="0"
                :disabled="!config.bound || !formState.openId"
              />
              <span class="text-sm text-gray-500 dark:text-gray-400">
                首次选择接收人后自动启用，清空接收人会停用
              </span>
            </div>
          </Form.Item>

          <div class="action-row">
            <Button type="primary" :loading="saving" @click="handleSaveConfig">
              {{ editingCredentials ? '验证并保存' : '保存设置' }}
            </Button>
            <Button
              :disabled="!config.bound"
              :loading="testing"
              @click="handleTest"
            >
              发送测试消息
            </Button>
            <Popconfirm
              v-if="config.configured"
              title="删除后将清除应用凭证和接收人，确定删除？"
              ok-text="删除"
              cancel-text="取消"
              @confirm="handleDelete"
            >
              <Button danger :loading="deleting">删除配置</Button>
            </Popconfirm>
          </div>
        </Form>
      </Modal>

      <div class="flex flex-wrap items-center justify-between gap-2">
        <span class="font-medium">微信通知</span>
        <span class="text-muted-foreground">{{
          !wechat.enabled
            ? '暂未开通订阅消息'
            : wechat.bound
              ? '请在微信小程序内订阅'
              : '请先通过微信登录绑定当前账号'
        }}</span>
      </div>

      <Card title="通知类型" :bordered="false">
        <div class="divide-y divide-gray-100 dark:divide-gray-700">
          <div v-for="item in visiblePreferences" :key="item.bizType">
            <div class="preference-row">
              <div class="preference-label">
                <div class="font-medium">{{ item.description }}</div>
              </div>
              <div class="channel-toggles">
                <div
                  v-for="ch in item.channels"
                  :key="ch.channel"
                  class="channel-item"
                >
                  <span class="channel-label">{{
                    CHANNEL_LABELS[ch.channel] || ch.channel
                  }}</span>
                  <Switch
                    :checked="ch.isEnabled === 1"
                    @change="toggleChannel(item, ch)"
                    :aria-label="item.description + CHANNEL_LABELS[ch.channel]"
                    :disabled="
                      ch.channel === 'WECHAT_MINI' &&
                      (!wechat.enabled || !wechat.bound)
                    "
                    size="small"
                  />
                </div>
              </div>
            </div>
            <div v-if="item.bizType === 'HOME_CARD_REMINDER'" class="pb-4">
              <div class="text-sm text-muted-foreground">
                {{
                  cards.length > 0
                    ? '每晚合并提醒已选卡片中未完成的项目'
                    : '暂无可提醒的首页概览卡片'
                }}
              </div>
              <div class="reminder-cards">
                <div
                  v-for="card in cards"
                  :key="card.cardKey"
                  class="reminder-card"
                >
                  <span>{{ card.title }}</span>
                  <Switch
                    :checked="card.isEnabled === 1"
                    :aria-label="`${card.title}未完成提醒`"
                    size="small"
                    @change="toggleCard(card)"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </Card>
    </div>
  </Spin>
</template>

<style scoped>
.reminder-cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 168px), 1fr));
  column-gap: 24px;
}

.reminder-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-height: 44px;
  overflow-wrap: anywhere;
}

.config-row,
.action-row,
.preference-row {
  display: flex;
  align-items: center;
}

.config-row {
  justify-content: space-between;
  gap: 16px;
}

.preference-row {
  justify-content: space-between;
  gap: 24px;
  min-height: 56px;
  padding: 12px 0;
}

.preference-label {
  flex-shrink: 0;
  min-width: 120px;
}

.channel-toggles {
  display: flex;
  align-items: center;
  gap: 20px;
  flex-wrap: wrap;
}

.channel-item {
  display: flex;
  align-items: center;
  gap: 6px;
}

.channel-label {
  font-size: 13px;
  color: #666;
}

.dark .channel-label {
  color: #aaa;
}

.action-row {
  flex-wrap: wrap;
  gap: 8px;
}

@media (max-width: 640px) {
  .config-row {
    align-items: flex-start;
    flex-direction: column;
  }

  .preference-row {
    flex-direction: column;
    align-items: flex-start;
    gap: 8px;
  }

  .channel-toggles {
    width: 100%;
    justify-content: space-between;
    gap: 12px 6px;
  }

  .action-row {
    align-items: stretch;
    flex-direction: column;
  }

  .action-row :deep(.ant-btn) {
    height: 44px;
    width: 100%;
  }
}
</style>
