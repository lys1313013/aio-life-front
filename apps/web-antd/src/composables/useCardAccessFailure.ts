import type { ComputedRef } from 'vue';

import { ref, watch } from 'vue';

import { getAccessFailure } from '#/api/request-error';
import { useSecondaryLockStore } from '#/store/secondary-lock';

/** 卡片原有的可用性和锁态监听负责清空内容、使在途请求失效。 */
export function useCardAccessFailure(
  identity: ComputedRef<string>,
  path: ComputedRef<string | undefined>,
) {
  const locks = useSecondaryLockStore();
  const deniedPath = ref('');
  const forbidden = ref(false);
  watch(
    identity,
    () => {
      forbidden.value = false;
      deniedPath.value = '';
    },
    { flush: 'sync' },
  );
  watch(
    () => deniedPath.value && locks.unlockedPaths.has(deniedPath.value),
    (unlocked) => {
      if (unlocked) deniedPath.value = '';
    },
  );
  function handleAccessFailure(error: unknown) {
    const failure = getAccessFailure(error);
    if (!failure) return false;
    if (failure.kind === 'forbidden') {
      forbidden.value = true;
    } else {
      const target = failure.path || path.value || '';
      deniedPath.value = target;
      locks.unlockedPaths.delete(target);
    }
    return true;
  }
  return { deniedPath, forbidden, handleAccessFailure };
}
