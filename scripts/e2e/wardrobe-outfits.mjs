import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';

import { chromium, expect } from '@playwright/test';

const origin = process.env.WARDROBE_WEB_ORIGIN || 'http://127.0.0.1:5666';
const output = 'node_modules/.cache/wardrobe-outfits';
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  channel: process.env.CI ? undefined : 'chrome',
});
const page = await browser.newPage({ viewport: { width: 1440, height: 940 } });
const preferences = `/@fs${
  new URL('../../packages/@core/preferences/src/index.ts', import.meta.url)
    .pathname
}`;
const button = (ctx, name) => ctx.getByRole('button', { name, exact: true });
const attachmentKey = (i) =>
  `b3863ef5-d24e-4120-964e-${String(i).padStart(12, '0')}`;
const rows = [
  ['深蓝外套', '5'],
  ['卡其长裤', '2'],
  ['皮鞋', '3'],
  ['珍珠项链', '261219040000001201'],
  ['金戒指', '261219040000001206'],
  ['银戒指', '261219040000001206'],
  ['棕色手提包', '261219040000001100'],
  ['棉麻衬衫', '1'],
  ['腕表', '403'],
  ['无图手镯', '261219040000001205'],
  ['手工腕表', '900719925474099399'],
].map(([name, categoryId], i) => ({
  id: `92233720368547757${String(i).padStart(2, '0')}`,
  name,
  categoryId,
  fileId: i >= 9 ? null : attachmentKey(i + 72),
  status: '1',
  rating: 0,
  isPinned: 0,
  season: ['春', '秋'],
}));
const directory = [
  ['1', '上衣'],
  ['2', '下装'],
  ['3', '鞋子'],
  ['5', '外套'],
  ['4', '配饰'],
  ['403', '手表', '4'],
  ['261219040000001100', '包袋'],
  ['261219040000001200', '首饰'],
  ['261219040000001201', '项链', '261219040000001200'],
  ['261219040000001206', '戒指', '261219040000001200'],
  ['261219040000001205', '手镯', '261219040000001200'],
  ['900719925474099398', '手作'],
  ['900719925474099399', '手表', '900719925474099398'],
].map(([id, name, parentId]) => ({
  id,
  name,
  parentId: parentId ?? null,
  preset: !id.startsWith('9007'),
  children: [],
}));
const categories = directory
  .filter((row) => !row.parentId)
  .map((row) => ({
    ...row,
    children: directory.filter((child) => child.parentId === row.id),
  }));
