import { effectScope, reactive } from 'vue';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useHeaderNotifications } from './useHeaderNotifications';

const access = reactive<{ accessToken: null | string; loginExpired: boolean }>({
  accessToken: null,
  loginExpired: false,
});
const user = reactive({ userInfo: { userId: '1' } });
const page = vi.fn();
const count = vi.fn();
const avatar = vi.fn();
const read = vi.fn();

vi.mock('@vben/stores', () => ({
  useAccessStore: () => access,
  useUserStore: () => user,
}));
vi.mock('@vben/utils', () => ({ formatDate: (value: string) => value }));
vi.mock('#/api/core/message', () => ({
  getMessagePageApi: () => page(),
  getUnreadCountApi: () => count(),
  isSystemMessage: () => false,
  markAllAsReadApi: () => read(),
  markAsReadApi: (id: string) => read(id),
  SYSTEM_CONVERSATION_ID: 'system',
}));
vi.mock('#/api/core/user', () => ({
  getUserBasicInfoApi: (id: string) => avatar(id),
}));

function messages(receiverId: string, content: string) {
  return {
    items: [
      {
        content,
        createTime: '2026-12-26 10:00:00',
        id: '9007199254741111',
        isRead: false,
        receiverId,
        senderId: '77',
        title: content,
      },
    ],
    total: 1,
  };
}

function pending<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

describe('顶部通知随登录会话隔离', () => {
  let scope: ReturnType<typeof effectScope>;
  const start = () => scope.run(useHeaderNotifications)!;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.resetAllMocks();
    scope = effectScope();
    access.accessToken = 'fixture-A';
    access.loginExpired = false;
    user.userInfo.userId = '1';
    avatar.mockResolvedValue({ avatar: 'avatar-A' });
  });

  afterEach(() => {
    scope.stop();
    vi.useRealTimers();
  });

  it('只展示当前收件人的未读通知，不为其他账号或已读消息请求头像', async () => {
    const own = messages('1', '当前通知').items[0]!;
    page.mockResolvedValueOnce({
      items: [
        {
          ...own,
          content: '其他账号',
          id: '2',
          receiverId: '2',
          senderId: '88',
        },
        { ...own, content: '已读', id: '3', isRead: true, senderId: '99' },
        own,
      ],
      total: 1,
    });
    const header = start();
    await vi.advanceTimersByTimeAsync(0);
    expect(header.notifications.value.map((row) => row.message)).toEqual([
      '当前通知',
    ]);
    expect(avatar).toHaveBeenCalledExactlyOnceWith('77');
  });

  it('同一发送人的未读消息和重叠刷新共用请求，失败后可重新读取', async () => {
    const batch = messages('1', '模拟消息');
    batch.items = Array.from({ length: 20 }, (_, index) => ({
      ...batch.items[0]!,
      id: String(9_007_199_254_740_993n + BigInt(index)),
    }));
    page.mockResolvedValue({ ...batch, total: batch.items.length });
    const pendingAvatar = pending<{ avatar: string }>();
    avatar.mockReturnValueOnce(pendingAvatar.promise);
    const header = start();
    await vi.advanceTimersByTimeAsync(0);
    const refresh = header.refreshNotifications();
    await vi.advanceTimersByTimeAsync(0);
    expect(avatar).toHaveBeenCalledExactlyOnceWith('77');
    pendingAvatar.resolve({ avatar: 'shared' });
    await refresh;
    expect(header.notifications.value).toHaveLength(20);
    expect(
      header.notifications.value.every((row) => row.avatar === 'shared'),
    ).toBe(true);
    await header.refreshNotifications();
    expect(avatar).toHaveBeenCalledTimes(1);
    avatar.mockRejectedValueOnce(new Error('模拟失败'));
    access.accessToken = 'fixture-new';
    await vi.advanceTimersByTimeAsync(0);
    expect(avatar).toHaveBeenCalledTimes(2);
    expect(header.notifications.value[0]?.avatar).toBe('');
    await header.refreshNotifications();
    expect(avatar).toHaveBeenCalledTimes(3);
    expect(header.notifications.value[0]?.avatar).toBe('avatar-A');
  });

  it('过期立即清空，换号首次加载失败不显示旧通知，刷新使用新头像', async () => {
    page.mockResolvedValueOnce(messages('1', 'A'));
    const header = start();
    await vi.advanceTimersByTimeAsync(0);
    expect(header.notifications.value[0]?.message).toBe('A');
    expect(header.showDot.value).toBe(true);
    access.accessToken = null;
    expect(header.notifications.value).toEqual([]);
    expect(header.showDot.value).toBe(false);
    access.loginExpired = true;
    access.accessToken = 'fixture-B';
    user.userInfo.userId = '2';
    await vi.advanceTimersByTimeAsync(30_000);
    expect(count).not.toHaveBeenCalled();
    expect(page).toHaveBeenCalledTimes(1);
    page.mockRejectedValueOnce(new Error('模拟失败'));
    access.loginExpired = false;
    await vi.advanceTimersByTimeAsync(0);
    expect(header.notifications.value).toEqual([]);
    expect(header.showDot.value).toBe(false);
    avatar.mockResolvedValueOnce({ avatar: 'avatar-B' });
    page.mockResolvedValueOnce(messages('2', 'B'));
    await header.refreshNotifications();
    expect(header.notifications.value[0]).toMatchObject({
      avatar: 'avatar-B',
      message: 'B',
    });
  });

  it('同号重登忽略旧列表、已读回执和未读数，卸载后停止轮询', async () => {
    const old = pending<ReturnType<typeof messages>>();
    const poll = pending<{ count: number }>();
    const write = pending<void>();
    page
      .mockReturnValueOnce(old.promise)
      .mockResolvedValueOnce(messages('1', '新'));
    count.mockReturnValueOnce(poll.promise);
    read.mockReturnValueOnce(write.promise);
    const header = start();
    await vi.advanceTimersByTimeAsync(30_000);
    const marking = header.markRead('9007199254741111');
    access.accessToken = 'fixture-renewed';
    await vi.advanceTimersByTimeAsync(0);
    old.resolve(messages('1', '旧'));
    poll.resolve({ count: 0 });
    write.resolve();
    await marking;
    await vi.advanceTimersByTimeAsync(0);
    expect(header.notifications.value[0]?.message).toBe('新');
    expect(header.showDot.value).toBe(true);
    expect(page).toHaveBeenCalledTimes(2);
    scope.stop();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(count).toHaveBeenCalledTimes(1);
  });

  it('旧头像请求晚于新账号返回，不能回写正文或污染新账号缓存', async () => {
    const old = pending<{ avatar: string }>();
    avatar
      .mockReturnValueOnce(old.promise)
      .mockResolvedValue({ avatar: 'avatar-B' });
    page
      .mockResolvedValueOnce(messages('1', 'A'))
      .mockResolvedValue(messages('2', 'B'));
    const header = start();
    await vi.advanceTimersByTimeAsync(0);
    expect(avatar).toHaveBeenCalledTimes(1);
    user.userInfo.userId = '2';
    await vi.advanceTimersByTimeAsync(0);
    old.resolve({ avatar: 'avatar-A' });
    await vi.advanceTimersByTimeAsync(0);
    expect(header.notifications.value[0]?.message).toBe('B');
    await header.refreshNotifications();
    expect(header.notifications.value[0]?.avatar).toBe('avatar-B');
    expect(avatar).toHaveBeenCalledTimes(2);
  });
});
