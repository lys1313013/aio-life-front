import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';

import { chromium, expect } from '@playwright/test';

const origin = process.env.ITEM_ORDER_WEB_ORIGIN || 'http://127.0.0.1:5666';
const output = 'node_modules/.cache/item-order';
const preferences = `/@fs${new URL('../../packages/@core/preferences/src/index.ts', import.meta.url).pathname}`;
const modules = [
  ['Device', '设备', '/my-hub/device', '/device/query', '/device/order'],
  ['Wardrobe', '衣物', '/wardrobe', '/wardrobe/items', '/wardrobe/items/order'],
  [
    'Membership',
    '订阅',
    '/membership',
    '/membership/list',
    '/membership/order',
  ],
  [
    'Household',
    '生活用品',
    '/household',
    '/household/items',
    '/household/items/order',
  ],
];
const fixtures = {
  '/auth/login': { accessToken: 'sort-fixture' },
  '/user/info': {
    userId: '9007199254740993',
    id: '9007199254740993',
    username: 'fixture',
    realName: '测试用户',
    roles: ['user'],
    homePath: modules[0][2],
  },
  '/menu/all': [
    {
      name: 'Goods',
      path: '/goods',
      component: 'BasicLayout',
      meta: { title: '资产' },
      children: modules.map(([name, title, path]) => ({
        name,
        path,
        component: `${path}/index`,
        meta: { title },
      })),
    },
  ],
  '/menu/visuals': { menus: [], cards: {} },
  '/message/unread-count': { count: 0 },
  '/message/list': [],
  '/message/page': { items: [], total: 0 },
  '/menu/preferences': { menus: [], hiddenMenuIds: [] },
  '/auth/wechat/web/capabilities': { enabled: false },
  '/auth/secondary-lock/menus': [],
  '/auth/codes': [],
  '/userDictType/getByDictType': { dictDetailList: [] },
  '/sysDictType/getByDictType': { dictDetailList: [] },
  '/device/statistics': [
    {
      type: '',
      count: 32,
      usingCount: 32,
      idleCount: 0,
      damagedCount: 0,
      givenCount: 0,
      amount: 320,
      dailyCost: 1,
    },
  ],
  '/wardrobe/categories': [],
  '/membership/stats': {
    activeCount: 4,
    expiringCount: 0,
    renewingCount: 0,
    expiredCount: 0,
    expiringThisMonthCount: 0,
    renewingThisMonthCount: 0,
    monthlyAmount: 40,
  },
};
const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: 1280, height: 800 },
  serviceWorkers: 'block',
  reducedMotion: 'reduce',
});
page.setDefaultTimeout(20_000);
const errors = [];
const moves = [];
page.on('pageerror', (e) => errors.push(e.message));
const lists = modules.map(([name, label]) =>
  Array.from({ length: name === 'Device' ? 32 : 4 }, (_, index) => ({
    id: String(9_007_199_254_740_993n + BigInt(index)),
    name: label + index,
    isPinned: name !== 'Household' && index === 0 ? 1 : 0,
    rating: 0,
    purchasePrice: 10,
    purchaseDate: '2026-10-02',
    status: { Membership: 'active', Household: 1 }[name] ?? '1',
    category: 'music',
    billingCycle: 'month',
    expiryDate: '2027-05-01',
    remainingDays: '123',
    monthlyAmount: 10,
    price: 10,
  })),
);
let reject = false;
try {
  await mkdir(output, { recursive: true });
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (!url.pathname.startsWith('/api/')) return route.continue();
    const path = url.pathname.slice(4);
    const read = modules.findIndex((entry) => entry[3] === path);
    const write = modules.findIndex((entry) => entry[4] === path);
    let data = fixtures[path];
    if (read !== -1) {
      const rows = lists[read];
      const offset =
        (Number(url.searchParams.get('page')) - 1) *
        Number(url.searchParams.get('pageSize'));
      data =
        read === 2
          ? rows
          : {
              items: rows.slice(
                offset,
                offset + Number(url.searchParams.get('pageSize')),
              ),
              total: rows.length,
              usedCategoryIds: [],
              seasonCount: {},
              totalValue: 40,
            };
    } else if (write !== -1) {
      const req = route.request();
      const move = req.postDataJSON();
      moves.push({ path, method: req.method(), ...move });
      if (reject) {
        reject = false;
        return route.fulfill({ json: { code: 1, message: '模拟保存失败' } });
      }
      const rows = lists[write];
      const [source] = rows.splice(
        rows.findIndex((row) => row.id === move.id),
        1,
      );
      if (move.isPinned !== undefined) source.isPinned = move.isPinned;
      const slot =
        move.targetId === undefined
          ? rows.filter((row) => row.isPinned === 1).length
          : rows.findIndex((row) => row.id === move.targetId) +
            (move.after ? 1 : 0);
      rows.splice(slot, 0, source);
      data = rows.map((row) => row.id);
    }
    if (data === undefined) {
      errors.push(path);
      return route.fulfill({ status: 404 });
    }
    return route.fulfill({ json: { code: 0, message: null, data } });
  });
  await page.goto(`${origin}/auth/login`);
  await page.locator('input:not([type="password"])').first().fill('fixture');
  await page.locator('input[type="password"]').fill('fixture-password');
  await page
    .locator('button')
    .filter({ hasText: /^登录$/ })
    .click();
  await page.waitForURL('**/my-hub/device', { timeout: 60_000 });
  for (const [name, label, path, , endpoint] of modules) {
    if (name !== 'Device') await page.goto(origin + path);
    const trigger = page.getByRole('button', {
      name: `调整${label}顺序`,
      exact: true,
    });
    await page.evaluate(() => {
      window.refreshedSections = [];
      window.addEventListener('aio-life:home-section-changed', (event) =>
        window.refreshedSections.push(event.detail),
      );
    });
    await trigger.click();
    const modal = page.getByRole('dialog', { name: `调整${label}顺序` });
    const handles = modal.locator('.order-handle');
    await expect(handles.nth(1)).toContainText(`${label}1`);
    await expect(handles.nth(1)).toBeEnabled();
    const pinned = modal.locator('[data-order-group="1"]');
    const normal = modal.locator('[data-order-group="0"]');
    const settled = () =>
      expect(modal.getByRole('list')).toHaveAttribute('aria-busy', 'false');
    if (name === 'Household') {
      await expect(pinned).toHaveCount(0);
    } else {
      await expect(
        modal.getByRole('button', {
          name: `固定到首页：${label}1`,
          exact: true,
        }),
      ).toBeEnabled();
      // 拖入已有记录的分组，记录保持在相邻位置时也必须保存。
      await handles
        .nth(1)
        .dragTo(handles.first(), { targetPosition: { x: 60, y: 39 } });
      await expect(pinned.locator('.order-handle')).toHaveCount(2);
      await settled();
      assert.equal(moves.at(-1).isPinned, 1);
      await expect(pinned.locator('.order-handle').nth(1)).toContainText(
        `${label}1`,
      );
      await handles
        .nth(1)
        .dragTo(handles.nth(2), { targetPosition: { x: 60, y: 4 } });
      await expect(pinned.locator('.order-handle')).toHaveCount(1);
      await settled();
      assert.equal(moves.at(-1).isPinned, 0);
      await expect(normal.locator('.order-handle').first()).toContainText(
        `${label}1`,
      );
      // 拖走最后一个固定项，再拖回空的「已固定」区域。
      await handles.first().press('ArrowDown');
      await expect(pinned.locator('.order-handle')).toHaveCount(0);
      await settled();
      await handles.first().dragTo(pinned);
      await expect(pinned.locator('.order-handle')).toHaveCount(1);
      await settled();
      assert.deepEqual(moves.at(-1), {
        path: endpoint,
        method: 'PUT',
        id: '9007199254740993',
        isPinned: 1,
        after: true,
      });
    }
    const from = handles.nth(1);
    const to = handles.nth(2);
    await expect(modal).toBeVisible();
    await from.dragTo(to, { targetPosition: { x: 60, y: 35 } });
    await expect(handles.nth(1)).toContainText(`${label}2`);
    await expect(modal.getByRole('list')).toHaveAttribute('aria-busy', 'false');
    assert.deepEqual(moves.at(-1), {
      path: endpoint,
      method: 'PUT',
      id: '9007199254740994',
      targetId: '9007199254740995',
      after: true,
      ...(name === 'Household' ? {} : { isPinned: 0 }),
    });
    if (name === 'Device' || name === 'Wardrobe') {
      assert.deepEqual(
        await page.evaluate(() => window.refreshedSections),
        Array.from({ length: 4 }, () => name.toLowerCase()),
      );
    }
    if (name === 'Device') {
      reject = true;
      await handles.nth(1).press('ArrowDown');
      await expect(page.getByText('模拟保存失败').first()).toBeVisible();
      await expect(handles.nth(1)).toContainText(`${label}2`);
      await modal.getByText('加载下一页').click();
      await expect(handles).toHaveCount(32);
      await handles.nth(29).press('ArrowDown');
      await expect(handles.nth(29)).toContainText(`${label}30`);
      await expect(modal.getByRole('list')).toHaveAttribute(
        'aria-busy',
        'false',
      );
      await handles.first().scrollIntoViewIfNeeded();
      await expect(page.getByText('模拟保存失败').first()).toBeHidden();
      await expect(page.getByText('登录成功').first()).toBeHidden({
        timeout: 10_000,
      });
    }
    await page.screenshot({
      path: `${output}/${name}.png`,
      animations: 'disabled',
    });
    await modal.getByRole('button', { name: /关\s*闭/ }).click();
    await expect(modal).toHaveCount(0);
    await trigger.click();
    await expect(handles.nth(1)).toContainText(`${label}2`);
    if (name === 'Device')
      await expect(handles.nth(29)).toContainText(`${label}30`);
    await page.evaluate(async (path) => {
      const { updatePreferences } = await import(path);
      updatePreferences({ theme: { mode: 'dark' } });
    }, preferences);
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.locator('html')).toHaveClass(/dark/);
    await expect(modal).toHaveCSS('opacity', '1');
    await expect(modal).toHaveCSS('transform', 'none');
    await page.screenshot({
      path: `${output}/${name}-narrow.png`,
      animations: 'disabled',
    });
    await modal.getByRole('button', { name: /关\s*闭/ }).click();
    await page.evaluate(async (path) => {
      const { updatePreferences } = await import(path);
      updatePreferences({ theme: { mode: 'light' } });
    }, preferences);
    await page.setViewportSize({ width: 1280, height: 800 });
    console.log('PASS', label);
  }
  // 当前页全是已固定项，先补到分界线再换组，当前页由后页的固定项补齐。
  const devices = lists[0];
  devices.forEach((item, index) => {
    item.isPinned = index < 31 ? 1 : 0;
  });
  const anchor = devices[31];
  const fill = devices[30];
  const unpin = devices[29];
  await page.goto(origin + modules[0][2]);
  const sortDevice = page.getByRole('button', {
    name: '调整设备顺序',
    exact: true,
  });
  await sortDevice.click();
  const device = page.getByRole('dialog', { name: '调整设备顺序' });
  const deviceHandles = device.locator('.order-handle');
  await expect(deviceHandles).toHaveCount(30);
  const end = device.locator('[data-order-group="0"]');
  await expect(deviceHandles.last()).toBeEnabled();
  await end.scrollIntoViewIfNeeded();
  await deviceHandles.last().dragTo(end);
  await expect(deviceHandles).toHaveCount(32);
  await expect(deviceHandles.nth(29)).toContainText(fill.name);
  await expect(end.locator('.order-handle').first()).toContainText(unpin.name);
  await expect(device.getByRole('list')).toHaveAttribute('aria-busy', 'false');
  assert.deepEqual(moves.at(-1), {
    path: '/device/order',
    method: 'PUT',
    id: unpin.id,
    isPinned: 0,
    after: false,
    targetId: anchor.id,
  });
  await device.getByRole('button', { name: /关\s*闭/ }).click();
  await sortDevice.click();
  await expect(deviceHandles).toHaveCount(30);
  await expect(deviceHandles.last()).toContainText(fill.name);
  console.log('PASS 固定分界在下一页');

  // 单条记录的两个方向都没有锚点。失败同时回退分组和顺序。
  lists[2].splice(1);
  lists[2][0].isPinned = 0;
  await page.goto(origin + modules[2][2]);
  const subscription = page.getByRole('button', {
    name: '调整订阅顺序',
    exact: true,
  });
  await subscription.click();
  const dialog = page.getByRole('dialog', { name: '调整订阅顺序' });
  const item = dialog.locator('.order-handle');
  const fixed = dialog.locator('[data-order-group="1"]');
  const loose = dialog.locator('[data-order-group="0"]');
  await expect(item).toHaveCount(1);
  await expect(item).toBeEnabled();
  await item.dragTo(fixed);
  await expect(fixed.locator('.order-handle')).toHaveCount(1);
  await expect(dialog.getByRole('list')).toHaveAttribute('aria-busy', 'false');
  await page.screenshot({
    path: `${output}/single.png`,
    animations: 'disabled',
  });
  reject = true;
  await item.dragTo(loose);
  await expect(page.getByText('模拟保存失败').first()).toBeVisible();
  await expect(fixed.locator('.order-handle')).toHaveCount(1);
  await item.dragTo(loose);
  await expect(loose.locator('.order-handle')).toHaveCount(1);
  await expect(dialog.getByRole('list')).toHaveAttribute('aria-busy', 'false');
  assert.deepEqual(moves.at(-1), {
    path: '/membership/order',
    method: 'PUT',
    id: lists[2][0].id,
    isPinned: 0,
    after: false,
  });
  await page.reload();
  await subscription.click();
  await expect(loose.locator('.order-handle')).toHaveCount(1);
  console.log('PASS 单条订阅空组互拖、失败回退与刷新');
  assert.deepEqual(errors, []);
} catch (error) {
  const content = await page.locator('body').innerText();
  console.error(page.url(), errors, moves, content.slice(0, 500));
  await page.screenshot({ path: `${output}/failure.png` });
  throw error;
} finally {
  await browser.close();
}
