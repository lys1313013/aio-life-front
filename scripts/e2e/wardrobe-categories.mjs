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
const shirts = [
  ['T恤', 'shirt'], ['衬衫', 'shirt'], ['卫衣', 'shirt'],
  ['Polo衫', 'lucide-lab:shirt-folded-buttons'], ['打底衫', 'lucide-lab:shirt-long-sleeve'],
  ['背心', 'lucide-lab:vest'], ['吊带衫', 'lucide-lab:vest'],
  ['薄针织衫', 'lucide-lab:sweater'], ['开衫', 'icon-park-outline:clothes-cardigan'],
];
const bags = ['icon-park-outline:backpack', 'lucide-lab:bag-hand', 'lucide-lab:bag-hand',
  'lucide-lab:bag-hand', 'lucide:shopping-bag', 'lucide-lab:bag-hand', 'lucide-lab:bag-hand'];
for (const [index, group] of categories.entries()) {
  Object.assign(group, { parentId: null, sortOrder: index, preset: index !== 11,
    icon: index === 0 ? 'shirt' : index === 12 ? 'lucide-lab:bag-hand' : null });
  group.children.forEach((child, i) => {
    if (index === 0 && shirts[i]) child.name = shirts[i][0];
    Object.assign(child, { children: [], preset: group.preset, sortOrder: i,
      icon: index === 0 ? shirts[i]?.[1] ?? null : index === 12 ? bags[i] : null });
  });
}
const menu = {
  name: 'WardrobeCategoryAdmin',
  path,
  component: '/system/wardrobe-categories/index',
  meta: { title: '衣橱分类', authority: ['admin'], hideInMenu: true, menuId: '1913' },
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
    { id: '51', name: '通勤背包', categoryId: '1201', categoryName: '双肩包', season: ['春', '夏'], rating: 2, purchasePrice: 80 },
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
const bottoms = [
  ['裙子', 'skirt'],
  ['短裤', 'lucide-lab:shorts'],
  ['西裤', 'lucide-lab:trousers'],
  ['卫裤', 'icon-park-outline:clothes-pants-sweat'],
  ['工装裤', 'lucide-lab:trousers'],
  ['打底裤', 'lucide-lab:trousers'],
  ['阔腿裤', 'lucide-lab:trousers'],
  ['背带裤', 'lucide-lab:trousers'],
  ['裙裤', 'lucide-lab:skirt'],
  ['九分裤', 'lucide-lab:trousers'],
];
rows.push({ id: '20', name: '下装', icon: 'pants', parentId: null, sortOrder: 1 });
bottoms.forEach(([name, icon], index) => {
  rows.push({ id: String(203 + index), name, icon, parentId: '20', sortOrder: index + 3 });
});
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
  if (key === '/wardrobe/items/81') {
    const last = fixtures['/wardrobe/items'].at(-1);
    if (req.method() === 'GET') return ok(last);
    if (req.method() === 'PUT') {
      savedItems.push(req.postDataJSON());
      Object.assign(last, savedItems.at(-1));
      return ok(null);
    }
  }
  if (key === '/wardrobe/items') {
    const params = new URL(req.url()).searchParams;
    const category = params.get('categoryId');
    const items = fixtures[key].filter((row) => !category || row.categoryId === category);
    if (params.get('sort') === 'RATING_DESC') items.sort((a, b) => b.rating - a.rating);
    if (params.get('sort') === 'PRICE_ASC') items.sort((a, b) => a.purchasePrice - b.purchasePrice);
    const totalValue = items.reduce((sum, item) => sum + item.purchasePrice, 0);
    const usedCategoryIds = params.get('page') === '1'
      ? [...new Set(fixtures[key].map(row => row.categoryId))] : null;
    const size = Number(params.get('pageSize'));
    const start = (Number(params.get('page')) - 1) * size;
    return ok({ items: items.slice(start, start + size), usedCategoryIds,
      total: items.length, totalValue, seasonCount: { 春: 0, 夏: 0, 秋: 0, 冬: 0 } });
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
  const firstCard = page.locator('.wardrobe-item-card').first();
  await expect(firstCard.getByText('双肩包', { exact: true })).toBeVisible();
  await expect(firstCard).not.toContainText(/春|夏/);
  const sort = page.locator('.wardrobe-sort');
  await sort.click();
  await tree.getByText('喜爱度从高到低', { exact: true }).click();
  await expect(names).toHaveText(['旅行背包', '通勤背包']);
  await sort.click();
  await tree.getByText('价格从低到高', { exact: true }).click();
  await expect(names).toHaveText(['通勤背包', '旅行背包']);
  const tabs = page.getByRole('group', { name: '衣物类型筛选' });
  const tab = (name) => tabs.getByRole('button', { name, exact: true });
  await expect(tabs.getByRole('button')).toHaveText(['全部', '通勤 / 双肩包', '包袋 / 双肩包']);
  await tab('通勤 / 双肩包').click();
  await expect(names).toHaveText(['通勤背包']);
  await expect(filter).toHaveText('双肩包');
  await tab('全部').click();
  await expect(names).toHaveText(['通勤背包', '旅行背包']);
  await shot('tabs');
  const picker = page.getByRole('dialog', { name: '选择衣物分类' });
  const option = (name) => picker.getByRole('button', { name, exact: true });
  const nav = picker.getByRole('navigation', { name: '衣物分类导航' });
  const search = picker.getByPlaceholder('搜索分类');
  await button('全部分类').click();
  await expect(option('上衣 / 衬衫').locator('img')).toBeInViewport();
  await shot('filter');
  await nav.getByText('包袋', { exact: true }).click();
  await expect(option('包袋 / 双肩包')).toBeInViewport({ ratio: 1 });
  await expect(nav.getByText('包袋', { exact: true })).toHaveAttribute('aria-current', 'true');
  await option('包袋 / 双肩包').click();
  await expect(filter).toHaveText('双肩包');
  await expect(names).toHaveText(['旅行背包']);
  await expect(tab('包袋 / 双肩包')).toHaveAttribute('aria-pressed', 'true');
  await button('全部分类').click();
  await expect(picker.getByTitle('双肩包', { exact: true })).toHaveText('双肩包');
  await expect(option('包袋 / 双肩包')).toHaveAttribute('aria-pressed', 'true');
  await expect(option('包袋 / 双肩包')).toBeInViewport({ ratio: 1 });
  await search.fill('不存在的分类');
  await expect(picker.getByText('没有匹配的分类')).toBeVisible();
  await search.fill('上衣');
  await option('上衣').click();
  await expect(page.getByText('暂无衣物')).toBeVisible();
  await expect(tab('上衣')).toHaveAttribute('aria-pressed', 'true');
  await button('清除分类').click();
  await expect(tab('上衣')).toHaveCount(0);
  await expect(names).toHaveText(['通勤背包', '旅行背包']);
  await button('新增').click();
  await modal.locator('input').first().fill('模拟背包');
  const field = button('请选择分类');
  await field.click();
  await search.fill('双肩包');
  await expect(option('通勤 / 双肩包')).toBeVisible();
  await expect(option('包袋 / 双肩包')).toBeInViewport({ ratio: 1 });
  await shot('picker');
  await option('包袋 / 双肩包').click();
  await expect(field).toHaveText('双肩包');
  const count = savedItems.length;
  await modal.locator('[data-modal-confirm]').click();
  await modal.waitFor({ state: 'hidden' });
  assert.equal(savedItems.length, count + 1);
  assert.equal(savedItems.at(-1).categoryId, bagId);
}
async function checkSecondPage() {
  const items = fixtures['/wardrobe/items'];
  for (let i = 53; i <= 81; i++) {
    items.push({ id: String(i), name: '衣物' + i, purchasePrice: i + 100,
      categoryId: i === 81 ? '9001' : bagId, rating: 2, isPinned: 0, status: '1' });
  }
  await page.reload();
  const tabs = page.getByRole('group', { name: '衣物类型筛选' });
  await page.locator('.ant-pagination-item-2').click();
  await button('编辑衣物：衣物81').click();
  await expect(tabs.getByText('衬衫')).toBeVisible();
  await button('请选择分类').click();
  const picker = page.getByRole('dialog', { name: '选择衣物分类' });
  await expect(picker.getByRole('button', { name: '上衣 / 衬衫' })).toHaveAttribute('aria-pressed', 'true');
  await picker.getByRole('button', { name: '上衣 / 卫衣' }).click();
  await modal.locator('[data-modal-confirm]').click();
  await modal.waitFor({ state: 'hidden' });
  await expect(tabs.getByText('卫衣')).toBeVisible();
  await expect(tabs.getByText('衬衫')).toHaveCount(0);
  await expect(page.locator('.ant-pagination-item-active')).toHaveText('2');
  await expect(button('编辑衣物：衣物81')).toBeEnabled();
  assert.deepEqual(savedItems.at(-1), { categoryId: '9002' });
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
  await checkSecondPage();
  await page.goto(`${origin}/profile?tab=categories`);
  const personal = page.getByRole('region', { name: '衣橱分类', exact: true });
  const shirtsGroup = personal.getByRole('region', { name: '上衣', exact: true });
  const head = button('查看分类上衣');
  const shirt = button('查看分类衬衫');
  await head.waitFor();
  for (const width of [390, 820, 1440])
    for (const mode of ['light', 'dark']) {
      const shot = await setupViewport(width, mode);
      await expect(head).toHaveAttribute('aria-expanded', 'false');
      await expect(shirt.locator('img')).toHaveCount(0);
      await shot('personal');
      await head.click();
      await expect(shirt.locator('img')).toBeVisible();
      await expect(shirtsGroup.getByRole('button', { name: '为上衣新增子分类' })).toBeVisible();
      assert.equal(await personal.evaluate(el => el.scrollWidth > el.clientWidth), false);
      await shot('expanded');
      await head.click();
    }
  await shirt.click();
  await expect(modal.getByText('系统预设')).toBeVisible();
  await modal.getByRole('button', { name: /关\s*闭/ }).click();
  await modal.waitFor({ state: 'hidden' });
  await page.goto(`${origin}/profile?tab=admin-categories`);
  const nav = page.getByRole('navigation', { name: '分类管理（管理员）' });
  await expect(nav.getByRole('button')).toHaveText(['衣橱分类']);
  await page.getByRole('status', { name: '加载中' }).waitFor();
  release();
  await button('重试').waitFor();
  failRead = false;
  await button('重试').click();
  await button('编辑上衣').waitFor();
  const rowFor = (name) => page.locator('li').filter({ has: button(`编辑${name}`) });
  await expect(rowFor('上衣').locator('img')).toHaveCount(0);
  await expect(rowFor('下装').locator('img')).toBeVisible();
  const drawings = new Set();
  for (const [name] of bottoms) {
    const art = rowFor(name).locator('img');
    await expect(art).toBeVisible();
    await expect.poll(() => art.evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
    drawings.add(await art.getAttribute('src'));
  }
  assert.equal(drawings.size, bottoms.length);
  await button('编辑裙子').click();
  await expect(modal.locator('img')).toHaveAttribute('src', await rowFor('裙子').locator('img').getAttribute('src'));
  await modal.getByRole('button', { name: /取\s*消/ }).click();
  await modal.waitFor({ state: 'hidden' });
  await page
    .getByText('登录成功', { exact: true })
    .waitFor({ state: 'hidden' });
  for (const width of [390, 820, 1440])
    for (const mode of ['light', 'dark']) {
      const shot = await setupViewport(width, mode);
      await rowFor('下装').evaluate(el => el.scrollIntoView({ block: 'start' }));
      await shot('bottoms');
      await button('编辑上衣').scrollIntoViewIfNeeded();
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
