import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { reactive } from 'vue';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import MessagePage from './index.vue';

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  getMessages: vi.fn(),
  getConversations: vi.fn(),
  getUser: vi.fn(),
  isMobile: { value: false },
  markRead: vi.fn(),
  push: vi.fn(),
  query: {} as Record<string, string>,
  remove: vi.fn(),
}));

vi.mock('vue-router', () => ({
  useRoute: () => ({ query: mocks.query }),
  useRouter: () => ({ push: mocks.push, replace: vi.fn() }),
}));
vi.mock('@vben/preferences', () => ({
  usePreferences: () => ({ isMobile: mocks.isMobile }),
}));
vi.mock('@vben/stores', () => ({
  useUserStore: () => ({ userInfo: { userId: '1' } }),
}));
vi.mock('ant-design-vue', () => ({
  message: { error: vi.fn(), success: vi.fn() },
}));
vi.mock('#/api/core/message', () => ({
  createMessageApi: mocks.create,
  deleteConversationApi: mocks.remove,
  deleteMessageApi: vi.fn(),
  getConversationMessagesApi: mocks.getMessages,
  getConversationsApi: mocks.getConversations,
  isSystemMessage: (message: { type?: number }) => message.type === 0,
  markConversationReadApi: mocks.markRead,
  SYSTEM_CONVERSATION_ID: 'system',
}));
vi.mock('#/api/core/user', () => ({ getUserBasicInfoApi: mocks.getUser }));
vi.mock('./components/ConversationList.vue', () => ({
  default: {
    name: 'ConversationList',
    props: ['conversations', 'selectedUserId'],
    emits: ['select', 'delete'],
    template: '<div data-testid="conversations" />',
  },
}));
vi.mock('./components/ChatWindow.vue', () => ({
  default: {
    name: 'ChatWindow',
    props: [
      'draft',
      'messages',
      'readOnly',
      'sending',
      'targetId',
      'targetName',
    ],
    emits: ['send', 'delete', 'back', 'update-draft'],
    template: '<div data-testid="chat" />',
  },
}));

enableAutoUnmount(afterEach);
beforeEach(() => {
  vi.clearAllMocks();
  mocks.query = {};
  mocks.isMobile.value = false;
  mocks.getConversations.mockResolvedValue({
    items: [{ userId: '2', username: '好友', unreadCount: 1 }],
    total: null,
  });
  mocks.getMessages.mockResolvedValue([
    {
      id: '10',
      senderId: '2',
      receiverId: '1',
      content: '你好',
      isRead: false,
      createTime: '2026-10-04T10:00:00',
    },
  ]);
  mocks.getUser.mockResolvedValue({ nickname: '好友', avatar: '' });
  mocks.markRead.mockResolvedValue(undefined);
});

describe('普通消息中心', () => {
  it.each([false, true])(
    '旧 AI 会话链接仍显示私信列表（移动端：%s）',
    async (mobile) => {
      mocks.isMobile.value = mobile;
      mocks.query = { conversationId: 'old-session' };
      const wrapper = mount(MessagePage);
      await flushPromises();

      const list = wrapper.findComponent({ name: 'ConversationList' });
      expect(list.props('conversations')).toEqual([
        expect.objectContaining({
          userId: '2',
          username: '好友',
          unreadCount: 1,
        }),
      ]);
      expect(mocks.getMessages).not.toHaveBeenCalled();
      expect(wrapper.findComponent({ name: 'ChatWindow' }).exists()).toBe(
        false,
      );
      list.vm.$emit('select', '2');
      expect(mocks.push).toHaveBeenCalledWith({
        query: { conversationId: undefined, userId: '2' },
      });
    },
  );

  it('移动端私信支持已读、发送和返回列表', async () => {
    mocks.isMobile.value = true;
    mocks.query = { userId: '2' };
    mocks.create.mockResolvedValue({
      id: '11',
      senderId: '1',
      receiverId: '2',
      content: '收到',
      isRead: true,
      createTime: '2026-10-04T10:01:00',
    });
    const wrapper = mount(MessagePage);
    await flushPromises();

    expect(wrapper.findComponent({ name: 'ConversationList' }).exists()).toBe(
      false,
    );
    expect(mocks.markRead).toHaveBeenCalledWith('2', '10');
    const chat = wrapper.findComponent({ name: 'ChatWindow' });
    chat.vm.$emit('update-draft', '2', '收到');
    chat.vm.$emit('send', '2', '收到');
    await flushPromises();
    expect(mocks.create).toHaveBeenCalledWith({
      receiverId: '2',
      content: '收到',
      title: 'Chat Message',
      type: 1,
    });
    expect(chat.props('messages')).toHaveLength(2);
    expect(chat.props('sending')).toBe(false);
    expect(chat.props('draft')).toBe('');

    chat.vm.$emit('back');
    expect(mocks.push).toHaveBeenCalledWith({
      query: { userId: undefined, conversationId: undefined },
    });
  });

  it('切换会话保留各自草稿，同会话发送失败与并发不会清空输入', async () => {
    mocks.query = reactive({ userId: '2' });
    let rejectSend!: (error: Error) => void;
    mocks.create.mockReturnValueOnce(
      new Promise((_, reject) => {
        rejectSend = reject;
      }),
    );
    const wrapper = mount(MessagePage);
    const chat = () => wrapper.getComponent({ name: 'ChatWindow' });
    chat().vm.$emit('update-draft', '2', 'A 的消息');
    await flushPromises();
    chat().vm.$emit('send', '2', 'A 的消息');
    chat().vm.$emit('update-draft', '2', 'A 的下一条消息');
    chat().vm.$emit('send', '2', 'A 的下一条消息');
    expect(mocks.create).toHaveBeenCalledOnce();

    mocks.query.userId = '3';
    await flushPromises();
    expect(chat().props('draft')).toBe('');
    expect(chat().props('sending')).toBe(false);
    chat().vm.$emit('update-draft', '3', 'B 的消息');
    rejectSend(new Error('offline'));
    await flushPromises();
    expect(chat().props('draft')).toBe('B 的消息');

    mocks.query.userId = '2';
    await flushPromises();
    expect(chat().props('draft')).toBe('A 的下一条消息');
    expect(chat().props('sending')).toBe(false);
  });

  it('删除会话只发送一次删除请求', async () => {
    mocks.remove.mockResolvedValue(undefined);
    const wrapper = mount(MessagePage);
    await flushPromises();
    wrapper.findComponent({ name: 'ConversationList' }).vm.$emit('delete', '2');
    await flushPromises();
    expect(mocks.remove).toHaveBeenCalledOnce();
    expect(mocks.remove).toHaveBeenCalledWith('2');
    expect(mocks.getMessages).not.toHaveBeenCalled();
  });

  it('系统通知归入固定会话且不可发送', async () => {
    mocks.query = { userId: 'system' };
    mocks.getMessages.mockResolvedValue([
      {
        id: '20',
        type: 0,
        receiverId: '1',
        title: '系统通知',
        content: '维护提醒',
        isRead: false,
        createTime: '2026-10-04T10:00:00',
      },
    ]);
    const wrapper = mount(MessagePage);
    await flushPromises();

    expect(mocks.markRead).toHaveBeenCalledWith('system', '20');
    expect(mocks.getUser).not.toHaveBeenCalled();
    const chat = wrapper.findComponent({ name: 'ChatWindow' });
    expect(chat.props('readOnly')).toBe(true);
    expect(chat.props('targetName')).toBe('系统通知');
    expect(chat.props('messages')).toHaveLength(1);
  });
});
