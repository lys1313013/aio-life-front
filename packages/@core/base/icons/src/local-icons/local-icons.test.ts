import { flushPromises, mount } from '@vue/test-utils';

import { iconLoaded } from '@iconify/vue';
import { afterEach, expect, it, vi } from 'vitest';

import Icon from '../iconify-icon';
import manifest from './generated/manifest.json';
import { hasLocalIconCollection, loadLocalIconCollection } from './index';

afterEach(() => vi.unstubAllGlobals());

it('registers every configured startup icon, including alias dependencies', () => {
  for (const icon of manifest.icons) expect(iconLoaded(icon), icon).toBe(true);
});

it('renders a saved non-startup local icon without contacting Iconify', async () => {
  const fetch = vi.fn().mockRejectedValue(new Error('Offline'));
  vi.stubGlobal('fetch', fetch);
  const wrapper = mount(Icon, { props: { icon: 'lucide:a-arrow-down' } });
  await vi.waitFor(() => expect(wrapper.find('svg').exists()).toBe(true));
  await flushPromises();
  expect(fetch).not.toHaveBeenCalled();
  wrapper.unmount();
});

it('loads the extra anniversary glyphs locally without exposing a partial global collection', async () => {
  const fetch = vi.fn().mockRejectedValue(new Error('Offline'));
  vi.stubGlobal('fetch', fetch);
  expect(
    manifest.collections.some(({ prefix }) => String(prefix) === 'ph'),
  ).toBe(false);
  expect(iconLoaded('ph:gift-duotone')).toBe(true);
  expect(iconLoaded('ph:calendar-dot-duotone')).toBe(true);
  const icon = 'ph:calendar-heart-duotone';
  expect(iconLoaded(icon)).toBe(false);
  expect(hasLocalIconCollection('ph')).toBe(false);
  const wrapper = mount(Icon, { props: { icon, localOnly: true } });
  await vi.waitFor(() => expect(wrapper.find('svg').exists()).toBe(true));
  expect(iconLoaded(icon)).toBe(true);
  const extended = await loadLocalIconCollection('ph');
  expect(extended).not.toContain('ph:calendar-dot-duotone');
  // 32 个原有图标和每日状态的菜单图标均在首屏包。
  expect(extended.length + 32 + 1).toBe(1512);
  expect(fetch).not.toHaveBeenCalled();
  wrapper.unmount();
});

it('loads all local picker names with registered SVG data', async () => {
  for (const { prefix } of manifest.collections) {
    const names = await loadLocalIconCollection(prefix);
    expect(names.length).toBeGreaterThan(0);
    for (const icon of names) expect(iconLoaded(icon), icon).toBe(true);
  }
});
