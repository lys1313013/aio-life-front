import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { reactive } from 'vue';

import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { createDeviceCovers, useDeviceCovers } from './deviceCovers';

const mocks = vi.hoisted(() => ({
  fetch: vi.fn(),
  access: { accessToken: 'first' },
}));
vi.mock('#/utils/file', () => ({ fetchAttachmentImage: mocks.fetch }));
vi.mock('@vben/stores', () => ({
  useAccessStore: () => reactive(mocks.access),
}));

const id = (i: number) =>
  `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`;
const blob = new Blob(['cover'], { type: 'image/jpeg' });
const revoke = vi.fn();
const create = vi.fn();
enableAutoUnmount(afterEach);
beforeEach(() => {
  vi.resetAllMocks();
  mocks.fetch.mockResolvedValue(blob);
  mocks.access.accessToken = 'first';
  let sequence = 0;
  create.mockImplementation(() => `blob:cover-${++sequence}`);
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(revoke);
  vi.spyOn(URL, 'createObjectURL').mockImplementation(create);
});
afterEach(() => vi.restoreAllMocks());

it('超过 100 张独立图片时仍保留使用中及重复引用的 URL，释放后只保留 30 张闲置图', async () => {
  const pool = createDeviceCovers();
  const first = pool.acquire(id(0));
  const same = pool.acquire(id(0));
  const others = Array.from({ length: 110 }, (_, i) => pool.acquire(id(i + 1)));
  await flushPromises();
  expect(mocks.fetch).toHaveBeenCalledTimes(111);
  expect(revoke).not.toHaveBeenCalled();
  expect(same.cover.url).toBe(first.cover.url);
  const url = first.cover.url;
  first.release();
  others.forEach((lease) => lease.release());
  expect(revoke).toHaveBeenCalledTimes(80);
  expect(revoke).not.toHaveBeenCalledWith(url);
  const again = pool.acquire(id(110));
  expect(again.cover.url).toBe(others[109]!.cover.url);
  expect(mocks.fetch).toHaveBeenCalledTimes(111);
  again.release();
  same.release();
  pool.clear();
  expect(revoke).toHaveBeenCalledTimes(111);
  expect(new Set(revoke.mock.calls.map(([value]) => value)).size).toBe(111);
});

it('并发不超过 4，离开视口取消排队和下载，迟到的成功响应不创建 URL', async () => {
  let resolve!: (value: Blob) => void;
  const pending = new Promise<Blob>((done) => {
    resolve = done;
  });
  mocks.fetch.mockReturnValue(pending);
  const pool = createDeviceCovers();
  const leases = Array.from({ length: 7 }, (_, i) => pool.acquire(id(i)));
  expect(mocks.fetch).toHaveBeenCalledTimes(4);
  leases[4]!.release();
  leases[0]!.release();
  expect(mocks.fetch.mock.calls[0]![1].aborted).toBe(true);
  resolve(blob);
  await flushPromises();
  expect(mocks.fetch.mock.calls.map(([key]) => key)).toEqual(
    [0, 1, 2, 3, 5, 6].map((index) => id(index)),
  );
  expect(create).toHaveBeenCalledTimes(5);
  pool.clear();
  expect(revoke).toHaveBeenCalledTimes(5);
});

it('网络错误与图片解码错误都能重试，共用同一下载', async () => {
  const pool = createDeviceCovers();
  mocks.fetch.mockRejectedValueOnce(new Error('模拟加载失败'));
  const first = pool.acquire(id(0));
  const same = pool.acquire(id(0));
  await flushPromises();
  expect(first.cover.failed).toBe(true);
  first.retry();
  same.retry();
  await flushPromises();
  expect(mocks.fetch).toHaveBeenCalledTimes(2);
  const bad = first.cover.url;
  first.cover.failed = true;
  same.retry();
  await flushPromises();
  expect(revoke).toHaveBeenCalledWith(bad);
  expect(first.cover.url).not.toBe(bad);
  expect(first.cover.failed).toBe(false);
  pool.clear();
});

it('换账号与组件卸载清理正在使用及闲置的 URL、取消请求', async () => {
  let pool!: ReturnType<typeof useDeviceCovers>;
  const wrapper = mount({
    setup() {
      pool = useDeviceCovers();
      return () => null;
    },
  });
  const first = pool.value!.acquire(id(0));
  await flushPromises();
  const url = first.cover.url;
  first.release();
  reactive(mocks.access).accessToken = 'second';
  expect(revoke).toHaveBeenCalledWith(url);
  pool.value!.acquire(id(0));
  await flushPromises();
  expect(mocks.fetch).toHaveBeenCalledTimes(2);
  pool.value!.acquire(id(2));
  wrapper.unmount();
  await flushPromises();
  expect(mocks.fetch.mock.calls.at(-1)![1].aborted).toBe(true);
  expect(create).toHaveBeenCalledTimes(2);
  expect(revoke).toHaveBeenCalledTimes(2);
});
