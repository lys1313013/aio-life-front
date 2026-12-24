import { nextTick } from 'vue';

import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, expect, it } from 'vitest';

import { usePasswordVaultStore } from './password-vault';

beforeEach(() => {
  sessionStorage.clear();
  setActivePinia(createPinia());
});
it('退出或注销重置时清除密码库主密钥和解锁状态', async () => {
  const store = usePasswordVaultStore();
  const dataKey = {} as CryptoKey;
  store.unlock(dataKey);
  await nextTick();
  expect(store.masterKey).toBe(dataKey);
  expect(sessionStorage.length).toBe(0);
  expect(store.$state).not.toHaveProperty('masterKey');
  store.$reset();
  await nextTick();
  expect(store.masterKey).toBeNull();
  expect(store.isUnlocked).toBe(false);
  expect(sessionStorage.length).toBe(0);
});
