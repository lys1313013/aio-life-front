<script setup lang="ts">
import type {
  ChannelState,
  NotificationPreference,
  ReminderCard,
  WechatSubscriptionConfig,
} from '#/api/core/notification';

import { computed, onMounted, ref } from 'vue';

import { Button, Card, Skeleton, Spin, Switch } from 'ant-design-vue';

import {
  getNotificationPreferencesApi,
  getReminderCardsApi,
  getWechatSubscriptionConfigApi,
  setReminderCardApi,
  updateNotificationPreferencesApi,
} from '#/api/core/notification';

const CHANNEL_LABELS: Record<string, string> = {
  STATION: '站内',
  EMAIL: '邮件',
  WECHAT_MINI: '微信',
};

const loading = ref(false);
const pending = new Set<string>();
const cards = ref<ReminderCard[]>([]);
const loadFailed = ref(false);
const preferences = ref<NotificationPreference[]>([]);
const wechat = ref<WechatSubscriptionConfig>({
  enabled: false,
  bound: false,
  bizType: 'HOME_CARD_REMINDER',
  templateId: null,
});
const visiblePreferences = computed(() =>
  preferences.value.filter((p) => p.visible),
);

async function fetchData() {
  loading.value = true;
  loadFailed.value = false;
  try {
    const [preferenceList, wechatConfig, cardList] = await Promise.all([
      getNotificationPreferencesApi(),
      getWechatSubscriptionConfigApi(),
      getReminderCardsApi(),
    ]);
    preferences.value = preferenceList;
    cards.value = cardList;
    wechat.value = wechatConfig;
  } catch {
    loadFailed.value = true;
  } finally {
    loading.value = false;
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
        <Skeleton :title="false" :paragraph="{ rows: 1 }" />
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

.preference-row {
  display: flex;
  align-items: center;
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

@media (max-width: 640px) {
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
}
</style>
