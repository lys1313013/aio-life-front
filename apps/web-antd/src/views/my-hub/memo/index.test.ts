import type { Memo } from '#/api/core/memo';

import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';

import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import Page from './index.vue';
import MemoEditorModal from './MemoEditorModal.vue';

const api = vi.hoisted(() => ({
  detail: vi.fn(),
  page: vi.fn(),
  remove: vi.fn(),
  update: vi.fn(),
}));
vi.mock('#/api/core/memo', () => ({
  deleteMemoApi: api.remove,
  getMemoApi: api.detail,
  getMemoPageApi: api.page,
  updateMemoApi: api.update,
}));
vi.mock('#/components/global-float-btn/index.vue', () => ({
  default: { template: '<div />' },
}));
vi.mock('#/components/ContentLoading.vue', () => ({
  default: { template: '<div role="status" />' },
}));
vi.mock('./MemoEditorModal.vue', () => ({
  default: { emits: ['saved'], template: '<div />' },
}));
vi.mock('ant-design-vue', () => ({
  Button: { template: '<button><slot /></button>' },
  Card: { template: '<article><slot /></article>' },
  Empty: { template: '<div />' },
  message: { success: vi.fn() },
  Popconfirm: {
    emits: ['confirm'],
    template: '<button data-remove @click="$emit(\'confirm\')">删除</button>',
  },
  Tooltip: { props: ['title'], template: '<slot />' },
}));

function row(id: string): Memo {
  return {
    content: `模拟正文${id}`,
    createTime: '2026-10-12 10:00:00',
    favorite: false,
    hiddenContent: false,
    id,
    title: `笔记${id}`,
    updateTime: '2026-10-12 10:00:00',
  };
}
const a = row('9007199254740993');
const b = row('9007199254740994');
const c = row('9007199254740995');

enableAutoUnmount(afterEach);
beforeEach(() => vi.resetAllMocks());

it('短页继续，失败只重试当前页，重叠 ID 不重复展示，空页终止', async () => {
  api.page
    .mockResolvedValueOnce({ items: [a], total: null })
    .mockRejectedValueOnce(new Error('模拟失败'))
    .mockResolvedValueOnce({ items: [a, b], total: null })
    .mockResolvedValueOnce({ items: [], total: null });
  const wrapper = mount(Page);
  await flushPromises();
  expect(api.page).toHaveBeenCalledExactlyOnceWith(1, 24);
  const more = () => wrapper.get('.memo-page > .text-center button');
  await more().trigger('click');
  await flushPromises();
  expect(wrapper.get('article').text()).toContain(a.title);
  expect(more().text()).toBe('重试加载');
  await more().trigger('click');
  await flushPromises();
  expect(wrapper.findAll('article')).toHaveLength(2);
  await more().trigger('click');
  await flushPromises();
  expect(api.page.mock.calls.map(([page]) => page)).toEqual([1, 2, 2, 3]);
  expect(wrapper.text()).not.toContain('加载更多');
});

it('编辑补读单条，新增只校正首页且保留后页', async () => {
  api.page
    .mockResolvedValueOnce({ items: [a], total: 2 })
    .mockResolvedValueOnce({ items: [b], total: 2 })
    .mockResolvedValueOnce({ items: [c], total: 3 });
  const saved = { ...b, content: '新正文' };
  api.detail.mockResolvedValueOnce(saved);
  const wrapper = mount(Page);
  await flushPromises();
  await wrapper.get('.memo-page > .text-center button').trigger('click');
  await flushPromises();
  const modal = wrapper.getComponent(MemoEditorModal);
  modal.vm.$emit('saved', saved);
  await flushPromises();
  expect(api.detail).toHaveBeenCalledExactlyOnceWith(b.id);
  expect(api.page).toHaveBeenCalledTimes(2);
  expect(wrapper.get('article').text()).toContain(saved.content);
  modal.vm.$emit('saved', { ...c, id: '' });
  await flushPromises();
  expect(api.page.mock.calls.map(([page]) => page)).toEqual([1, 2, 1]);
  expect(wrapper.findAll('article')).toHaveLength(3);
  expect(wrapper.text()).toContain(saved.content);
  expect(wrapper.text()).not.toContain('加载更多');
});

