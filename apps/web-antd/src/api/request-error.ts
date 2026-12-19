// RequestClient 抛出响应体。单独保留 HTTP 状态，不修改调用方拿到的 JSON，
// 也不持有包含请求头的 AxiosResponse。
const statuses = new WeakMap<object, number>();

export function rememberErrorStatus(body: unknown, status: number) {
  if (body && typeof body === 'object') statuses.set(body, status);
}

export function getAccessFailure(error: unknown) {
  if (!error || typeof error !== 'object') return;
  if (statuses.get(error) === 403) return { kind: 'forbidden' } as const;
  if (!('code' in error) || error.code !== 2001) return;
  const data = 'data' in error ? error.data : undefined;
  const path =
    data && typeof data === 'object' && 'menuPath' in data
      ? data.menuPath
      : undefined;
  return {
    kind: 'locked',
    path: typeof path === 'string' && path.startsWith('/') ? path : '',
  } as const;
}
