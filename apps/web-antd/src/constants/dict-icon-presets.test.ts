import { mount } from '@vue/test-utils';

import { IconifyIcon, listIcons } from '@vben/icons';

import { expect, it } from 'vitest';

import { getDictIconPresets } from './dict-icon-presets';

it('运动分组及动作预设离线渲染，保留其他项目仍在使用的图形', async () => {
  const presets = getDictIconPresets('exercise_type');
  const names = new Set(presets.map(({ icon }) => icon));
  expect(names.size).toBe(presets.length);
  // 图标选择器以 label 作为可访问名称，同一动作的不同画法要能区分。
  expect(new Set(presets.map(({ label }) => label)).size).toBe(presets.length);
  const exerciseIcons = [...names].filter((key) =>
    key.startsWith('svg:exercise-'),
  );
  expect(exerciseIcons).toHaveLength(41);
  const registered = new Set(listIcons());
  const unique = new Set<string>();
  for (const icon of [
    ...exerciseIcons,
    'mdi:billiards',
    'svg:uphill-walk',
    'svg:leg-press',
    'svg:pull-up',
    'svg:plank',
  ]) {
    expect(names.has(icon), icon).toBe(true);
    expect(registered.has(icon), icon).toBe(true);
    const wrapper = mount(IconifyIcon, { props: { icon, localOnly: true } });
    try {
      await Promise.resolve();
      const svg = wrapper.get('svg').element.innerHTML;
      expect(svg, icon).toContain('currentColor');
      expect(unique.has(svg), icon).toBe(false);
      unique.add(svg);
    } finally {
      wrapper.unmount();
    }
  }
});
