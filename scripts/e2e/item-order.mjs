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
    expiredCount: 0,
    expiringThisMonthCount: 0,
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
      rows.splice(
        rows.findIndex((row) => row.id === move.targetId) +
          (move.after ? 1 : 0),
        0,
        source,
      );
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
    await trigger.click();
    const modal = page.getByRole('dialog', { name: `调整${label}顺序` });
    const handles = modal.locator('.order-handle');
    await expect(handles.nth(1)).toContainText(`${label}1`);
    if (name !== 'Household')
      await expect(
        modal.getByRole('button', {
          name: `上移：${label}1`,
          exact: true,
        }),
      ).toBeDisabled();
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
    });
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
  assert.deepEqual(errors, []);
} catch (error) {
  const content = await page.locator('body').innerText();
  console.error(page.url(), errors, moves, content.slice(0, 500));
  await page.screenshot({ path: `${output}/failure.png` });
  throw error;
} finally {
  await browser.close();
}
