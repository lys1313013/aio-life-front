import { onActivated, onBeforeUnmount, onDeactivated, onMounted } from 'vue';

import { useActiveRequest } from '#/composables/useActiveRequest';

type ActiveRequestOptions<T> = Parameters<typeof useActiveRequest<T>>[0];

export function useHomeRequest<T>(
  options: Omit<ActiveRequestOptions<T>, 'reloadOnActivate'> & {
    intervalSeconds?: number;
    onResume?: () => void;
    onSuspend?: () => void;
    returnStaleSeconds?: number;
  },
) {
  let active = true;
  let lastSuccess: number | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const foreground = () => active && document.visibilityState !== 'hidden';
  const enabled = () => foreground() && options.enabled?.() !== false;
  const interval = (options.intervalSeconds ?? 0) * 1000;
  const returnAge =
    (options.returnStaleSeconds ?? options.intervalSeconds ?? 0) * 1000;
  const request = useActiveRequest<T>({
    ...options,
    enabled,
    reloadOnActivate: () => false,
    fetch() {
      if (!enabled()) throw new Error('首页请求已暂停');
      return options.fetch();
    },
    apply(data) {
      if (!enabled()) return;
      options.apply(data);
      lastSuccess = Date.now();
    },
    onStart() {
      clearTimeout(timer);
      options.onStart?.();
    },
    onError(error) {
      if (enabled()) options.onError?.(error);
    },
    onSettled() {
      schedule(interval);
      options.onSettled?.();
    },
  });

  function schedule(delay: number) {
    clearTimeout(timer);
    if (interval > 0 && foreground()) {
      timer = setTimeout(() => void request.load(), delay);
    }
  }

  function suspend() {
    clearTimeout(timer);
    request.invalidate();
    options.onSuspend?.();
  }

  function resume() {
    if (!enabled()) return;
    const age = Date.now() - (lastSuccess ?? 0);
    if (
      lastSuccess === undefined ||
      !request.loaded.value ||
      request.failed.value ||
      (returnAge > 0 && age >= returnAge)
    ) {
      void request.load();
    } else {
      schedule(interval - age);
      options.onResume?.();
    }
  }

  function visibilityChanged() {
    if (!active) return;
    if (document.visibilityState === 'hidden') suspend();
    else resume();
  }

  onMounted(() =>
    document.addEventListener('visibilitychange', visibilityChanged),
  );
  onActivated(() => {
    if (active) return;
    active = true;
    resume();
  });
  onDeactivated(() => {
    active = false;
    suspend();
  });
  onBeforeUnmount(() => {
    active = false;
    clearTimeout(timer);
    document.removeEventListener('visibilitychange', visibilityChanged);
  });

  return {
    ...request,
    current: (version: number) => foreground() && request.current(version),
  };
}
