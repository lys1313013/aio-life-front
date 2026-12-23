import { effectScope } from 'vue';
import { expect, it, vi } from 'vitest';
import type { UserTag } from '#/api/core/expense-tag';
import { notifyTag } from './expense-tag-events';
import { useExpenseTags } from './use-expense-tags';

const list = vi.hoisted(() => vi.fn());
vi.mock('#/api/core/expense-tag', () => ({ listExpenseTags: list }));
vi.mock('@vben/stores', () => ({
  useAccessStore: () => ({ accessToken: 'test' }),
}));

it('目录首载期间的新增、修改和删除覆盖旧结果且不丢失其他标签', async () => {
  const tag = (id: string, name: string): UserTag => ({
    id,
    name,
    scope: 'GLOBAL',
    bizTypes: [],
    isEnabled: 1,
    sortOrder: 0,
    color: null,
    icon: null,
    remark: null,
  });
  const scope = effectScope();
  try {
    const { catalog, load } = scope.run(() => useExpenseTags())!;
    list.mockResolvedValue([
      tag('1', '保留'),
      tag('2', '旧'),
      tag('3', '删除'),
    ]);
    const current = load();
    expect(load()).toBe(current);
    notifyTag(tag('2', '新'));
    notifyTag(tag('3', '删除'), true);
    notifyTag(tag('4', '新增'));
    await current;
    expect(catalog.value.map((t) => t.name)).toEqual(['保留', '新', '新增']);
  } finally {
    scope.stop();
  }
});
