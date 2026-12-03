import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { clearImageCache, fetchAuthImageUrl, getFilePreviewUrl } from './file';

vi.mock('@vben/stores', () => ({
  useAccessStore: () => ({ accessToken: 'test-token' }),
}));

describe('attachment preview with a shared cover', () => {
  const fileId = '6da4db50-aec4-4ded-b776-0d71567e3584';
  const fallback = '/creative-works/9007199254740993/cover';
  const options = { headers: { Authorization: 'Bearer test-token' } };
  const fetchImage = vi.fn<typeof fetch>();
  const image = () => new Response(new Blob(['image'], { type: 'image/jpeg' }));

  beforeEach(() => {
    fetchImage.mockReset();
    vi.stubGlobal('fetch', fetchImage);
  });

  afterEach(() => {
    clearImageCache();
    vi.unstubAllGlobals();
  });

  it('prefers the attachment when available', async () => {
    fetchImage.mockResolvedValueOnce(image());
    await expect(fetchAuthImageUrl(fileId, fallback)).resolves.toMatch(
      /^blob:/,
    );
    expect(fetchImage.mock.calls).toEqual([
      [getFilePreviewUrl(fileId), options],
    ]);
  });

  it('requests the shared cover with authentication when the attachment is missing', async () => {
    fetchImage.mockResolvedValueOnce(new Response(null, { status: 404 }));
    fetchImage.mockResolvedValueOnce(image());
    await expect(fetchAuthImageUrl(fileId, fallback)).resolves.toMatch(
      /^blob:/,
    );
    expect(fetchImage.mock.calls).toEqual([
      [getFilePreviewUrl(fileId), options],
      [getFilePreviewUrl(fallback), options],
    ]);
  });

  it('uses the shared cover directly when no attachment is linked', async () => {
    fetchImage.mockResolvedValueOnce(image());
    await expect(fetchAuthImageUrl(null, fallback)).resolves.toMatch(/^blob:/);
    expect(fetchImage.mock.calls).toEqual([
      [getFilePreviewUrl(fallback), options],
    ]);
  });

  it.each([401, 403])(
    'stops when the attachment responds with %s',
    async (status) => {
      fetchImage.mockResolvedValueOnce(new Response(null, { status }));
      await expect(fetchAuthImageUrl(fileId, fallback)).rejects.toThrow(
        String(status),
      );
      expect(fetchImage.mock.calls).toEqual([
        [getFilePreviewUrl(fileId), options],
      ]);
    },
  );
});
