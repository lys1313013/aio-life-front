import type { Ref } from 'vue';

import type { Badge } from './model';

import type { AchievementOverviewVO } from '#/api/payload';

import { computed, ref, shallowRef, watch } from 'vue';

import { message } from 'ant-design-vue';

import { setAchievementWear } from '#/api/core/achievement';

import { earned } from './model';

function readFavorites(key: string) {
  try {
    const entries: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
    if (Array.isArray(entries))
      return new Set(
        entries.filter((code): code is string => typeof code === 'string'),
      );
  } catch {
    /* 存储不可用时本次会话仍可收藏 */
  }
  return new Set<string>();
}

export function useBadgeActions(identity: Readonly<Ref<string>>) {
  const storageKey = computed(
    () => `aio-life:achievement:favorites:${identity.value}`,
  );
  const favorites = ref(new Set<string>());
  const data = shallowRef<AchievementOverviewVO | null>(null);
  const savingWear = ref(false);
  const wearVersion = ref(0);
  let version = 0;
  // 离页、切换账号或锁定来源时，旧写入不能覆盖下一份快照。
  watch(
    data,
    (snapshot) => {
      if (snapshot) return;
      version++;
      savingWear.value = false;
    },
    { flush: 'sync' },
  );

  function readLocal() {
    favorites.value = readFavorites(storageKey.value);
  }

  function toggleFavorite(item: Badge) {
    if (!identity.value || !earned(item)) return;
    const list = favorites.value;
    if (list.has(item.code)) list.delete(item.code);
    else list.add(item.code);
    try {
      localStorage.setItem(storageKey.value, JSON.stringify([...list]));
    } catch {
      message.warning('浏览器未保存收藏，仅本次有效');
    }
  }

  async function toggleWear(item: Badge) {
    if (!identity.value || !data.value || !earned(item) || savingWear.value)
      return;
    const ownerVersion = version;
    savingWear.value = true;
    try {
      const result = await setAchievementWear(identity.value, item.code, {
        worn: data.value.wornCode !== item.code,
      });
      if (version !== ownerVersion || !data.value) return;
      wearVersion.value++;
      data.value = { ...data.value, wornCode: result.wornCode };
    } catch {
      // 请求客户端已提示错误，保留上一次成功的佩戴状态。
    } finally {
      if (version === ownerVersion) savingWear.value = false;
    }
  }

  return {
    data,
    favorites,
    readLocal,
    savingWear,
    toggleFavorite,
    toggleWear,
    wearVersion,
  };
}
