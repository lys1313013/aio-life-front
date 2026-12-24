import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { reactive } from 'vue';

import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { rememberErrorStatus } from '#/api/request-error';

import MbtiSetting from './mbti-setting.vue';

const api = vi.hoisted(() => ({
  checkMbtiResult: vi.fn(),
  createMbtiTest: vi.fn(),
  deleteMbtiResult: vi.fn(),
  getMbtiById: vi.fn(),
  getMbtiHistory: vi.fn(),
  saveMbtiResult: vi.fn(),
}));
const first = '9007199254740993';
const second = '9007199254740994';
const user = reactive<{ userInfo: null | { id: string } }>({ userInfo: null });
const key = (id: string) => `mbti_pending_test:${id}`;
const pending = (testId: string) => ({
  testId,
  testUrl: `https://example.test/${testId}`,
});
const completed = {
  success: true,
  mbtiType: 'INTJ',
  matches: ['<a href="https://example.test">ENFP</a>', '<b>ENTP</b>'],
};

vi.mock('@vben/stores', () => ({ useUserStore: () => user }));
vi.mock('#/api/core/mbti', () => api);
vi.mock('@ant-design/icons-vue', () => ({
  ExperimentOutlined: { template: '<i />' },
  LinkOutlined: { template: '<i />' },
}));
vi.mock('#/components/app-modal', () => ({
  AppModal: { props: ['open'], template: '<div v-if="open"><slot /></div>' },
}));
vi.mock('ant-design-vue', () => {
  const container = { template: '<div><slot /></div>' };
  return {
    Button: { template: '<button><slot /></button>' },
    Card: container,
    Divider: container,
    Popconfirm: container,
    Spin: container,
    Table: {
      props: ['dataSource'],
      template:
        '<div><slot name="bodyCell" :column="{key: \'action\'}" :record="dataSource[0]" /></div>',
    },
    Tag: container,
    message: { error: vi.fn(), success: vi.fn() },
  };
});

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

enableAutoUnmount(afterEach);
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  vi.resetAllMocks();
  localStorage.clear();
  user.userInfo = { id: first };
  api.getMbtiHistory.mockResolvedValue([]);
  api.checkMbtiResult.mockResolvedValue({ success: true });
  api.createMbtiTest.mockResolvedValue({ success: true, ...pending('first') });
});
afterEach(() => {
  vi.useRealTimers();
  localStorage.clear();
});

it('清除旧全局进度，无账号不恢复，换号后只恢复本人并停止旧轮询', async () => {
  localStorage.setItem('mbti_pending_test', JSON.stringify(pending('legacy')));
  user.userInfo = null;
  const view = mount(MbtiSetting);
  expect(localStorage.getItem('mbti_pending_test')).toBeNull();
  expect(api.getMbtiHistory).not.toHaveBeenCalled();
  expect(api.checkMbtiResult).not.toHaveBeenCalled();
  user.userInfo = { id: first };
  await flushPromises();
  await view.get('button').trigger('click');
  await flushPromises();
  expect(localStorage.getItem(key(first))).toBe(
    JSON.stringify(pending('first')),
  );
  user.userInfo = { id: second };
  await vi.advanceTimersByTimeAsync(5000);
  expect(view.find('iframe').exists()).toBe(false);
  expect(api.checkMbtiResult).not.toHaveBeenCalled();
  user.userInfo = { id: first };
  await flushPromises();
  expect(api.checkMbtiResult).toHaveBeenCalledWith('first');
  expect(view.get('iframe').attributes('src')).toBe(pending('first').testUrl);
  await view.get('button').trigger('click');
  expect(localStorage.getItem(key(first))).toBeNull();
});

it('换号时旧查询和历史迟到，不能自动保存或覆盖当前账号', async () => {
  const old = deferred<typeof completed>();
  const oldHistory = deferred<{ mbtiType: string }[]>();
  api.checkMbtiResult.mockReturnValueOnce(old.promise);
  api.getMbtiHistory.mockReturnValueOnce(oldHistory.promise);
  localStorage.setItem(key(first), JSON.stringify(pending('first')));
  const view = mount(MbtiSetting);
  expect(view.find('iframe').exists()).toBe(false);
  user.userInfo = { id: second };
  old.resolve(completed);
  oldHistory.resolve([{ mbtiType: 'INTJ' }]);
  await flushPromises();
  await vi.advanceTimersByTimeAsync(5000);
  expect(view.text()).not.toContain('INTJ');
  expect(api.saveMbtiResult).not.toHaveBeenCalled();
  expect(api.checkMbtiResult).toHaveBeenCalledTimes(1);
  expect(localStorage.getItem(key(first))).not.toBeNull();
});

