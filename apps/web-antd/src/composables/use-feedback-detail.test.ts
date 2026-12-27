import type { FeedbackDetailVO } from '#/api/core/feedback';

import { expect, it, vi } from 'vitest';

import { useFeedbackDetail } from './use-feedback-detail';

const item = (id: string) => ({ id }) as FeedbackDetailVO;

function setup() {
  const fetch = vi.fn(async (id: string) => item(id));
  const post = vi.fn(async () => {});
  return { fetch, post, ...useFeedbackDetail(fetch, post, async () => {}) };
}

it('isolates text and attachments across drawer sessions', async () => {
  const s = setup();
  await s.loadDetail('A');
  Object.assign(s.draft.value!, { content: 'private', fileIds: ['1'] });
  s.drawerVisible.value = false;
  await s.loadDetail('B');
  expect(await s.send()).toBe(false);
  expect(s.draft.value?.fileIds).toEqual([]);
  s.draft.value!.content = 'public';
  await s.send();
  expect(s.post).toHaveBeenCalledExactlyOnceWith('B', {
    content: 'public',
    fileIds: undefined,
  });
  await s.loadDetail('A');
  expect(s.draft.value).toMatchObject({ content: 'private', fileIds: ['1'] });
});

it('ignores stale details and blocks sending while switching', async () => {
  const s = setup();
  await s.loadDetail('C');
  s.draft.value!.content = 'old';
  let finish!: (value: FeedbackDetailVO) => void;
  s.fetch.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const pending = s.loadDetail('A');
  expect(s.detail.value).toBeNull();
  expect(await s.send()).toBe(false);
  await s.loadDetail('B');
  finish(item('A'));
  await pending;
  expect(s.detail.value?.id).toBe('B');
  expect(s.post).not.toHaveBeenCalled();
});

it('does not refresh or clear B when A finishes', async () => {
  const s = setup();
  await s.loadDetail('A');
  s.draft.value!.content = 'first';
  let finish!: () => void;
  s.post.mockImplementationOnce(
    () =>
      new Promise<void>((resolve) => {
        finish = resolve;
      }),
  );
  const pending = s.send();
  expect(await s.send()).toBe(false);
  await s.loadDetail('B');
  s.draft.value!.content = 'second';
  finish();
  await pending;
  expect(s.fetch).toHaveBeenCalledTimes(2);
  expect(s.draft.value?.content).toBe('second');
  expect(s.detail.value?.id).toBe('B');
});

it('retains failed replies for retry and clears on success', async () => {
  const s = setup();
  await s.loadDetail('A');
  Object.assign(s.draft.value!, { content: 'retry', fileIds: ['9'] });
  s.post.mockRejectedValueOnce(new Error('offline'));
  await expect(s.send()).rejects.toThrow('offline');
  await s.send();
  expect(s.post).toHaveBeenLastCalledWith('A', {
    content: 'retry',
    fileIds: ['9'],
  });
  expect(s.draft.value).toMatchObject({ content: '', fileIds: [] });
});
