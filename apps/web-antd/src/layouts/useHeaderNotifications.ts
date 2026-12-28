import type { NotificationItem } from '@vben/layouts';

import { computed, ref, watch } from 'vue';

import { useAccessStore, useUserStore } from '@vben/stores';
import { formatDate } from '@vben/utils';

import {
  getMessagePageApi,
  getUnreadCountApi,
  isSystemMessage,
  markAllAsReadApi,
  markAsReadApi,
  SYSTEM_CONVERSATION_ID,
} from '#/api/core/message';
import { getUserBasicInfoApi } from '#/api/core/user';

interface NotificationSession {
  avatars: Map<string, Promise<string>>;
  lastCount: number;
  owner: string;
  revision: number;
}

export function useHeaderNotifications() {
  const access = useAccessStore();
  const user = useUserStore();
  const notifications = ref<NotificationItem[]>([]);
  const unreadCount = ref(0);
  let session: NotificationSession | undefined;

  // 过期弹窗保留布局。即便同一账号重新登录，也不能接收旧会话的回包。
  watch(
    [
      () => access.accessToken,
      () => access.loginExpired,
      () => user.userInfo?.userId || user.userInfo?.id,
    ],
    ([token, expired, owner], _, onCleanup) => {
      notifications.value = [];
      unreadCount.value = 0;
      if (!token || expired || !owner) return;

      session = { avatars: new Map(), lastCount: -1, owner, revision: 0 };
      const timer = setInterval(pollUnread, 30_000);
      onCleanup(() => {
        session = undefined;
        clearInterval(timer);
      });
      void refreshNotifications();
    },
    { flush: 'sync', immediate: true },
  );

  function senderAvatar(current: NotificationSession, sender: string) {
    const cached = current.avatars.get(sender);
    if (cached) return cached;
    // 同一批消息也会并行处理。先存入在途请求，失败不缓存，下次刷新可重试。
    const request = getUserBasicInfoApi(sender)
      .then((info) => info.avatar || '')
      .catch(() => {
        current.avatars.delete(sender);
        return '';
      });
    current.avatars.set(sender, request);
    return request;
  }

  async function refreshNotifications() {
    const current = session;
    if (!current) return;
    const revision = ++current.revision;
    try {
      const { items, total } = await getMessagePageApi({
        isRead: false,
        page: 1,
        pageSize: 20,
      });
      if (session !== current || current.revision !== revision) return;
      const rows = await Promise.all(
        items
          .filter((m) => m.receiverId === current.owner && !m.isRead)
          .map(async (msg) => {
            const system = isSystemMessage(msg);
            const sender = system ? undefined : msg.senderId;
            const avatar =
              msg.avatar || (sender ? await senderAvatar(current, sender) : '');
            return {
              avatar,
              date: formatDate(msg.createTime),
              id: msg.id,
              isRead: false,
              link: system
                ? `/message?userId=${SYSTEM_CONVERSATION_ID}${msg.weeklyStart ? `&weekly=${encodeURIComponent(msg.id)}` : ''}`
                : `/message?userId=${msg.senderId}`,
              message: msg.content,
              title:
                msg.title || (system ? '系统通知' : `User ${msg.senderId}`),
            };
          }),
      );
      if (session !== current || current.revision !== revision) return;
      notifications.value = rows;
      unreadCount.value = total;
      current.lastCount = total;
    } catch {
      // 请求层已提示。只保留当前会话已有的通知。
    }
  }

  async function pollUnread() {
    const current = session;
    if (!current) return;
    const revision = current.revision;
    try {
      const { count } = await getUnreadCountApi();
      if (session !== current || current.revision !== revision) return;
      unreadCount.value = count;
      if (count === 0) {
        current.revision++;
        notifications.value = [];
        current.lastCount = 0;
      } else if (count !== current.lastCount) {
        await refreshNotifications();
      }
    } catch {
      // 未读数轮询失败，保留当前内容，等待下个周期。
    }
  }

  async function markRead(id?: number | string) {
    const current = session;
    if (!current) return;
    try {
      if (id === undefined) await markAllAsReadApi();
      else await markAsReadApi(String(id));
      if (session === current) await refreshNotifications();
    } catch {
      // 请求层已提示。
    }
  }

  function remove(id: number | string) {
    notifications.value = notifications.value.filter((item) => item.id !== id);
  }

  return {
    markRead,
    notifications,
    refreshNotifications,
    remove,
    showDot: computed(() => unreadCount.value > 0),
  };
}