it('删除使后续页边界前移，晚返回的旧页不能复活已删除项', async () => {
  let resolve!: (data: unknown) => void;
  api.page
    .mockResolvedValueOnce({ items: [a, b], total: 3 })
    .mockImplementationOnce(
      () =>
        new Promise((done) => {
          resolve = done;
        }),
    )
    .mockResolvedValueOnce({ items: [b, c], total: 2 });
  api.remove.mockResolvedValueOnce(true);
  const wrapper = mount(Page);
  await flushPromises();
  await wrapper.get('.memo-page > .text-center button').trigger('click');
  await wrapper.get('button[data-remove]').trigger('click');
  await flushPromises();
  resolve({ items: [a, c], total: 3 });
  await flushPromises();
  expect(wrapper.text()).not.toContain(a.title);
  await wrapper.get('.memo-page > .text-center button').trigger('click');
  await flushPromises();
  expect(api.page.mock.calls.map(([page]) => page)).toEqual([1, 2, 1]);
  expect(wrapper.findAll('article')).toHaveLength(2);
  expect(wrapper.text()).toContain(c.title);
  expect(wrapper.text()).not.toContain(a.title);
});

it('新增校正首页期间允许编辑与删除，迟到的旧首页不丢新条目也不覆盖修改', async () => {
  let release!: (data: unknown) => void;
  api.page
    .mockResolvedValueOnce({ items: [a, b], total: 4 })
    .mockImplementationOnce(
      () =>
        new Promise((done) => {
          release = done;
        }),
    );
  api.remove.mockResolvedValueOnce(true);
  api.detail.mockResolvedValueOnce({ ...b, content: '最后编辑的正文' });
  const wrapper = mount(Page);
  await flushPromises();
  const modal = wrapper.getComponent(MemoEditorModal);
  modal.vm.$emit('saved', { ...c, id: '' });
  await wrapper.get('button[data-remove]').trigger('click');
  modal.vm.$emit('saved', { ...b, content: '最后编辑的正文' });
  await flushPromises();
  release({ items: [c, a, b], total: 5 });
  await flushPromises();
  expect(wrapper.findAll('article')).toHaveLength(2);
  expect(wrapper.get('article').text()).toContain('最后编辑的正文');
  expect(wrapper.text()).toContain(c.title);
  expect(wrapper.text()).not.toContain(a.title);
  expect(wrapper.text()).toContain('加载更多');
  expect(api.page.mock.calls.map(([page]) => page)).toEqual([1, 1]);
});

it('补查失败保留草稿，重试只同步对应 ID，其他笔记可继续收藏', async () => {
  api.page.mockResolvedValueOnce({ items: [a, b], total: 2 });
  api.detail
    .mockRejectedValueOnce(new Error('模拟单条查询失败'))
    .mockResolvedValueOnce({ ...a, content: '已同步的正文' });
  api.update.mockResolvedValueOnce(true);
  const wrapper = mount(Page);
  await flushPromises();
  wrapper
    .getComponent(MemoEditorModal)
    .vm.$emit('saved', { ...a, content: '已保存的草稿' });
  await flushPromises();
  expect(wrapper.text()).toContain('已保存的草稿');
  await wrapper
    .findAll('article')[1]!
    .get('[aria-label="收藏笔记"]')
    .trigger('click');
  await wrapper.get('[aria-label="重试同步笔记"]').trigger('click');
  await flushPromises();
  expect(wrapper.text()).toContain('已同步的正文');
  expect(
    wrapper.get('[aria-label="取消收藏"]').attributes('aria-pressed'),
  ).toBe('true');
  expect(wrapper.find('[aria-label="重试同步笔记"]').exists()).toBe(false);
  expect(api.page).toHaveBeenCalledTimes(1);
  expect(api.detail.mock.calls).toEqual([[a.id], [a.id]]);
});

it('新增重读和收藏写入交错时保留乐观状态，失败只回退相应记录', async () => {
  let release!: (data: unknown) => void;
  let fail!: (error: Error) => void;
  api.page
    .mockResolvedValueOnce({ items: [a, b], total: 2 })
    .mockImplementationOnce(
      () =>
        new Promise((done) => {
          release = done;
        }),
    );
  api.update
    .mockImplementationOnce(
      () =>
        new Promise((_, reject) => {
          fail = reject;
        }),
    )
    .mockResolvedValueOnce(true);
  const wrapper = mount(Page);
  await flushPromises();
  const [first, second] = wrapper.findAll('[aria-label="收藏笔记"]');
  await first!.trigger('click');
  await second!.trigger('click');
  wrapper.getComponent(MemoEditorModal).vm.$emit('saved', { ...c, id: '' });
  release({ items: [c, a, b], total: 3 });
  await flushPromises();
  expect(wrapper.findAll('[aria-label="取消收藏"]')).toHaveLength(2);
  fail(new Error('模拟写入失败'));
  await flushPromises();
  expect(wrapper.findAll('[aria-label="取消收藏"]')).toHaveLength(1);
  expect(
    wrapper
      .findAll('article')
      .find((el) => el.text().includes(b.title))!
      .find('[aria-label="取消收藏"]')
      .exists(),
  ).toBe(true);
});