it('换号后旧创建响应不会写入新账号或启动轮询', async () => {
  const creation = deferred<object>();
  api.createMbtiTest.mockReturnValue(creation.promise);
  const view = mount(MbtiSetting);
  await view.get('button').trigger('click');
  user.userInfo = { id: second };
  creation.resolve({ success: true, ...pending('first') });
  await flushPromises();
  await vi.advanceTimersByTimeAsync(5000);
  expect(localStorage.getItem(key(second))).toBeNull();
  expect(api.checkMbtiResult).not.toHaveBeenCalled();
  expect(view.find('iframe').exists()).toBe(false);
});

it('自动保存只清理本人的进度，匹配内容以文本呈现', async () => {
  localStorage.setItem(key(first), JSON.stringify(pending('first')));
  localStorage.setItem(key(second), JSON.stringify(pending('second')));
  api.checkMbtiResult.mockResolvedValue(completed);
  const view = mount(MbtiSetting);
  await flushPromises();
  expect(api.saveMbtiResult).toHaveBeenCalledWith(
    expect.objectContaining({ testId: 'first', mbtiType: 'INTJ' }),
  );
  expect(localStorage.getItem(key(first))).toBeNull();
  expect(localStorage.getItem(key(second))).toBe(
    JSON.stringify(pending('second')),
  );
  expect(view.get('.matches-list').text()).toBe('ENFP<b>ENTP</b>');
  expect(view.find('.matches-list a, .matches-list b').exists()).toBe(false);
});

it('历史详情的匹配文案不会变成页面元素，非 HTTPS 报告不展示', async () => {
  const row = { id: first, mbtiType: 'INTJ' };
  api.getMbtiHistory.mockResolvedValue([row]);
  api.getMbtiById.mockResolvedValue({
    ...row,
    matches: { one: '<em>ENTP</em>' },
    resultsPage: 'data:text/plain,report',
  });
  const view = mount(MbtiSetting);
  await view.findAll('button')[1]!.trigger('click');
  await flushPromises();
  await view.get('button[type="link"]').trigger('click');
  await flushPromises();
  expect(view.get('.matches-list').text()).toBe('<em>ENTP</em>');
  expect(view.find('.matches-list em').exists()).toBe(false);
  expect(view.text()).not.toContain('查看完整分析报告');
});

it('归属失效后停止轮询并清理进度', async () => {
  const error = { code: 100_400 };
  rememberErrorStatus(error, 403);
  localStorage.setItem(key(first), JSON.stringify(pending('expired')));
  api.checkMbtiResult.mockRejectedValue(error);
  const view = mount(MbtiSetting);
  await flushPromises();
  await vi.advanceTimersByTimeAsync(5000);
  expect(api.checkMbtiResult).toHaveBeenCalledTimes(1);
  expect(view.text()).toContain('开始测试');
  expect(localStorage.getItem(key(first))).toBeNull();
});

it('保存响应迟到不能清理新账号的待测状态', async () => {
  const saving = deferred<void>();
  api.saveMbtiResult.mockReturnValueOnce(saving.promise);
  api.checkMbtiResult.mockResolvedValueOnce(completed);
  localStorage.setItem(key(first), JSON.stringify(pending('first')));
  localStorage.setItem(key(second), JSON.stringify(pending('second')));
  const view = mount(MbtiSetting);
  await flushPromises();
  expect(api.saveMbtiResult).toHaveBeenCalledTimes(1);
  user.userInfo = { id: second };
  saving.resolve();
  await flushPromises();
  expect(localStorage.getItem(key(second))).toBe(
    JSON.stringify(pending('second')),
  );
  expect(view.get('iframe').attributes('src')).toBe(pending('second').testUrl);
  expect(view.text()).not.toContain('INTJ');
});

it('同一测试的查询串行执行，取消后忽略迟到的完成结果', async () => {
  const result = deferred<typeof completed>();
  api.checkMbtiResult.mockReturnValueOnce(result.promise);
  const view = mount(MbtiSetting);
  await view.get('button').trigger('click');
  await flushPromises();
  await vi.advanceTimersByTimeAsync(15_000);
  expect(api.checkMbtiResult).toHaveBeenCalledTimes(1);
  await view.get('button').trigger('click');
  result.resolve(completed);
  await flushPromises();
  expect(api.saveMbtiResult).not.toHaveBeenCalled();
  expect(view.text()).toContain('开始测试');
});
