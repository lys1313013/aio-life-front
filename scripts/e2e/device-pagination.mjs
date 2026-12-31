import assert from 'node:assert/strict';

import { chromium, expect } from '@playwright/test';

const origin = process.env.DEVICE_WEB_ORIGIN || 'http://127.0.0.1:5666';
const preferencesModule = `/@fs${new URL('../../packages/@core/preferences/src/index.ts', import.meta.url).pathname}`;
const path = '/my-hub/device';
const fixtures = {
  '/auth/login': { accessToken: 'device-fixture' },
  '/user/info': {
    userId: '9007199254740993',
    id: '9007199254740993',
    username: 'fixture',
    realName: '测试用户',
    roles: ['user'],
    homePath: path,
  },
  '/menu/all': [
    {
      name: 'Fixture',
      path: '/fixture',
      component: 'BasicLayout',
      meta: { title: '生活' },
      children: [
        {
          name: 'Device',
          path,
          component: '/my-hub/device/index',
          meta: { title: '设备', menuId: 'device-menu', keepAlive: true },
        },
      ],
    },
  ],
  '/menu/visuals': { menus: [], cards: {} },
  '/message/unread-count': { count: 0 },
  '/menu/preferences': { menus: [], hiddenMenuIds: [] },
  '/auth/wechat/web/capabilities': { enabled: false },
  '/userDictType/getByDictType': {
    dictDetailList: [
      { id: '81', dictLabel: '电脑' },
      { id: '82', dictLabel: '手机' },
    ],
  },
  '/sysDictType/getByDictType': {
    dictDetailList: [{ value: '1', label: '使用中' }],
  },
};
const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    serviceWorkers: 'block',
  });
  page.setDefaultTimeout(90_000);
  const errors = [];
  page.on('pageerror', (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  let calls = [];
  let failImage = '';
  let failPage = false;
  let rows = [];
  let lastQuery;
  let lastStats;
  function matches(row, { keyword, startDate, endDate, minPrice, maxPrice }) {
    return (
      (!keyword ||
        [row.name, row.spec, row.remark].some((value) =>
          value?.includes(keyword),
        )) &&
      (!startDate || row.purchaseDate >= startDate) &&
      (!endDate || row.purchaseDate <= endDate) &&
      (!minPrice || row.purchasePrice >= Number(minPrice)) &&
      (!maxPrice || row.purchasePrice <= Number(maxPrice))
    );
  }
  let saved;
  const images = () => calls.filter((key) => key.startsWith('/file/preview/'));
  const count = (key) => calls.filter((path) => path === key).length;
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (!url.pathname.startsWith('/api/')) return route.continue();
    const key = url.pathname.slice(4);
    calls.push(key);
    if (key === failImage) {
      failImage = '';
      return route.fulfill({ status: 503, body: '' });
    }
    if (key.startsWith('/file/preview/'))
      return route.fulfill({
        contentType: 'image/svg+xml',
        body: '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><circle cx="32" cy="32" r="32" fill="teal"/></svg>',
      });
    let data = fixtures[key] ?? [];
    if (key === '/device' && route.request().method() === 'POST') {
      rows.unshift({
        ...route.request().postDataJSON(),
        id: '9100000000000000000',
      });
      data = true;
    }
    if (key.startsWith('/device/') && route.request().method() === 'DELETE') {
      rows = rows.filter((row) => key !== `/device/${row.id}`);
      data = true;
    }
    if (route.request().method() === 'PUT' && key.startsWith('/device/')) {
      saved = route.request().postDataJSON();
      Object.assign(
        rows.find((item) => key === `/device/${item.id}`),
        saved,
      );
      data = true;
    }
    if (key === '/device/query') {
      if (failPage) {
        failPage = false;
        return route.fulfill({ json: { code: 1, message: '模拟失败' } });
      }
      lastQuery = Object.fromEntries(url.searchParams);
      const { page, pageSize, type, sort, status } = lastQuery;
      const items = rows.filter(
        (row) =>
          (!type || row.type === type) &&
          (!status || row.status === status) &&
          matches(row, lastQuery),
      );
      if (sort) {
        const field = sort.startsWith('RATING') ? 'rating' : 'purchasePrice';
        items.sort(
          (a, b) => (a[field] - b[field]) * (sort.endsWith('ASC') ? 1 : -1),
        );
      }
      data = {
        items: items.slice((page - 1) * pageSize, page * pageSize),
        total: items.length,
      };
    }
    if (key === '/device/statistics') {
      lastStats = Object.fromEntries(url.searchParams);
      data = ['', ...new Set(rows.map((row) => row.type))].map((type) => {
        const selected = rows.filter(
          (row) => (!type || row.type === type) && matches(row, lastStats),
        );
        const count = selected.length;
        const amount = selected.reduce(
          (sum, row) => sum + (row.purchasePrice ?? 0),
          0,
        );
        return {
          type,
          count,
          usingCount: selected.filter((row) => row.status === '1').length,
          idleCount: selected.filter((row) => row.status === '4').length,
          damagedCount: 0,
          givenCount: 0,
          amount,
          dailyCost: amount / 2,
        };
      });
    }
    return route.fulfill({ json: { code: 0, data } });
  });
  await page.goto(`${origin}/auth/login`);
  await page.locator('input:not([type="password"])').first().fill('fixture');
  await page.locator('input[type="password"]').fill('fixture-password');
  await page
    .locator('button')
    .filter({ hasText: /^登录$/ })
    .click();
  const cards = page.locator('.electronics-card');
  for (const size of [0, 30, 201, 1000]) {
    rows = Array.from({ length: size }, (_, i) => ({
      id: String(9_223_372_036_854_775_807n - BigInt(i)),
      name: `设备${i}`,
      isPinned: i === 0 ? 1 : 0,
      rating: i === 0 ? 5 : 0,
      type: i === size - 1 ? '82' : '81',
      status: i === 999 ? '4' : '1',
      purchasePrice: 100,
      purchaseDate: '2026-10-01',
      endDate: '2026-10-03',
      fileId: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
    }));
    if (size > 0) {
      calls = [];
      await page.reload();
    }
    await expect(page.locator('.device-page'))
      .toBeVisible({ timeout: 30_000 })
      .catch(async (error) => {
        console.error(
          calls,
          page.url(),
          await page.locator('body').innerText(),
        );
        throw error;
      });
    await expect(
      page.locator('.electronics-grid[aria-busy="true"]'),
    ).toHaveCount(0, { timeout: 30_000 });
    await expect(cards).toHaveCount(Math.min(size, 30), { timeout: 30_000 });
    if (size === 30) {
      const card = cards.first();
      const pin = card.getByRole('img', { name: '已固定到首页' });
      await expect(pin).toBeVisible();
      await expect(cards.getByLabel('已固定到首页')).toHaveCount(1);
      // 页面入场会缩放卡片，在同一帧测量封面和固定图标的最终间距。
      await expect
        .poll(() =>
          card.evaluate((element) => {
            const cover = element
              .querySelector('.card-image')
              .getBoundingClientRect();
            const icon = element
              .querySelector('[aria-label="已固定到首页"]')
              .getBoundingClientRect();
            return Math.max(
              Math.abs(icon.top - cover.top - 12),
              Math.abs(cover.right - icon.right - 12),
            );
          }),
        )
        .toBeLessThan(0.5);
      await expect(
        card.locator('.price').getByRole('img', { name: '喜爱度 5 颗红心' }),
      ).toBeVisible();
    }
    await expect(page.locator('.stat-value').nth(1)).toHaveText(`${size} 个`);
    if (size > 0) {
      const visible = await page.locator('.card-image').evaluateAll(
        (elements) =>
          elements.filter((el) => {
            const rect = el.getBoundingClientRect();
            return rect.top < window.innerHeight && rect.bottom > 0;
          }).length,
      );
      assert.ok(visible > 0 && visible < 30);
      await expect(page.locator('.device-img')).toHaveCount(visible);
      assert.equal(images().length, visible);
    } else assert.equal(images().length, 0);
    assert.equal(count('/device/query'), 1);
    assert.equal(count('/device/statistics'), 1);
    console.log({
      size,
      pages: count('/device/query'),
      stats: count('/device/statistics'),
      images: images().length,
      cards: await cards.count(),
      dict: calls.filter((k) => k.includes('getByDictType')).length,
    });
  }
  const device = page.locator('.device-page');
  const tab = (name) => device.getByRole('tab', { name, exact: true });
  await tab('手机').click();
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toContainText('设备999');
  await expect(device.locator('.stat-value')).toHaveText([
    '¥ 100.00',
    '1 个',
    '¥ 50.00',
  ]);
  await device.getByRole('button', { name: '新增' }).click();
  const create = page.getByRole('dialog', { name: '新增设备' });
  await create.getByLabel('设备名称').fill('新增手机');
  await create.getByRole('button', { name: /保\s*存/ }).click();
  await expect(cards).toHaveCount(2);
  await expect(cards.first()).toContainText('新增手机');
  await expect(device.locator('.stat-value').nth(1)).toHaveText('2 个');
  await cards.first().locator('h3').click();
  await page
    .getByRole('dialog', { name: '编辑设备' })
    .getByRole('button', { name: /删\s*除/ })
    .click();
  await page
    .locator('.ant-popover')
    .getByRole('button', { name: /删\s*除/ })
    .click();
  await expect(cards).toHaveCount(1);
  await expect(device.locator('.stat-value').nth(1)).toHaveText('1 个');
  await tab('全部').click();
  await expect(cards).toHaveCount(30);
  await expect(device.locator('.stat-value')).toHaveText([
    '¥ 100000.00',
    '1000 个',
    '¥ 50000.00',
  ]);
  assert.equal(count('/device/statistics'), 3);
  assert.equal(count(`/file/preview/${rows[0].fileId}`), 1);
  failPage = true;
  await device.locator('.ant-pagination-item-2').click();
  const retry = device.getByRole('button', { name: '重试加载设备' });
  await expect(retry).toBeVisible();
  await expect(cards.first()).toContainText('设备0');
  rows[31].fileId = rows[30].fileId;
  failImage = `/file/preview/${rows[30].fileId}`;
  await retry.click();
  await expect(cards.first()).toContainText('设备30');
  const retryImage = device
    .getByRole('button', { name: '重试设备图片' })
    .first();
  await expect(cards.first()).toBeInViewport();
  await expect(retryImage).toBeVisible();
  await retryImage.click();
  await expect(retryImage).toHaveCount(0);
  await expect(cards.first().locator('img')).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  assert.equal(count(`/file/preview/${rows[30].fileId}`), 2);
  await cards.first().locator('h3').click();
  const editor = page.getByRole('dialog', { name: '编辑设备' });
  await editor.getByLabel('设备名称').fill('编辑后');
  await editor.getByRole('button', { name: /保\s*存/ }).click();
  await expect(editor).toBeHidden();
  await expect(cards.first()).toContainText('编辑后');
  assert.deepEqual(saved, { name: '编辑后' });
  assert.equal(count('/device/statistics'), 4);
  await expect(device.locator('.ant-pagination-item-active')).toHaveText('2');
  console.log('PASS 分类往返、新增与删除、明细及封面重试、编辑后保留页码');
  Object.assign(rows[2], { spec: '便携', rating: 5 });
  Object.assign(rows[3], { remark: '便携', rating: 2, purchasePrice: 0 });
  const search = device.getByPlaceholder('搜索名称、配置或备注');
  const filter = device.getByRole('button', { name: '筛选设备' });
  const dialog = page.getByRole('dialog', { name: '筛选设备' });
  const confirm = dialog.getByRole('button', { name: /确\s*定/ });
  await search.fill('  便携 ');
  await expect(cards).toHaveCount(2);
  await expect(device.locator('.stat-value')).toHaveText([
    '¥ 100.00',
    '2 个',
    '¥ 50.00',
  ]);
  assert.deepEqual(lastStats, { keyword: '便携' });
  assert.equal(lastQuery.page, '1');
  const statsCalls = count('/device/statistics');
  for (const [label, sort, first] of [
    ['价格从低到高', 'PRICE_ASC', '设备3'],
    ['价格从高到低', 'PRICE_DESC', '设备2'],
    ['喜爱度从低到高', 'RATING_ASC', '设备3'],
    ['喜爱度从高到低', 'RATING_DESC', '设备2'],
  ]) {
    await device.locator('.ant-select-selector').click();
    await page
      .locator('.ant-select-item-option-content')
      .filter({ hasText: label })
      .click();
    await expect(page.locator('.ant-select-dropdown:visible')).toHaveCount(0);
    await expect(cards.first().locator('h3')).toHaveText(first);
    assert.equal(lastQuery.sort, sort);
  }
  assert.equal(count('/device/statistics'), statsCalls);
  await filter.click();
  const min = dialog.getByLabel('最低价');
  const max = dialog.getByLabel('最高价');
  await min.fill('1.111');
  await expect(confirm).toBeDisabled();
  await min.fill('1');
  await max.fill('0');
  await expect(dialog.getByRole('alert')).toContainText('最低价不能高于最高价');
  await min.fill('0');
  const enterDate = async (placeholder, value) => {
    const field = dialog.getByPlaceholder(placeholder);
    await field.click();
    await field.fill(value);
    await field.press('Enter');
  };
  await enterDate('开始日期', '2026-10-01');
  await enterDate('结束日期', '2026-09-30');
  await expect(confirm).toBeDisabled();
  await enterDate('结束日期', '2026-10-01');
  await confirm.click();
  await expect(dialog).toBeHidden();
  await expect(cards).toHaveCount(1);
  await expect(device.locator('.stat-value')).toHaveText([
    '¥ 0.00',
    '1 个',
    '¥ 0.00',
  ]);
  assert.deepEqual(lastStats, {
    keyword: '便携',
    minPrice: '0',
    maxPrice: '0',
    startDate: '2026-10-01',
    endDate: '2026-10-01',
  });
  assert.deepEqual(lastQuery, {
    ...lastStats,
    sort: 'RATING_DESC',
    page: '1',
    pageSize: '30',
  });
  await filter.click();
  await max.fill('100');
  await dialog.getByRole('button', { name: /取\s*消/ }).click();
  await expect(dialog).toBeHidden();
  await tab('手机').click();
  await expect(device.getByText('没有符合条件的设备')).toBeVisible();
  await expect(device.locator('.stat-value').nth(1)).toHaveText('0 个');
  assert.equal(lastQuery.maxPrice, '0');
  assert.equal(lastQuery.type, '82');
  await device.getByRole('button', { name: '清空设备筛选和临时排序' }).click();
  await expect(cards).toHaveCount(1);
  await expect(device.locator('.stat-value').nth(1)).toHaveText('1 个');
  assert.deepEqual(lastQuery, { type: '82', page: '1', pageSize: '30' });
  assert.deepEqual(lastStats, {});
  await tab('全部').click();
  await expect(cards).toHaveCount(30);
  console.log('PASS 搜索、排序、日期及零元价格、取消、空分类、重置与统计联动');
  const statuses = device.getByRole('group', { name: '设备状态筛选' });
  const idle = statuses.getByRole('button', { name: '吃灰中 1' });
  const beforeStatus = count('/device/statistics');
  await idle.click();
  await expect(idle).toHaveAttribute('aria-pressed', 'true');
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toContainText('设备999');
  assert.equal(lastQuery.status, '4');
  await statuses.screenshot({ path: 'node_modules/.cache/device-status.png' });
  await tab('电脑').click();
  await expect(device.getByText('没有符合条件的设备')).toBeVisible();
  assert.equal(lastQuery.type, '81');
  const using = statuses.getByRole('button', { name: '使用中 999' });
  await using.click();
  await expect(cards.first()).toContainText('设备0');
  await device.locator('.ant-pagination-item-2').click();
  await expect(cards.first()).toContainText(rows[30].name);
  assert.equal(lastQuery.status, '1');
  await using.press('Enter');
  await expect(cards.first()).toContainText('设备0');
  assert.equal(lastQuery.status, undefined);
  assert.equal(lastQuery.page, '1');
  await statuses.getByRole('button', { name: '已损坏 0' }).click();
  await expect(device.getByText('没有符合条件的设备')).toBeVisible();
  await device.getByRole('button', { name: '清空设备筛选和临时排序' }).click();
  await expect(cards.first()).toContainText('设备0');
  await expect(statuses.getByRole('button', { pressed: true })).toHaveCount(0);
  assert.equal(count('/device/statistics'), beforeStatus);
  console.log('PASS 设备状态跨页筛选、分类空态、键盘取消与清空');
  rows.at(-1).name = '长设备名称与配置'.repeat(16);
  for (const width of [390, 820, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const dark of [false, true]) {
      await page.evaluate(
        async ({ dark, module }) => {
          const { updatePreferences } = await import(module);
          updatePreferences({ theme: { mode: dark ? 'dark' : 'light' } });
        },
        { dark, module: preferencesModule },
      );
      await tab('手机').click();
      await expect(cards).toHaveCount(1);
      await expect(cards.first().locator('img')).toBeVisible();
      await tab('全部').click();
      await expect(cards).toHaveCount(30);
      await expect(cards.first().locator('img')).toBeVisible();
      assert.ok(
        await device.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
      );
      await filter.click();
      await expect(dialog.getByPlaceholder('开始日期')).toBeVisible();
      await expect(dialog.getByLabel('最高价')).toBeVisible();
      assert.ok(
        await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
      );
      await dialog.getByRole('button', { name: /取\s*消/ }).click();
      await expect(dialog).toBeHidden();
      console.log('PASS', width, dark ? 'dark' : 'light');
    }
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
