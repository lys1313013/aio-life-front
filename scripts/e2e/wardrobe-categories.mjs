import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';

import { chromium, expect } from '@playwright/test';

const origin = process.env.WARDROBE_WEB_ORIGIN || 'http://127.0.0.1:5666';
const output = 'node_modules/.cache/wardrobe-categories';
const preferences = `/@fs${new URL('../../packages/@core/preferences/src/index.ts', import.meta.url).pathname}`;
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  channel: process.env.CI ? undefined : 'chrome',
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const path = '/system/wardrobe-categories';
const root = '900719925474099399';
const id = '900719925474099401';
const menu = {
  name: 'WardrobeCategoryAdmin',
  path,
  component: '/system/wardrobe-categories/index',
  meta: { title: '衣橱分类', authority: ['admin'] },
};
const fixtures = {
  '/auth/login': { accessToken: 'wardrobe-fixture' },
  '/user/info': {
    id: '1',
    userId: '1',
    username: 'fixture',
    realName: '测试用户',
    roles: ['admin'],
    homePath: '/wardrobe',
  },
  '/auth/codes': ['admin'],
  '/menu/all': [
    {
      name: 'System',
      path: '/system',
      component: 'BasicLayout',
      meta: { title: '系统管理' },
      children: [
        {
          name: 'Wardrobe',
          path: '/wardrobe',
          component: '/wardrobe/index',
          meta: { title: '衣橱' },
        },
        menu,
      ],
    },
  ],
  '/auth/secondary-lock/menus': [],
  '/message/unread-count': { count: 0 },
  '/message/list': [],
  '/message/page': { items: [], total: 0 },
  '/menu/visuals': { menus: [], cards: {} },
  '/menu/preferences': { menus: [], hiddenMenuIds: [] },
  '/auth/wechat/web/capabilities': { enabled: false },
  '/wardrobe/categories': [],
  '/wardrobe/items': [],
  '/wardrobe/stats': {
    totalCount: 0,
    totalValue: 0,
    avgPurchasePrice: 0,
    seasonCount: {},
    categoryCount: {},
  },
};
let rows = [
  '上衣',
  '衬衫',
  '卫衣',
  '鞋子',
  '运动鞋',
  '配饰',
  '适合春秋换季的长名称公共分类'.repeat(3),
  '外套',
  '风衣',
  '夹克',
  '短袖',
  '长袖',
].map((name, i) => ({
  id: i ? String(i) : root,
  name,
  icon: i === 0 ? 'mdi:tshirt-crew' : null,
  sortOrder: i,
  parentId: [1, 2, 10, 11].includes(i) ? root : null,
}));
const errors = [];
const writes = [];
page.on('pageerror', (e) => errors.push(e.message));
let reads = 0;
let release;
let gate = new Promise((resolve) => {
  release = resolve;
});
let failRead = true;
await page.route(`${origin}/api/**`, async (route) => {
  const req = route.request();
  const key = new URL(req.url()).pathname.slice(4);
  const ok = (data) =>
    route.fulfill({ json: { code: 0, message: null, data } });
  if (Object.hasOwn(fixtures, key)) return ok(fixtures[key]);
  if (key === path || key.startsWith(`${path}/`)) {
    if (req.method() === 'GET') {
      reads++;
      const data = structuredClone(rows);
      await gate;
      if (failRead)
        return route.fulfill({ json: { code: 1, message: '模拟查询失败' } });
      return ok(data);
    }
    const body = req.postData() ? req.postDataJSON() : null;
    writes.push({ key, body, method: req.method() });
    const saved = { ...body, id };
    rows = rows.filter((r) => r.id !== id);
    if (req.method() === 'DELETE') return ok(null);
    rows.push(saved);
    return ok(saved);
  }
  errors.push(key);
  return route.fulfill({
    status: 400,
    json: { code: 1, message: '未声明的模拟接口' },
  });
});
const button = (name) => page.getByRole('button', { name, exact: true });
const modal = page.locator('.ant-modal:visible');
try {
  await page.goto(`${origin}/auth/login`);
  await page.locator('input:not([type="password"])').first().fill('fixture');
  await page.locator('input[type="password"]').fill('fixture-password');
  await page
    .locator('button')
    .filter({ hasText: /^登录$/ })
    .click();
  await page.waitForURL('**/wardrobe', { timeout: 60_000 });
  const entry = page.getByText('衣橱分类', { exact: true }).first();
  if (!(await entry.isVisible()))
    await page.getByText('系统管理', { exact: true }).first().click();
  await entry.click();
  await page.getByRole('status', { name: '加载中' }).waitFor();
  release();
  await button('重试').waitFor();
  failRead = false;
  await button('重试').click();
  await button('编辑上衣').waitFor();
  await page
    .getByText('登录成功', { exact: true })
    .waitFor({ state: 'hidden' });
  for (const width of [390, 820, 1440])
    for (const mode of ['light', 'dark']) {
      await page.setViewportSize({ width, height: 900 });
      await page.evaluate(
        async ({ mode, preferences }) => {
          const { updatePreferences } = await import(preferences);
          updatePreferences({ theme: { mode } });
        },
        { mode, preferences },
      );
      await page.waitForFunction(
        (dark) => document.documentElement.classList.contains('dark') === dark,
        mode === 'dark',
      );
      const shot = (kind) =>
        page.screenshot({
          path: `${output}/${width}-${mode}-${kind}.png`,
          animations: 'disabled',
        });
      await shot('list');
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        ),
        false,
      );
      await button('编辑上衣').click();
      await expect(modal.locator('input').first()).toHaveValue('上衣');
      await shot('editor');
      const box = await modal.boundingBox();
      assert.ok(box.x >= 0 && box.x + box.width <= width + 1);
      await modal.getByRole('button', { name: /取\s*消/ }).click();
      await modal.waitFor({ state: 'hidden' });
    }
  gate = new Promise((resolve) => {
    release = resolve;
  });
  const before = await button('编辑上衣').boundingBox();
  await button('刷新').click();
  await expect.poll(() => reads).toBe(3);
  const during = await button('编辑上衣').boundingBox();
  assert.equal(during.y, before.y);
  await button('为上衣新增子分类').click();
  await modal.locator('input').first().fill('针织衫');
  await modal.locator('[data-modal-confirm]').click();
  await button('编辑针织衫').waitFor();
  assert.deepEqual(writes.at(-1).body, {
    name: '针织衫',
    parentId: root,
    icon: null,
    sortOrder: 0,
  });
  const response = page.waitForResponse(
    (r) => r.request().method() === 'GET' && r.url().endsWith(path),
  );
  release();
  await response;
  await button('编辑针织衫').click();
  await modal.locator('input').first().fill('开衫');
  await modal.locator('[data-modal-confirm]').click();
  await button('删除开衫').click();
  await page.locator('.ant-popconfirm:visible').waitFor();
  await page.screenshot({
    path: `${output}/confirm.png`,
    animations: 'disabled',
  });
  await page.locator('.ant-popconfirm:visible .ant-btn-primary').click();
  await button('编辑开衫').waitFor({ state: 'hidden' });
  assert.deepEqual(
    writes.map((w) => w.method),
    ['POST', 'PUT', 'DELETE'],
  );
  assert.equal(writes.at(-1).key, `${path}/${id}`);
  assert.equal(reads, 3);
  for (const subset of [[], rows.slice(0, 1)]) {
    rows = subset;
    await button('刷新').click();
    await expect(
      page.locator('li').filter({ has: button('编辑上衣') }),
    ).toHaveCount(rows.length);
  }
  assert.deepEqual(errors, []);
  console.log('Web 衣橱分类管理验证通过');
} catch (error) {
  const body = await page.locator('body').innerText();
  console.error(errors, page.url(), body.slice(0, 650));
  await page.screenshot({ path: `${output}/failure.png` });
  throw error;
} finally {
  await browser.close();
}
