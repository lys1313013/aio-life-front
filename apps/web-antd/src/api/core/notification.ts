import type { ApiRequests, HomeCardReminderVO } from '#/api/payload';

import { pickPayload } from '#/api/payload';
import { requestClient } from '#/api/request';

export interface FeishuChannelConfig {
  appId?: string;
  bound: boolean;
  configured: boolean;
  isEnabled: number;
  openIdMasked?: string;
  receiverOpenId?: string;
  receiverName?: string;
}

export type FeishuChannelSaveParams = ApiRequests['FeishuChannelSaveReq'];

export interface FeishuRecipient {
  name?: string;
  openId: string;
}

export interface FeishuRecipientList {
  items: FeishuRecipient[];
  warning?: string;
}

export interface ChannelState {
  channel: string;
  isEnabled: number;
}

export interface WechatSubscriptionConfig {
  enabled: boolean;
  bound: boolean;
  bizType: string;
  templateId: null | string;
}

export async function getWechatSubscriptionConfigApi() {
  return await requestClient.get<WechatSubscriptionConfig>(
    '/notification/channels/wechat-mini',
  );
}

export interface NotificationPreference {
  bizType: string;
  description: string;
  visible: boolean;
  channels: ChannelState[];
}

export async function getFeishuChannelConfigApi() {
  return await requestClient.get<FeishuChannelConfig>(
    '/notification/channels/feishu',
  );
}

export async function saveFeishuChannelConfigApi(
  data: ApiRequests['FeishuChannelSaveReq'],
) {
  return await requestClient.put<FeishuChannelConfig>(
    '/notification/channels/feishu',
    pickPayload('FeishuChannelSaveReq', data),
  );
}

export async function deleteFeishuChannelConfigApi() {
  return await requestClient.delete<void>('/notification/channels/feishu');
}

export async function getFeishuRecipientsApi() {
  return await requestClient.get<FeishuRecipientList>(
    '/notification/channels/feishu/recipients',
  );
}

export async function testFeishuChannelConfigApi() {
  return await requestClient.post<void>('/notification/channels/feishu/test');
}

export async function getNotificationPreferencesApi() {
  return await requestClient.get<NotificationPreference[]>(
    '/notification/preferences',
  );
}

export async function updateNotificationPreferencesApi(
  items: NotificationPreference[],
) {
  return await requestClient.put<NotificationPreference[]>(
    '/notification/preferences',
    pickPayload('NotificationPreferenceUpdateReq', {
      items: items.flatMap(({ bizType, channels }) =>
        channels.map(({ channel, isEnabled }) => ({
          bizType,
          channel,
          isEnabled,
        })),
      ),
    }),
  );
}

export type ReminderCard = HomeCardReminderVO & {
  cardKey: string;
  title: string;
};

export async function getReminderCardsApi() {
  const cards = await requestClient.get<HomeCardReminderVO[]>(
    '/notification/home-cards',
  );
  return cards.filter(
    (card): card is ReminderCard => !!card.cardKey && !!card.title,
  );
}

export function setReminderCardApi(key: string, isEnabled: number) {
  return requestClient.put<HomeCardReminderVO>(
    `/notification/home-cards/${encodeURIComponent(key)}`,
    pickPayload('HomeCardToggleReq', { isEnabled }),
  );
}
