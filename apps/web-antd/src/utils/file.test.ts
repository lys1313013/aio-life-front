import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { clearImageCache, fetchAuthImageUrl, fetchStorageImage } from './file';

const access = vi.hoisted(() => ({ accessToken: 'test-token' }));
vi.mock('@vben/stores', () => ({
  useAccessStore: () => access,
}));

describe('attachment preview with a shared cover', () => {
  const fileId = '6da4db50-aec4-4ded-b776-0d71567e3584';
  const fallback = '/creative-works/9007199254740993/cover';
  const attachmentUrl = `/api/file/preview/${fileId}`;
  const sharedUrl = `/api${fallback}`;
  const options = expect.objectContaining({
    credentials: 'omit',
    headers: { Authorization: 'Bearer test-token' },
    redirect: 'error',
    referrerPolicy: 'no-referrer',
  });
  const fetchImage = vi.fn<typeof fetch>();
  const image = () => new Response(new Blob(['image'], { type: 'image/jpeg' }));

  beforeEach(() => {
    fetchImage.mockReset();
    access.accessToken = 'test-token';
    vi.stubEnv('VITE_GLOB_API_URL', '/api');
    vi.stubGlobal('fetch', fetchImage);
  });

  afterEach(() => {
    clearImageCache();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('prefers the attachment when available', async () => {
    fetchImage.mockResolvedValueOnce(image());
    await expect(fetchAuthImageUrl(fileId, fallback)).resolves.toMatch(
      /^blob:/,
    );
    expect(fetchImage.mock.calls).toEqual([[attachmentUrl, options]]);
  });

  it('requests the shared cover with authentication when the attachment is missing', async () => {
    fetchImage.mockResolvedValueOnce(new Response(null, { status: 404 }));
    fetchImage.mockResolvedValueOnce(image());
    await expect(fetchAuthImageUrl(fileId, fallback)).resolves.toMatch(
      /^blob:/,
    );
    expect(fetchImage.mock.calls).toEqual([
      [attachmentUrl, options],
      [sharedUrl, options],
    ]);
  });

  it('uses the shared cover directly when no attachment is linked', async () => {
    fetchImage.mockResolvedValueOnce(image());
    await expect(fetchAuthImageUrl(null, fallback)).resolves.toMatch(/^blob:/);
    expect(fetchImage.mock.calls).toEqual([[sharedUrl, options]]);
  });

  it.each([401, 403])(
    'stops when the attachment responds with %s',
    async (status) => {
      fetchImage.mockResolvedValueOnce(new Response(null, { status }));
      await expect(fetchAuthImageUrl(fileId, fallback)).rejects.toThrow(
        String(status),
      );
      expect(fetchImage.mock.calls).toEqual([[attachmentUrl, options]]);
    },
  );

  it.each([
    'https://external.example/image.png',
    '//external.example/image.png',
    '/creative-works/42/cover?redirect=https://external.example',
    '../file/preview/anything',
  ])(
    'rejects invalid internal source %s before sending a request',
    async (value) => {
      await expect(fetchAuthImageUrl(value)).rejects.toThrow(
        '图片附件标识无效',
      );
      expect(fetchImage).not.toHaveBeenCalled();
    },
  );

  it('does not follow redirects or try the fallback on transport errors', async () => {
    fetchImage.mockRejectedValueOnce(new TypeError('redirect blocked'));
    await expect(fetchAuthImageUrl(fileId, fallback)).rejects.toThrow(
      'redirect blocked',
    );
    expect(fetchImage.mock.calls).toEqual([[attachmentUrl, options]]);
  });

  it('keeps storage preview keys in the query and uses the internal transport', async () => {
    fetchImage.mockResolvedValueOnce(image());
    await expect(
      fetchStorageImage('https://external.example/a b.png'),
    ).resolves.toBeInstanceOf(Blob);
    expect(fetchImage.mock.calls).toEqual([
      [
        '/api/system/storage/preview?key=https%3A%2F%2Fexternal.example%2Fa%20b.png',
        options,
      ],
    ]);
  });

  it('never reuses images from the previous account or fetches after logout', async () => {
    fetchImage.mockResolvedValueOnce(image()).mockResolvedValueOnce(image());
    const first = await fetchAuthImageUrl(fileId);
    access.accessToken = 'other-user';
    const second = await fetchAuthImageUrl(fileId);
    expect(second).not.toBe(first);
    access.accessToken = '';
    await expect(fetchAuthImageUrl(fileId)).rejects.toThrow('401');
    expect(fetchImage).toHaveBeenCalledTimes(2);
  });
});