const images = [
  '<path fill="#253448" d="M33 8 13 18 3 78 17 81 24 45 21 92H79L76 45 83 81 97 78 87 18 67 8Z"/><path d="M33 8 50 31 67 8M50 31V92M57 35H70V49H57Z" stroke="#c2b49a" fill="none"/>',
  '<path fill="#aa9276" d="M23 3H77L82 95 55 97 50 36 45 97 18 95Z"/><path stroke="#dbc4af" fill="none" d="M23 11H77M50 11V29M28 23 40 13M60 13 72 23"/>',
  '<path fill="#4c392e" d="M9 27 25 34 46 28 61 42 Q94 45 94 60 L90 68H8Z"/><path d="M8 68H90" stroke="#201d19" stroke-width="4"/>',
  '<path d="M8 12Q50 162 92 12" fill="none" stroke="#b29954" stroke-width="4"/><circle cx="50" cy="85" r="8" fill="white" stroke="#b29954" />',
  '<circle cx="50" cy="52" r="31" stroke="#bd9247" stroke-width="12" fill="none"/>',
  '<circle cx="50" cy="52" r="30" stroke="#999b9d" stroke-width="10" fill="none"/><circle cx="50" cy="22" r="10" fill="white" />',
  '<rect x="31" y="10" width="38" height="65" rx="17" fill="none" stroke="#78513a" stroke-width="5"/><rect x="8" y="34" width="84" height="56" rx="6" fill="#81553b"/><path d="M10 48H90M48 46V57" stroke="#d8b574" stroke-width="4"/>',
  '<path fill="#9bb0bc" d="M33 8 5 27 14 48 23 42 23 90H77V42L86 48 95 27 67 8Q50 25 33 8Z"/>',
  '<rect x="37" y="2" width="26" height="96" rx="5" fill="#83573c"/><circle cx="50" cy="50" r="26" fill="#fff" stroke="#c3b08a" stroke-width="6"/>',
].map(
  (shape) =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="200" height="200"><rect width="100" height="100" rx="6" fill="#e7e3db"/>${
      shape
    }</svg>`,
);
const copyId = '900719925474099376';
const lookId = '900719925474099375';
function describe(body, id, version) {
  return {
    ...body,
    id,
    hasCustomOrder: false,
    version,
    items: body.items.map(({ itemId, ...rest }) => ({
      ...rest,
      item: rows.find((row) => row.id === itemId),
    })),
  };
}

const mocks = {
  '/auth/login': { accessToken: 'wardrobe-test' },
  '/user/info': {
    id: '1',
    userId: '1',
    username: 'fixture',
    realName: '模拟用户',
    roles: ['admin'],
    homePath: '/wardrobe',
  },
  '/auth/codes': ['admin'],
  '/menu/all': [
    {
      name: 'Goods',
      path: '/goods',
      component: 'BasicLayout',
      meta: { title: '物品' },
      children: [
        {
          name: 'Wardrobe',
          path: '/wardrobe',
          component: '/wardrobe/index',
          meta: { title: '衣橱' },
        },
      ],
    },
  ],
  '/auth/secondary-lock/menus': [],
  '/menu/visuals': { menus: [], cards: {} },
  '/menu/preferences': { menus: [], hiddenMenuIds: [] },
  '/auth/wechat/web/capabilities': { enabled: false },
  '/message/unread-count': { count: 0 },
  '/message/list': [],
  '/message/page': { items: [], total: 0 },
  '/wardrobe/categories': categories,
  '/wardrobe/items': {
    items: rows,
    total: rows.length,
    seasonCount: { 春: rows.length, 夏: 0, 秋: rows.length, 冬: 0 },
    totalValue: 0,
    usedCategoryIds: [...new Set(rows.map((row) => row.categoryId))],
  },
};
const errors = [];
const queries = [];
const writes = [];
const moves = [];
let failMove = false;
let conflict = false;
let failCollection = false;
let looks = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.route(`${origin}/api/**`, async (route) => {
  const req = route.request();
  const url = new URL(req.url());
  const path = url.pathname.slice(4);
  const p = url.searchParams;
  const ok = (data) =>
    route.fulfill({ json: { code: 0, message: null, data } });
  const fail = (message) =>
    route.fulfill({ json: { code: 1, message, data: null } });
  if (Object.hasOwn(mocks, path)) return ok(mocks[path]);
  const photo = rows.findIndex((r) => `/file/preview/${r.fileId}` === path);
  if (photo !== -1)
    return route.fulfill({ contentType: 'image/svg+xml', body: images[photo] });
  if (path.startsWith('/wardrobe/items/'))
    return ok(rows.find((r) => path.endsWith(`/${r.id}`)));
  if (path === '/wardrobe/outfits' && req.method() === 'GET') {
    queries.push(p);
    if (failCollection) return fail('读取场景失败');
    const filtered = looks.filter(
      (row) =>
        (!p.get('itemId') ||
          row.items.some((i) => i.item.id === p.get('itemId'))) &&
        (!p.get('keyword') ||
          row.name?.includes(p.get('keyword')) ||
          row.scene?.some((s) => s.includes(p.get('keyword')))) &&
        (!p.has('season') ||
          p.getAll('season').some((s) => row.season?.includes(s))),
    );
    const selected = filtered.filter(
      (row) =>
        !p.has('scene') ||
        p.getAll('scene').some((s) => row.scene?.includes(s)),
    );
    const number = Number(p.get('page'));
    const size = Number(p.get('pageSize'));
    return ok({
      items: selected.slice((number - 1) * size, number * size),
      total: selected.length,
      scenes:
        number === 1
          ? [...new Set(filtered.flatMap((r) => r.scene ?? []))]
          : null,
    });
  }
  if (path === '/wardrobe/outfits/order' && req.method() === 'PUT') {
    const move = req.postDataJSON();
    moves.push(move);
    if (failMove) return fail('调整搭配失败');
    const [source] = looks.splice(
      looks.findIndex((row) => row.id === move.id),
      1,
    );
    const target = looks.findIndex((row) => row.id === move.targetId);
    looks.splice(target + (move.after ? 1 : 0), 0, source);
    for (const row of looks) row.hasCustomOrder = true;
    return ok(looks.map((row) => row.id));
  }
  if (path === '/wardrobe/outfits' && req.method() === 'POST') {
    const data = req.postDataJSON();
    writes.push(data);
    const row = describe(data, looks.length > 0 ? copyId : lookId, 1);
    if (!row.scene?.length) row.scene = null;
    looks.unshift(row);
    return ok(row);
  }
  const look = looks.find((r) => path === `/wardrobe/outfits/${r.id}`);
  if (look) {
    if (req.method() === 'GET') return ok(look);
    if (req.method() === 'DELETE') {
      if (p.get('version') !== String(look.version)) return fail('版本错误');
      looks = looks.filter((row) => row.id !== look.id);
      return ok(null);
    }
    if (req.method() === 'PUT') {
      const patch = req.postDataJSON();
      writes.push(patch);
      if (conflict || patch.version !== look.version)
        return fail('搭配已更新或不存在，请重新打开');
      Object.assign(
        look,
        patch.items
          ? describe(patch, look.id, patch.version + 1)
          : { ...patch, version: patch.version + 1 },
      );
      if (!look.scene?.length) look.scene = null;
      return ok(look);
    }
  }
  errors.push(`未声明的模拟接口 ${req.method()} ${path}`);
  return route.fulfill({
    status: 400,
    json: { code: 1, message: '未声明的模拟接口' },
  });
});
async function viewport(width, height, mode, name) {
  await page.setViewportSize({ width, height });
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
  await expect
    .poll(() =>
      page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    )
    .toBe(true);
  await page.screenshot({
    path: `${output}/${name}.png`,
    animations: 'disabled',
  });
}
const board = page.locator('.outfit-board.live');
const stock = page.locator('.library');
const modal = page.locator('.ant-modal:visible');
const pick = (i) => button(stock, rows[i].name).click();
async function drag(locator, x, y) {
  const box = await locator.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(x, y, { steps: 12 });
  await page.mouse.up();
}

try {
  page.setDefaultTimeout(15_000);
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
  await expect(button(page, '搭配：深蓝外套')).toBeVisible({ timeout: 30_000 });
  await viewport(1440, 940, 'light', 'entry');
  await button(page, '搭配：深蓝外套').click();
  await page.getByText('用它搭配', { exact: true }).click();
  await expect(button(board, rows[0].name)).toBeVisible();
  await expect(button(page, '自由平铺')).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await button(page, '穿着排列').click();
  await expect(stock.locator('.choice')).toHaveCount(rows.length);
  await expect(page.getByText('本地照片')).toHaveCount(0);
  const tabs = stock.getByRole('group', { name: '衣物类型' });
  await expect(tabs.getByRole('button')).toHaveText([
    '全部',
    '上衣',
    '下装',
    '鞋子',
    '外套',
    '配饰 / 手表',
    '包袋',
    '项链',
    '戒指',
    '手镯',
    '手作 / 手表',
  ]);
  await button(tabs, '手作 / 手表').click();
  await expect(stock.locator('.choice .name')).toHaveText(['手工腕表']);
  await button(tabs, '外套').click();
  await expect(stock.locator('.choice .name')).toHaveText(['深蓝外套']);
  await button(tabs, '上衣').click();
  await expect(stock.locator('.choice .name')).toHaveText(['棉麻衬衫']);
  await button(tabs, '全部').click();
  const bounds = await board.boundingBox();
  await drag(
    button(stock, rows[1].name),
    bounds.x + bounds.width * 0.5,
    bounds.y + bounds.height * 0.6,
  );
  await expect(board.locator('.piece')).toHaveCount(2);
  await pick(2);
  await button(page, '自由平铺').click();
  await expect(board.locator('.piece')).toHaveCount(3);
  await viewport(1440, 940, 'light', 'flat-three');
  const first = await button(board, rows[0].name).boundingBox();
  const second = await button(board, rows[1].name).boundingBox();
  assert.ok(second.y - first.y > bounds.height * 0.15);
  await button(page, '穿着排列').click();
  for (const i of [3, 4, 5, 6, 8]) await pick(i);
  await expect(board.locator('.piece')).toHaveCount(8);
  await viewport(1440, 940, 'light', 'wear');
  await viewport(820, 1000, 'dark', 'tablet');
  await viewport(390, 844, 'dark', 'phone');
  await viewport(1440, 940, 'dark', 'desktop');
  await button(page, '自由平铺').click();
  await viewport(1440, 940, 'dark', 'flat-auto');
  await button(board, rows[0].name).click();
  await button(page, '旋转').click();
  await button(page, '取景').click();
  await modal.getByRole('slider').fill('1.6');
  await modal.locator('[data-modal-confirm]').click();
  await expect(modal).toHaveCount(0);
  await viewport(1440, 940, 'dark', 'flat');
  const flat = await board.boundingBox();
  await drag(
    button(board, rows[4].name),
    flat.x + flat.width + 21,
    flat.y + 120,
  );
  await expect(board.locator('.piece')).toHaveCount(7);
  await button(page, '穿着排列').click();
  await expect(button(board, rows[4].name)).toHaveCount(0);
  await button(page, '撤销').click();
  await expect(board.locator('.piece')).toHaveCount(8);
  await button(page, '自由平铺').click();
  await button(page, '保存').click();
  await modal
    .getByRole('textbox', { name: '名称', exact: true })
    .fill('珍珠通勤');
  const rating = button(modal, '喜爱度 5 颗红心');
  await expect(rating).toBeInViewport();
  await expect(modal.getByRole('switch', { name: '固定到首页' })).toHaveCount(
    0,
  );
  await rating.click();
  await expect(rating).toHaveAttribute('aria-pressed', 'true');
  await button(modal, '秋').click();
  await button(modal, '通勤').click();
  await button(modal, '其他').click();
  await modal.getByRole('textbox', { name: '自定义场景' }).fill('夜跑');
  await button(modal, '添加场景').click();
  await expect(button(modal, '夜跑')).toHaveAttribute('aria-pressed', 'true');
  await modal.getByPlaceholder('输入场景').fill(' 朋友聚会 ');
  await viewport(1440, 940, 'dark', 'save');
  await modal.locator('[data-modal-confirm]').click();
  await expect(button(page, '打开搭配珍珠通勤')).toBeVisible();
  const card = button(page, '打开搭配珍珠通勤');
  await expect(
    card.getByRole('img', { name: '喜爱度 5 颗红心' }),
  ).toBeVisible();
  assert.equal(writes[0].rating, 5);
  assert.equal(writes.length, 1);
  assert.deepEqual(writes[0].scene, ['通勤', '夜跑', '朋友聚会']);
  assert.deepEqual(writes[0].season, ['秋']);
  assert.equal(writes[0].displayMode, 'FLAT');
  assert.equal(writes[0].items[0].itemId, rows[0].id);
  assert.equal(writes[0].items[0].flatLayout.frame.zoom, 1.6);
  assert.ok(!writes[0].items[0].wearLayout.frame);
  assert.deepEqual(Object.keys(writes[0].items[0]).toSorted(), [
    'flatLayout',
    'itemId',
    'wearLayout',
  ]);
  await button(page, '朋友聚会').click();
  await expect.poll(() => queries.at(-1).get('scene')).toBe('朋友聚会');
  const scenes = page.getByRole('group', { name: '场景筛选' });
  await expect(card).toBeVisible();
  failCollection = true;
  await button(scenes, '通勤').click();
  const retry = button(page, '重试加载');
  await expect(retry).toBeVisible();
  await expect(card).toHaveCount(0);
  await expect(page.getByText('暂无搭配')).toHaveCount(0);
  failCollection = false;
  await retry.click();
  await expect(card).toBeVisible();
  assert.equal(queries.at(-1).get('page'), '1');
  await expect
    .poll(() => queries.at(-1).getAll('scene'))
    .toEqual(['朋友聚会', '通勤']);
  await expect(button(scenes, '朋友聚会')).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(button(scenes, '通勤')).toHaveAttribute('aria-pressed', 'true');
  await viewport(1440, 940, 'light', 'shelf');
  await button(page, '打开搭配珍珠通勤').click();
  await expect(board.locator('.piece')).toHaveCount(8);
  await button(page, '保存').click();
  for (const label of ['通勤', '夜跑', '朋友聚会']) {
    await expect(button(modal, label)).toHaveAttribute('aria-pressed', 'true');
    await button(modal, label).click();
  }
  await expect(rating).toHaveAttribute('aria-pressed', 'true');
  await rating.click();
  conflict = true;
  await modal.locator('[data-modal-confirm]').click();
  await expect(
    page.getByText('搭配已更新或不存在，请重新打开', { exact: true }).first(),
  ).toBeVisible();
  await expect(modal).toHaveCount(1);
  await expect(rating).toHaveAttribute('aria-pressed', 'false');
  conflict = false;
  failCollection = true;
  await modal.locator('[data-modal-confirm]').click();
  await expect(retry).toBeVisible();
  await expect(card).toHaveCount(0);
  await expect(button(scenes, '通勤')).toHaveAttribute('aria-pressed', 'true');
  failCollection = false;
  await retry.click();
  await expect(button(page, '打开搭配珍珠通勤')).toBeVisible();
  await expect(page.locator('.scenes')).toHaveCount(0);
  assert.deepEqual(writes.at(-1), { version: 1, scene: [], rating: 0 });
  await expect(card.getByRole('img', { name: /喜爱度/ })).toHaveCount(0);
  await button(page, '衣物').click();
  await button(page, '搭配：深蓝外套').click();
  await page.getByText('相关搭配', { exact: true }).click();
  await expect.poll(() => queries.at(-1).get('itemId')).toBe(rows[0].id);
  await button(page, '珍珠通勤更多操作').click();
  await page.getByText('复制为新搭配', { exact: true }).click();
  await expect(board.locator('.piece')).toHaveCount(8);
  await button(page, '保存').click();
  await modal.locator('[data-modal-confirm]').click();
  await expect(button(page, '打开搭配珍珠通勤 副本')).toBeVisible();
  await button(page, '珍珠通勤 副本更多操作').click();
  await page.getByRole('menuitem', { name: '删除', exact: true }).click();
  await page.locator('.ant-popconfirm:visible .ant-btn-primary').click();
  await expect(button(page, '打开搭配珍珠通勤 副本')).toHaveCount(0);
  assert.equal(looks.length, 1);
  await card.click();
  await expect(board.locator('.piece')).toHaveCount(8);
  await button(page, '保存').click();
  await modal.getByRole('textbox', { name: '名称', exact: true }).fill('');
  await modal.locator('[data-modal-confirm]').click();
  const unnamed = button(page, '打开搭配');
  await expect(unnamed).toBeVisible();
  await expect(unnamed.locator('strong')).toHaveCount(0);
  await expect(unnamed).toContainText('8 件');
  assert.deepEqual(writes.at(-1), { version: 2, name: null });
  await viewport(1440, 940, 'light', 'unnamed');
  await button(page, '搭配更多操作').click();
  await page.getByText('复制为新搭配', { exact: true }).click();
  await expect(board.locator('.piece')).toHaveCount(8);
  await expect(button(page, '修改搭配名称')).toHaveText('');
  await button(page, '保存').click();
  await expect(
    modal.getByRole('textbox', { name: '名称', exact: true }),
  ).toHaveValue('');
  await modal.locator('[data-modal-confirm]').click();
  await expect(unnamed).toHaveCount(2);
  assert.equal(writes.at(-1).name, null);

  const base = looks[0];
  looks = Array.from({ length: 42 }, (_, index) => ({
    ...base,
    id: String(9_007_199_254_740_993n + BigInt(index)),
    name: index === 1 ? null : `套装${index + 1}`,
    items: base.items.slice(0, 2),
    scene: ['通勤'],
  }));
  const start = queries.length;
  await button(page, '清除关联衣物').click();
  const cards = page.locator('.look .open');
  await expect(cards).toHaveCount(20);
  await button(page, '加载更多').click();
  await expect(cards).toHaveCount(40);
  const adjust = button(page, '调整搭配顺序');
  await adjust.click();
  const order = page.getByRole('dialog', { name: '调整搭配顺序' });
  const handles = order.locator('.order-handle');
  await expect(handles).toHaveCount(40);
  await expect(order.locator('[data-order-group="1"]')).toHaveCount(0);
  await expect(handles.nth(1)).toContainText(base.items[0].item.name);
  await expect(handles.nth(1).locator('.outfit-board .piece')).toHaveCount(2);
  await expect(handles.nth(1)).toBeEnabled();
  await handles
    .nth(1)
    .dragTo(handles.first(), { targetPosition: { x: 60, y: 5 } });
  await expect(handles.nth(1)).toContainText('套装1');
  await expect(order.getByRole('list')).toHaveAttribute('aria-busy', 'false');
  assert.deepEqual(moves, [
    { id: '9007199254740994', targetId: '9007199254740993', after: false },
  ]);
  await viewport(1440, 940, 'light', 'order');
  failMove = true;
  await button(order, '上移：套装1').click();
  await expect(page.getByText('调整搭配失败').first()).toBeVisible();
  await expect(handles.nth(1)).toContainText('套装1');
  failMove = false;
  failCollection = true;
  await order.getByText('加载下一页').click();
  await expect(order.getByText('重试下一页')).toBeVisible();
  failCollection = false;
  await order.getByText('重试下一页').click();
  await expect(handles).toHaveCount(42);
  await handles.nth(40).press('ArrowUp');
  await expect(handles.nth(39)).toContainText('套装41');
  await expect(order.getByRole('list')).toHaveAttribute('aria-busy', 'false');
  await order.getByRole('button', { name: /关\s*闭/ }).click();
  await expect(order).toHaveCount(0);
  await expect(cards.first()).toHaveAttribute('aria-label', '打开搭配');
  await expect(cards.nth(39)).toContainText('套装41');
  await button(page, '加载更多').click();
  await expect(cards.nth(40)).toContainText('套装40');
  assert.deepEqual(
    queries.slice(start).map((p) => p.get('page')),
    ['1', '2', '3', '3', '3'],
  );
  await page.locator('.shelf .sort').click();
  await page
    .locator('.ant-select-item-option')
    .getByText('喜爱度从高到低')
    .click();
  await expect.poll(() => queries.at(-1).get('sort')).toBe('RATING_DESC');
  await expect(adjust).toBeDisabled();
  await page.locator('.shelf .sort').hover();
  await page.locator('.shelf .ant-select-clear').click();
  await expect(adjust).toBeEnabled();
  await expect(page.getByText('读取场景失败').first()).toBeHidden();
  await expect(cards.first()).toHaveAttribute('aria-label', '打开搭配');
  await viewport(390, 844, 'dark', 'order-narrow');
  assert.deepEqual(errors, []);
  console.log(`PASS wardrobe outfits, writes=${writes.length}`);
} catch (error) {
  await page.screenshot({ path: `${output}/failure.png` });
  console.error(errors);
  throw error;
} finally {
  await browser.close();
}
