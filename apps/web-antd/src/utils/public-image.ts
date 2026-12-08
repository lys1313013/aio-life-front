export function getPublicImageUrl(value?: null | string) {
  if (typeof value !== 'string' || !value || /[\\\s]/.test(value)) {
    return undefined;
  }
  if (value.startsWith('/') && !value.startsWith('//')) return value;

  try {
    const url = new URL(value);
    if (url.username || url.password) return undefined;
    if (url.protocol === 'https:') return url.href;
    if (
      url.protocol === 'http:' &&
      (url.origin === globalThis.location?.origin ||
        (['127.0.0.1', 'localhost'].includes(url.hostname) &&
          url.pathname.startsWith('/api/f/')))
    )
      return url.href;
  } catch {
    return undefined;
  }
}

export function createPublicImage(value?: null | string, cors = false) {
  const url = getPublicImageUrl(value);
  if (!url) return undefined;
  const image = new Image();
  image.referrerPolicy = 'no-referrer';
  if (cors) image.crossOrigin = 'anonymous';
  return { image, url };
}
