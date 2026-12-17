import { onActivated, onDeactivated, onMounted, ref, watch } from 'vue';

import { getWechatWebCapabilities } from '#/api/core/wechat-web';

// 创建失败或图片损坏时，返回缓存的登录页也不能立即重新展示入口。
let hiddenUntil = 0;

export function hideWechatLogin() {
  hiddenUntil = Date.now() + 60_000;
}

export function useWechatLoginEntry() {
  const enabled = ref(false);
  const active = ref(false);
  // 登录表单也用于会话过期弹窗，仅路由页面受 KeepAlive 管理。
  onMounted(() => (active.value = true));
  onActivated(() => (active.value = true));
  onDeactivated(() => (active.value = false));

  watch(active, async (visible, _, onCleanup) => {
    enabled.value = false;
    if (!visible || Date.now() < hiddenUntil) return;
    let cancelled = false;
    onCleanup(() => (cancelled = true));
    try {
      const result = await getWechatWebCapabilities();
      if (!cancelled && Date.now() >= hiddenUntil)
        enabled.value = result.enabled === true;
    } catch {
      // 可选登录方式不可用，不打断账号或 App 登录。
    }
  });
  return enabled;
}
