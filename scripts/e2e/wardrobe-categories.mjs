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
const bagId = '900719925474099411';
const categories = [
  ...[
    '上衣',
    '下装',
    '鞋子',
    '配饰',
    '外套',
    '套装',
    '家居服',
    '运动装',
    '内衣',
    '袜子',
    '首饰',
  ].map((name, i) => ({
    id: String(i + 1),
    name,
    children: Array.from({ length: 12 }, (_, j) => ({
      id: `9${i}${j.toString().padStart(2, '0')}`,
      name: `模拟子类${j + 1}`,
      parentId: String(i + 1),
    })),
  })),
  {
    id: '12',
    name: '通勤',
    children: [{ id: '1201', name: '双肩包', parentId: '12' }],
  },
  {
    id: '13',
    name: '包袋',
    children: [
      { id: bagId, name: '双肩包', parentId: '13' },
      ...['单肩包', '斜挎包', '手提包', '托特包', '腰包', '胸包'].map(
        (name, i) => ({
          id: String(1302 + i),
          name,
          parentId: '13',
        }),
      ),
    ],
  },
];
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
  '/wardrobe/categories': categories,
  '/wardrobe/items': [
    { id: '51', name: '通勤背包', categoryId: '1201', rating: 2, purchasePrice: 80 },
    { id: '52', name: '旅行背包', categoryId: bagId, rating: 4, purchasePrice: 120 },
  ],
  '/wardrobe/stats': {
    totalCount: 2,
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
const savedItems = [];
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
  if (key === '/wardrobe/items' && req.method() === 'POST') {
    savedItems.push(req.postDataJSON());
    return ok(null);
  }
  if (key === '/wardrobe/items') {
    const params = new URL(req.url()).searchParams;
    const category = params.get('categoryId');
    const items = fixtures[key].filter((row) => !category || row.categoryId === category);
    if (params.get('sort') === 'RATING_DESC') items.sort((a, b) => b.rating - a.rating);
    if (params.get('sort') === 'PRICE_ASC') items.sort((a, b) => a.purchasePrice - b.purchasePrice);
    const totalValue = items.reduce((sum, item) => sum + item.purchasePrice, 0);
    const usedCategoryIds = params.get('page') === '1' ? fixtures[key].map(row => row.categoryId) : null;
    return ok({ items, usedCategoryIds, total: items.length, totalValue, seasonCount: { 春: 0, 夏: 0, 秋: 0, 冬: 0 } });
  }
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
async function setupViewport(width, mode) {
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
  return (kind) =>
    page.screenshot({
      path: `${output}/${width}-${mode}-${kind}.png`,
      animations: 'disabled',
    });
}
async function checkCategorySelection(shot) {
  const filter = page.locator('.wardrobe-category-filter');
  const names = page.locator('.wardrobe-item-card .item-name');
  const tree = page.locator('.ant-select-dropdown:visible');
  await expect(names).toHaveText(['通勤背包', '旅行背包']);
  const sort = page.locator('.wardrobe-sort');
  await sort.click();
  await tree.getByText('喜爱度从高到低', { exact: true }).click();
  await expect(names).toHaveText(['旅行背包', '通勤背包']);
  await sort.click();
  await tree.getByText('价格从低到高', { exact: true }).click();
  await expect(names).toHaveText(['通勤背包', '旅行背包']);
  await filter.click();
  await expect(tree.getByText('上衣', { exact: true })).toBeVisible();
  await expect(tree.getByText('上衣 / 模拟子类1', { exact: true })).toHaveCount(
    0,
  );
  await filter.getByRole('combobox').fill('双肩包');
  await expect(tree.getByText('通勤 / 双肩包', { exact: true })).toBeVisible();
  await expect(tree.getByText('包袋 / 双肩包', { exact: true })).toBeInViewport(
    { ratio: 1 },
  );
  await shot('filter');
  await tree.getByText('包袋 / 双肩包', { exact: true }).click();
  await expect(filter).toContainText('包袋 / 双肩包');
  await expect(names).toHaveText(['旅行背包']);
  await filter.hover();
  await filter.locator('.ant-select-clear').click();
  await expect(names).toHaveText(['通勤背包', '旅行背包']);
  await button('新增').click();
  await modal.locator('input').first().fill('模拟背包');
  const field = modal.getByLabel('请选择分类');
  await field.click();
  await field.getByRole('combobox').fill('双肩包');
  await expect(tree.getByText('包袋 / 双肩包', { exact: true })).toBeInViewport(
    { ratio: 1 },
  );
  await shot('picker');
  await tree.getByText('包袋 / 双肩包', { exact: true }).click();
  await expect(field.getByTitle('包袋 / 双肩包')).toBeVisible();
  const count = savedItems.length;
  await modal.locator('[data-modal-confirm]').click();
  await modal.waitFor({ state: 'hidden' });
  assert.equal(savedItems.length, count + 1);
  assert.equal(savedItems.at(-1).categoryId, bagId);
}
try {
  await page.goto(`${origin}/auth/login`);
  await page.locator('input:not([type="password"])').first().fill('fixture');
  await page.locator('input[type="password"]').fill('fixture-password');
  await page
    .locator('button')
    .filter({ hasText: /^登录$/ })
    .click();
  await page.waitForURL('**/wardrobe', { timeout: 60_000 });
  await page
    .getByText('登录成功', { exact: true })
    .waitFor({ state: 'hidden' });
  for (const width of [390, 820, 1440])
    for (const mode of ['light', 'dark']) {
      await checkCategorySelection(await setupViewport(width, mode));
    }
  // 小屏会自动收起侧栏，恢复桌面布局后从菜单进入分类管理。
  await page.evaluate(async (preferences) => {
    const { updatePreferences } = await import(preferences);
    updatePreferences({ sidebar: { collapsed: false } });
  }, preferences);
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
      const shot = await setupViewport(width, mode);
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
