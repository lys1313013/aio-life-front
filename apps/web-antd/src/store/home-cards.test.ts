import { reactive } from 'vue';

import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useHomeCardsStore } from './home-cards';

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  toggle: vi.fn(),
  order: vi.fn(),
  reset: vi.fn(),
  user: { userInfo: { id: 'A' } },
}));
vi.mock('@vben/stores', () => ({ useUserStore: () => mocks.user }));
vi.mock('#/api/core/home-cards', () => ({
  getHomeCards: mocks.get,
  toggleHomeCard: mocks.toggle,
  orderHomeCards: mocks.order,
  resetHomeCards: mocks.reset,
}));
const items = [
  {
    cardKey: 'section.goal',
    group: 'section',
    title: '目标',
    icon: 'lucide:crosshair',
    isEnabled: 1,
    sortOrder: 0,
  },
  {
    cardKey: 'section.movie',
    group: 'section',
    title: '观影',
    icon: 'svg:watch-display-play',
    isEnabled: 1,
    sortOrder: 1,
  },
];
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: Error) => void;
  const promise = new Promise<T>((done, fail) => {
    resolve = done;
    reject = fail;
  });
  return { promise, resolve, reject };
}

beforeEach(() => {
  setActivePinia(createPinia());
  vi.clearAllMocks();
  mocks.user = reactive({ userInfo: { id: 'A' } });
  mocks.get.mockResolvedValue(items);
});
describe('首页卡片偏好', () => {
  it('读取失败禁止写入，重试后恢复', async () => {
    const store = useHomeCardsStore();
    mocks.get.mockRejectedValueOnce(new Error('network'));
    await store.load();
    expect(store.ready).toBe(false);
    expect(await store.toggle('section.goal', false)).toBe(false);
    expect(mocks.toggle).not.toHaveBeenCalled();
    await store.load();
    expect(store.enabled('section.goal')).toBe(true);
  });
  it('账号切换丢弃迟到读取且清除旧偏好', async () => {
    let finish!: (value: typeof items) => void;
    mocks.get.mockReturnValueOnce(
      new Promise((done) => {
        finish = done;
      }),
    );
    const store = useHomeCardsStore();
    const run = store.load();
    mocks.user.userInfo.id = 'B';
    finish(items);
    await run;
    expect(store.ready).toBe(false);
    expect(store.items).toEqual([]);
  });
  it('立即切换并隔离同卡写入，失败只回退当前卡', async () => {
    const store = useHomeCardsStore();
    await store.load();
    const first = deferred<typeof items>();
    const second = deferred<typeof items>();
    mocks.toggle
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise);

    const savingGoal = store.toggle('section.goal', false);
    expect(store.enabled('section.goal')).toBe(false);
    expect(store.working.has('section.goal')).toBe(true);
    expect(await store.toggle('section.goal', true)).toBe(false);
    const savingMovie = store.toggle('section.movie', false);
    expect(store.enabled('section.movie')).toBe(false);

    second.resolve(items);
    await expect(savingMovie).resolves.toBe(true);
    first.reject(new Error('network'));
    await expect(savingGoal).rejects.toThrow('network');
    expect(store.enabled('section.goal')).toBe(true);
    expect(store.enabled('section.movie')).toBe(false);
    expect(store.working.size).toBe(0);
  });

  it('并发排序只接收所属字段，迟到的读取不覆盖写入', async () => {
    const store = useHomeCardsStore();
    await store.load();
    const initialRead = deferred<typeof items>();
    const toggle = deferred<typeof items>();
    mocks.get.mockReturnValueOnce(initialRead.promise);
    mocks.toggle.mockReturnValueOnce(toggle.promise);
    const reading = store.load();
    const writing = store.toggle('section.goal', false);
    mocks.order.mockResolvedValueOnce([
      { ...items[1]!, sortOrder: 0 },
      { ...items[0]!, sortOrder: 1 },
    ]);
    await expect(
      store.reorder('section', ['section.movie', 'section.goal']),
    ).resolves.toBe(true);
    initialRead.resolve(items);
    toggle.resolve(items);
    await reading;
    await writing;
    expect(store.enabled('section.goal')).toBe(false);
    expect(store.sections.map(({ cardKey }) => cardKey)).toEqual([
      'section.movie',
    ]);
    expect(store.order('section.goal')).toBe(1);
  });
});
