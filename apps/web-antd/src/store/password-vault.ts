import { computed, ref, shallowRef } from 'vue';
import { defineStore } from 'pinia';

export const usePasswordVaultStore = defineStore('password-vault', () => {
  // 不暴露可持久化的密钥状态，主密码仅用于本次本地派生。
  const key = shallowRef<CryptoKey | null>(null);
  const masterKey = computed(() => key.value);
  const isUnlocked = computed(() => !!key.value);
  const isLocked = computed(() => !key.value);
  const epoch = ref(0);
  let lastActivity = 0;

  function unlock(dataKey: CryptoKey) {
    key.value = dataKey;
    updateActivity();
  }

  function lock() {
    key.value = null;
    lastActivity = 0;
    epoch.value++;
  }

  function updateActivity() {
    if (key.value) lastActivity = Date.now();
  }

  function checkTimeout() {
    if (key.value && Date.now() - lastActivity >= 30 * 60 * 1000) {
      lock();
      return true;
    }
    return false;
  }

  return {
    $reset: lock,
    epoch,
    isUnlocked,
    isLocked,
    masterKey,
    unlock,
    lock,
    updateActivity,
    checkTimeout,
  };
});
