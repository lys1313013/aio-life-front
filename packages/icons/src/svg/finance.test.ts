import { mount } from '@vue/test-utils';

import { IconifyIcon, listIcons } from '@vben-core/icons';

import { expect, it } from 'vitest';

import './load';

it('财务菜单的四个图标已本地注册并支持菜单颜色', async () => {
  const names = [
    'tabler:chart-donut-filled',
    'svg:finance-sack-plus',
    'svg:finance-sack-minus',
    'svg:finance-bill-in',
  ];
  const registered = new Set(listIcons());
  for (const icon of names) {
    expect(registered.has(icon), icon).toBe(true);
    const wrapper = mount(IconifyIcon, { props: { icon, localOnly: true } });
    await Promise.resolve();
    expect(wrapper.get('svg').html(), icon).toContain('currentColor');
    wrapper.unmount();
  }
});
