import assert from 'node:assert/strict';

import { chromium, expect } from '@playwright/test';

const origin = process.env.EXPENSE_WEB_ORIGIN || 'http://127.0.0.1:5666';
const year = new Date().getFullYear();
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
const reads = { month: 0, year: 0 };
const privateRemark = 'fixture-expense-private-remark';
let rows = [];
const sum = () => rows.reduce((value, row) => value + row.bookkeepingAmount, 0);
let nextId = 9007199254741000n;

await page.route(
  (url) => url.pathname.startsWith('/api/'),
  async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.slice(4);
    const ok = (data) =>
      route.fulfill({ json: { code: 0, message: null, data } });
    const fixtures = {
      '/auth/login': { accessToken: 'synthetic-device-token' },
      '/user/info': {
        userId: '7',
        id: '7',
        username: 'fixture',
        realName: '模拟用户',
        roles: ['admin'],
        homePath: '/finance/expense',
      },
      '/auth/codes': ['admin'],
      '/auth/secondary-lock/menus': [],
      '/menu/all': [
        {
          name: 'Finance',
          path: '/finance',
          component: 'BasicLayout',
          meta: { title: '财务', icon: 'mdi:wallet' },
          children: [
            {
              name: 'Expense',
              path: '/finance/expense',
              component: 'my-hub/expense/index',
              meta: { title: '支出', menuId: '1', icon: 'mdi:cash-minus' },
            },
          ],
        },
      ],
      '/message/unread-count': { count: 0 },
      '/message/page': { items: [], total: 0 },
      '/menu/visuals': { menus: [], cards: {} },
      '/menu/preferences': { menus: [], hiddenMenuIds: [] },
      '/auth/wechat/web/capabilities': { enabled: false },
    };

    if (Object.hasOwn(fixtures, path)) return ok(fixtures[path]);
    if (path === '/expense/tags') return ok([]);
    if (path === '/userDictType/getByDictType')
      return ok({
        dictDetailList: [
          {
            id: '81',
            dictLabel:
              new URL(request.url()).searchParams.get('dictType') === 'exp_type'
                ? '模拟分类'
                : '模拟支付',
          },
        ],
      });
    if (path === '/expense/query')
      return ok({
        items: rows,
        total: rows.length,
        totalAmount: String(sum()),
      });
    if (
      path === '/expense/statisticsByYear' ||
      path === '/expense/statisticsByMonth'
    ) {
      const monthly = path.endsWith('Month');
      reads[monthly ? 'month' : 'year']++;
      return ok(
        rows.length
          ? [
              {
                year,
                month: monthly ? 1 : null,
                detail: [
                  {
                    typeId: '81',
                    typeName: '模拟选项',
                    bookkeepingAmount: sum(),
                  },
                ],
              },
            ]
          : [],
      );
    }
    if (path === '/expense' && request.method() === 'POST') {
      const data = request.postDataJSON();
      rows.push({
        ...data,
        id: String(nextId++),
        remark: privateRemark,
        bookkeepingAmount: Number(data.bookkeepingAmount),
      });
      return ok(true);
    }
    if (path === '/expense/deleteBatch') {
      const { idList } = request.postDataJSON();
      rows = rows.filter((row) => !idList.includes(row.id));
      return ok(true);
    }
    if (path.startsWith('/expense/') && request.method() === 'DELETE') {
      rows = rows.filter((row) => path !== `/expense/${row.id}`);
      return ok(true);
    }
    errors.push(path);
    return route.fulfill({ status: 400 });
  },
);

async function check(amount, calls) {
  await expect(
    page.locator('.transaction-dashboard .stat-value').first(),
  ).toHaveText(amount);
  assert.deepEqual(reads, { month: calls, year: calls });
}

try {
  await page.goto(`${origin}/auth/login`);
  await page.locator('input:not([type="password"])').first().fill('fixture');
  await page.locator('input[type=password]').fill('fixture-password');
  await page
    .locator('button')
    .filter({ hasText: /^登录$/ })
    .click();
  await page.waitForURL('**/finance/expense');
  const editor = page
    .getByRole('dialog')
    .filter({
      has: page.getByRole('button', { name: '关联设备', exact: true }),
    });
  const save = editor.getByRole('button', { name: /^确\s*定$|^保\s*存$/ });
  const booked = editor.getByPlaceholder('实际记账的钱');
  const add = async (value) => {
    await page
      .getByRole('button', { name: /^新\s*增$/ })
      .first()
      .click();
    await booked.fill(value);
    for (const index of [0, 1]) {
      await editor.locator('.ant-select-selector').nth(index).click();
      const options = page
        .locator('.ant-select-item-option:visible')
        .filter({ hasText: index === 0 ? '模拟分类' : '模拟支付' });
      await options.first().click();
      await expect(options).toHaveCount(0);
    }
  };
  await add('1.005');
  await save.click();
  await expect(page.getByText(/记账金额.*两位小数/)).toBeVisible();
  await expect(booked).toHaveValue('1.005');
  assert.equal(rows.length, 0);
  await booked.fill('12');
  await save.click();
  await check('12.00', 2);
  await add('5');
  await editor
    .getByText('连续录入:')
    .locator('..')
    .locator('.cursor-pointer')
    .click();
  await save.click();
  await check('17.00', 3);
  await expect(booked).toHaveValue('');
  await booked.fill('8');
  await save.click();
  await check('25.00', 4);
  await editor.getByRole('button', { name: /^取\s*消$/ }).click();
  await page.locator('.vxe-body--row .anticon-delete:visible').first().click();
  await page
    .locator('.ant-popconfirm')
    .getByRole('button', { name: '是' })
    .click();
  await check('13.00', 5);
  // 控制台的对象参数可能只显示为 Array，需检查传给 console 的实际内容。
  const logged = [];
  page.on('console', (message) => logged.push(...message.args()));
  await page
    .locator('.vxe-header--column .vxe-cell--checkbox:visible')
    .first()
    .click();
  await page
    .getByRole('button', { name: /^删\s*除$/ })
    .first()
    .click();
  const confirm = page.locator('.ant-popconfirm:visible').filter({ hasText: '确认删除选中的' });
  await expect(confirm).toContainText('确认删除选中的 2 笔支出');
  await confirm.getByRole('button', { name: /^取\s*消$/ }).click();
  await expect(confirm).toHaveCount(0);
  assert.equal(rows.length, 2);
  await check('13.00', 5);
  await page.getByRole('button', { name: /^删\s*除$/ }).first().click();
  await confirm.getByRole('button', { name: /^删\s*除$/ }).click();
  await check('0.00', 6);
  for (const arg of logged) {
    const leaked = await arg.evaluate((value, marker) => {
      return [value].flat().some((item) =>
        typeof item === 'string'
          ? item.includes(marker)
          : item?.remark === marker,
      );
    }, privateRemark);
    assert.equal(leaked, false, '批量删除不得输出交易明细');
  }
  assert.deepEqual(errors, []);
  console.log('支出新增、连续录入、单删、批删均只刷新一次年/月统计。');
} catch (error) {
  console.error(errors, reads, await page.locator('body').innerText());
  throw error;
} finally {
  await browser.close();
}
