import { mount } from '@vue/test-utils';

import { IconifyIcon, listIcons } from '@vben-core/icons';

import { expect, it, vi } from 'vitest';

import './load';

it('按需加载工作台头像，保留业务图标同步注册且不访问外网', async () => {
  const fetch = vi
    .spyOn(globalThis, 'fetch')
    .mockRejectedValue(new Error('Offline'));
  const icon = 'svg:avatar-1';
  expect(listIcons()).not.toContain(icon);
  expect(listIcons()).toContain('svg:weread');
  expect(listIcons()).toContain('svg:pec-deck');
  const wrapper = mount(IconifyIcon, { props: { icon, localOnly: true } });
  try {
    await vi.waitFor(() => expect(wrapper.find('svg').exists()).toBe(true));
    expect(listIcons()).toContain(icon);
    expect(listIcons()).not.toContain('svg:avatar-2');
    expect(fetch).not.toHaveBeenCalled();
  } finally {
    wrapper.unmount();
    fetch.mockRestore();
  }
});
