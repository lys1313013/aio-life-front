import { expect, it, vi } from 'vitest';

import { loadLocalesMapFromDir } from './i18n';

it('并行读取当前语言，保留文件名映射且不预取其他语言', async () => {
  const first = async () => ({ default: { title: '标题' } });
  const second = vi.fn(async () => ({ default: { name: '应用' } }));
  const other = vi.fn();
  const messages = loadLocalesMapFromDir(/^\.\/([^/]+)\/([^/]+)\.json$/, {
    './zh-CN/common.json': first,
    './zh-CN/app.json': second,
    './en-US/app.json': other,
  });
  const result = messages['zh-CN']!();
  expect(second).toHaveBeenCalledTimes(1);
  expect(other).not.toHaveBeenCalled();
  await expect(result).resolves.toEqual({
    default: { common: { title: '标题' }, app: { name: '应用' } },
  });
});
