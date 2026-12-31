import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';

import { chromium, expect } from '@playwright/test';

const origin = process.env.HOUSEHOLD_WEB_ORIGIN || 'http://127.0.0.1:5666';
const output = 'node_modules/.cache/household';
const preferences = `/@fs${new URL('../../packages/@core/preferences/src/index.ts', import.meta.url).pathname}`;
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  channel: process.env.CI ? undefined : 'chrome',
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const path = '/household';
const root = '900719925474099399';
const id = '900719925474099401';
const menu = {
  name: 'Household',
  path,
  component: '/household/index',
  meta: { title: '生活用品' },
};
const fixtures = {
  '/auth/login': { accessToken: 'household-fixture' },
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
      meta: { title: '系统管理', menuId: '1900' },
      children: [
        { name: 'UserCenter', path: '/system/user', component: 'system/user/index', meta: { title: '用户中心', menuId: '1901' } },
      ],
    },
    {
      name: 'Goods',
      path: '/goods',
      component: 'BasicLayout',
      meta: { title: '资产' },
      children: [
        {
          name: 'Wardrobe',
          path: '/wardrobe',
          component: '/wardrobe/index',
          meta: { title: '衣橱' },
        },
        menu,
        {
          name: 'CategoryConfig',
          path: '/my-hub/exercise/category-config',
          component: '/my-hub/exercise/category-config/index',
          meta: { title: '通用分类' },
        },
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
  '/wardrobe/items': { usedCategoryIds: [], items: [], total: 0, totalValue: 0, seasonCount: { 春: 0, 夏: 0, 秋: 0, 冬: 0 } },
  '/wardrobe/stats': {
    totalCount: 0,
    totalValue: 0,
    avgPurchasePrice: 0,
    seasonCount: {},
    categoryCount: {},
  },
};
const writes = [];
let rows = [];
let release;
const gate = new Promise((resolve) => {
  release = resolve;
});
let fail = true;
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.route(`${origin}/api/**`, async (route) => {
  const req = route.request();
  const key = new URL(req.url()).pathname.slice(4);
  const ok = (data) =>
    route.fulfill({ json: { code: 0, message: null, data } });
  if (Object.hasOwn(fixtures, key)) return ok(fixtures[key]);
  if (key === '/userDictType/getByDictType')
    return ok({
      dictDetailList: [
        { id: root, dictLabel: '口腔护理' },
        { id, parentId: root, dictLabel: '牙膏' },
        { id: '4', parentId: root, dictLabel: '牙刷' },
        { id: '5', dictLabel: '美妆彩妆' },
        { id: '6', parentId: '5', dictLabel: '口红' },
      ],
    });
  if (key === '/userDictType/dictTypeEnum')
    return ok([
      { label: '运动类型', value: 'exercise_type', maxLevel: 1 },
      { label: '设备类型', value: 'device_type', maxLevel: 1 },
      { label: '生活用品类型', value: 'household_type', maxLevel: 2 },
    ]);
  if (key === '/userDictData/query' || key === '/userDictData/admin/query') {
    const params = new URL(req.url()).searchParams;
    if (params.get('dictType') !== 'household_type')
      return ok({ items: [], total: 0 });
    const child = params.get('parentId') === root;
    return ok({
      items: [
        {
          dictLabel: child ? '牙膏' : '口腔护理',
          id: child ? id : root,
          preset: true,
          dictType: 'household_type',
          isEnabled: 1,
          sortOrder: 10,
        },
      ],
      total: 1,
    });
  }
  if (key.startsWith('/household/items')) {
    if (req.method() === 'GET') {
      await gate;
      if (fail)
        return route.fulfill({ json: { code: 1, message: '模拟查询失败' } });
      return ok({ items: rows, total: rows.length });
    }
    const body = req.postData() ? req.postDataJSON() : null;
    writes.push({ key, body, method: req.method() });
    const result = { ...body, id, typeName: '口腔护理 / 牙膏' };
    rows = req.method() === 'DELETE' ? [] : [result];
    if (req.method() === 'DELETE') return ok(true);
    return ok(req.method() === 'POST' ? rows : result);
  }
  errors.push(key);
  return route.fulfill({
    status: 400,
    json: { code: 1, message: '未声明的模拟接口' },
  });
});
try {
  await page.goto(`${origin}/auth/login`);
  await page.locator('input:not([type="password"])').first().fill('fixture');
  await page.locator('input[type="password"]').fill('fixture-password');
  await page
    .locator('button')
    .filter({ hasText: /^登录$/ })
    .click();
  await page.waitForURL('**/wardrobe', { timeout: 60_000 });
  const entry = page.getByText('生活用品', { exact: true }).first();
  if (!(await entry.isVisible()))
    await page.getByText('资产', { exact: true }).first().click();
  await entry.click();
  await page.getByLabel('正在加载生活用品').waitFor();
  release();
  await page.getByText('加载失败，重试').waitFor();
  fail = false;
  await page.getByText('加载失败，重试').click();
  await page.getByText('暂无生活用品').waitFor();
  const add = page.locator('.global-floating-btn:visible').first();
  await add.click({ timeout: 5000 });
  const editor = page.getByRole('region', { name: /^(新增|编辑)$/ });
  await expect(editor.getByRole('heading')).toHaveText('新增');
  await expect(page).toHaveURL(/edit=new/);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await editor.locator('input').first().fill('薄荷牙膏');
  await editor.locator('.ant-select').first().click();
  await editor.locator('.ant-select input').first().fill('牙膏');
  await page
    .locator('.ant-select-tree-title')
    .filter({ hasText: '牙膏' })
    .click();
  await editor.locator('.ant-btn-primary').click();
  await page.getByLabel('编辑薄荷牙膏').click();
  await expect(editor.getByRole('heading')).toHaveText('编辑');
  await expect(page).toHaveURL(new RegExp(`edit=${id}`));
  assert.equal(writes[0].body.typeId, id);
  await editor.locator('input').first().fill('新牙膏');
  await editor.locator('.ant-btn-primary').click();
  await page.getByLabel('删除新牙膏').click();
  await page.locator('.ant-popconfirm .ant-btn-primary').click();
  await page.getByText('暂无生活用品').waitFor();
  assert.deepEqual(
    writes.map((w) => w.method),
    ['POST', 'PUT', 'DELETE'],
  );
  rows = Array.from({ length: 8 }, (_, i) => ({
    id: id + i,
    name: i ? '薄荷牙膏' : '长名称牙膏'.repeat(9),
    status: i % 4,
    typeId: i === 0 ? '900719925474099499' : id,
    typeName: i === 0 ? '口腔护理 / 停用牙膏' : '口腔护理 / 牙膏',
    spec: '120g',
    brand: '品牌',
    location: '浴室',
    purchasePrice: 0,
    effectiveExpiryDate: '2027-08-25',
  }));
  await page.locator('.ant-input-search-button').first().click();
  await page.locator('article').first().waitFor();
  await expect(page.locator('article').first()).toContainText('停用牙膏 · 品牌');
  await expect(page.locator('article').filter({ hasText: '口腔护理 /' })).toHaveCount(0);
  for (const width of [390, 820, 1440])
    for (const mode of ['light', 'dark']) {
      await page.setViewportSize({ width, height: 850 });
      await page.evaluate(
        async ({ mode, preferences }) => {
          const { updatePreferences } = await import(preferences);
          updatePreferences({ theme: { mode } });
        },
        { mode, preferences },
      );
      await page
        .locator('.ant-message-notice')
        .first()
        .waitFor({ state: 'hidden' });
      await (mode === 'dark'
        ? expect(page.locator('html')).toHaveClass(/dark/)
        : expect(page.locator('html')).not.toHaveClass(/dark/));
      await page.evaluate(async () => {
        await Promise.allSettled(
          document
            .getAnimations()
            .filter(
              (animation) =>
                animation.effect.getTiming().iterations !== Infinity,
            )
            .map((animation) => animation.finished),
        );
      });
      await page.screenshot({
        animations: 'disabled',
        path: `${output}/${width}-${mode}.png`,
      });
      await page.getByLabel('编辑薄荷牙膏').first().click();
      await editor.waitFor();
      await expect(editor).toBeInViewport();
      const save = editor.getByRole('button', { name: /保.*存/ });
      await expect(save).toBeInViewport({ ratio: 1 });
      await expect(page.locator('article:visible')).toHaveCount(0);
      await page.screenshot({
        animations: 'disabled',
        path: `${output}/${width}-${mode}-form.png`,
      });
      const tree = editor.locator('.ant-tree-select');
      await tree.click();
      await tree.locator('input').fill('口红');
      const match = page
        .locator('.ant-select-tree-title:visible')
        .filter({ hasText: '美妆彩妆 / 口红' });
      await expect(match).toBeInViewport();
      await page.screenshot({
        animations: 'disabled',
        path: `${output}/${width}-${mode}-picker.png`,
      });
      await match.click();
      await expect(tree.locator('.ant-select-selection-item')).toHaveText('口红');
      await editor.locator('textarea').scrollIntoViewIfNeeded();
      await expect(editor.locator('textarea')).toBeInViewport();
      await expect(save).toBeInViewport({ ratio: 1 });
      await (width === 390 && mode === 'light'
        ? page.goBack()
        : editor.getByRole('button', { name: /取.*消/ }).click());
      await editor.waitFor({ state: 'hidden' });
    }
  const filter = page.locator('.ant-tree-select:visible').first();
  await filter.click();
  const query = page.waitForRequest(
    (request) =>
      request.url().includes('/household/items') &&
      new URL(request.url()).searchParams.get('typeId') === root,
  );
  await page
    .locator('.ant-select-tree-title:visible')
    .filter({ hasText: /^口腔护理$/ })
    .click();
  await query;
  for (const [label, tab] of [['分类管理', 'categories'], ['分类管理（管理员）', 'admin-categories']]) {
    await page.goto(`${origin}/profile?tab=${tab}`);
    const nav = page.getByRole('navigation', { name: label, exact: true });
    if (tab === 'categories') {
      await nav.getByRole('button', { name: '衣橱分类', exact: true }).click();
      await expect(page.getByRole('textbox', { name: '搜索衣橱分类' })).toBeVisible();
    }
    await nav.getByRole('button', { name: '生活用品分类', exact: true }).click();
    await page.getByLabel('管理口腔护理子分类').first().click();
    await expect(page.getByText('牙膏', { exact: true }).first()).toBeVisible();
    await page.screenshot({
      animations: 'disabled',
      path: `${output}/${label}.png`,
    });
  }
  assert.deepEqual(errors, []);
  console.log('household passed');
} catch (error) {
  console.log(errors, await page.locator('body').innerText());
  await page.screenshot({
    animations: 'disabled',
    path: `${output}/failure.png`,
  });
  throw error;
} finally {
  await browser.close();
}
