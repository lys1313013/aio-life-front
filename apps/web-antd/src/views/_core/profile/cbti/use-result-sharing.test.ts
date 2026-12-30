import { effectScope, ref } from 'vue';

import { expect, it } from 'vitest';

import { useResultSharing } from './use-result-sharing';

it('查看另一份测试结果时清除旧海报和复制状态', () => {
  const result = ref({
    dimensions: [],
    isSpecial: false,
    matchDetails: [],
    personality: { code: 'A', name: '甲' },
    similarity: 92,
  });
  const scope = effectScope();
  const share = scope.run(() => useResultSharing(result))!;
  expect(share.shareText.value).toContain('A · 甲');
  share.posterUrl.value = 'old';
  share.shareCopied.value = true;
  share.posterVisible.value = true;
  result.value = { ...result.value, personality: { code: 'B', name: '乙' } };
  expect(share.shareText.value).toContain('B · 乙');
  expect(share.posterUrl.value).toBeNull();
  expect(share.shareCopied.value).toBe(false);
  expect(share.posterVisible.value).toBe(false);
  scope.stop();
});
