import type { Badge } from './model';

import { onBeforeUnmount, ref, watch } from 'vue';

import { message } from 'ant-design-vue';

import { copyToClipboard } from '#/utils/clipboard';
import { imageApiUrl } from '#/utils/file';

import { earned, label, subtitle } from './model';

export function useBadgeShare(current: () => Badge) {
  let file: File | undefined;
  let revision = 0;
  const busy = ref(false);

  function reset() {
    revision++;
    file = undefined;
    busy.value = false;
  }
  onBeforeUnmount(reset);
  watch(
    [() => current().code, () => earned(current()), () => current().unlockedOn],
    (_, __, cleanup) => {
      reset();
      const badge = current();
      if (
        !earned(badge) ||
        typeof navigator.share !== 'function' ||
        typeof navigator.canShare !== 'function'
      ) return;
      // 预取公开徽章原图，点击时直接调用分享，保留浏览器的用户手势。
      const controller = new AbortController();
      cleanup(() => controller.abort());
      const url = imageApiUrl(`/achievement-badges/${badge.code}.png`);
      fetch(url, { signal: controller.signal })
        .then((res) => (res.ok ? res.blob() : null))
        .then((blob) => {
          if (
            !controller.signal.aborted &&
            blob?.type === 'image/png' &&
            blob.size > 0
          ) {
            file = new File([blob], `${label(badge)}.png`, { type: blob.type });
          }
        })
        .catch(() => {
          // 图片不可用时仍可分享文案。
        });
    },
    { immediate: true },
  );

  async function share() {
    const badge = current();
    if (!earned(badge) || busy.value) return;
    const attempt = revision;
    busy.value = true;
    try {
      const title = label(badge);
      const text = [
        `我解锁了「${title}」`,
        badge.condition,
        subtitle(badge),
      ].join('\n');
      if (typeof navigator.share === 'function') {
        const data: ShareData = { title, text };
        if (file && navigator.canShare?.({ ...data, files: [file] })) {
          data.files = [file];
        }
        await navigator.share(data);
      } else {
        await copyToClipboard(text);
        if (revision === attempt) message.success('已复制成就文案，可粘贴分享');
      }
    } catch (error) {
      if (
        revision !== attempt ||
        (error instanceof Error && error.name === 'AbortError')
      ) return;
      message.error('分享失败，请重试');
    } finally {
      if (revision === attempt) busy.value = false;
    }
  }
  return { busy, share };
}
