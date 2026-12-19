import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';

import { chromium, expect } from '@playwright/test';

const origin = process.env.BILL_WEB_ORIGIN || 'http://127.0.0.1:5666';
const output = 'node_modules/.cache/wechat-bill-rules';
const preferences = `/@fs${new URL('../../packages/@core/preferences/src/index.ts', import.meta.url).pathname}`;
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  channel: process.env.CI ? undefined : 'chrome',
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const path = '/system/wechat-bill-rules';
const typeId = '900719925474099399';
const id = '900719925474099401';
const types = [
  { id: '81', dictLabel: '餐饮美食' },
  { id: typeId, dictLabel: '交通出行' },
];
const rows = [
  '滴滴出行',
  '模拟城市轨道交通乘车服务有限公司',
  '模拟咖啡',
  '公交车',
  '早餐铺',
  '便利店',
].map((keyword, i) => ({
  keyword,
  goodsKeyword: i === 0 ? '打车' : '',
  transactionTypeKeyword: i === 0 ? '商户消费' : '',
  expenseTypeId: i % 2 ? '81' : typeId,
  id: String(i + 1),
}));
const menu = {
  name: 'WechatBillRules',
  path,
  component: '/system/wechat-bill-rules/index',
  meta: { title: '微信账单分类', authority: ['admin'] },
};
const fixtures = {
  '/auth/login': { accessToken: 'bill-fixture' },
  '/user/info': {
    id: '1',
    userId: '1',
    username: 'fixture',
    realName: '测试用户',
    roles: ['admin'],
    homePath: '/finance/import',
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
          name: 'BillImport',
          path: '/finance/import',
          component: '/my-hub/expense/import',
          meta: { title: '账单导入' },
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
  [`${path}/expense-types`]: types,
  '/bill-import/wechat-rules': rows,
};
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
const writes = [];
let release;
const wait = new Promise((resolve) => {
  release = resolve;
});
let fail = true;
await page.route(`${origin}/api/**`, async (route) => {
  const req = route.request();
  const key = new URL(req.url()).pathname.slice(4);
  const ok = (data) =>
    route.fulfill({ json: { code: 0, message: null, data } });
  if (key === '/userDictType/getByDictType')
    return ok({
      dictDetailList:
        new URL(req.url()).searchParams.get('dictType') === 'exp_type'
          ? types
          : [{ id: '98', dictLabel: '微信', dictValue: '2' }],
    });
  if (Object.hasOwn(fixtures, key)) return ok(fixtures[key]);
  if (key === path && req.method() === 'GET') {
    await wait;
    if (fail)
      return route.fulfill({
        json: { code: 1, message: '加载失败', data: null },
      });
    return ok(rows);
  }
  if (key === '/expense/saveBatch' || key === path || key === `${path}/${id}`) {
    if (req.method() === 'DELETE') {
      writes.push('delete');
      return ok(null);
    }
    const body = req.postDataJSON();
    writes.push(body);
    return ok(key === '/expense/saveBatch' ? true : { ...body, id });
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
try {
  await page.goto(`${origin}/auth/login`);
  await page.locator('input:not([type="password"])').first().fill('fixture');
  await page.locator('input[type="password"]').fill('fixture-password');
  await page
    .locator('button')
    .filter({ hasText: /^登录$/ })
    .click();
  await page.waitForURL('**/finance/import', { timeout: 60_000 });
  await page
    .getByText('登录成功', { exact: true })
    .waitFor({ state: 'hidden' });
  const XLSX = await import('xlsx');
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(
    book,
    XLSX.utils.aoa_to_sheet([
      [
        '交易时间',
        '交易类型',
        '交易对方',
        '商品',
        '收/支',
        '金额',
        '支付方式',
        '当前状态',
        '交易单号',
      ],
      [
        '2026-10-01 01:02:03',
        '商户消费',
        '滴滴出行科技',
        '打车',
        '支出',
        '23.80',
        '零钱',
        '支付成功',
        'fixture-1',
      ],
    ]),
    '账单',
  );
  await page.locator('input[type=file]').setInputFiles({
    name: '微信支付账单.xlsx',
    mimeType:
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    buffer: XLSX.write(book, { type: 'buffer', bookType: 'xlsx' }),
  });
  const preview = page
    .locator('.vxe-body--row')
    .filter({ hasText: '滴滴出行科技' })
    .first();
  await expect(preview).toContainText('商户消费');
  await expect(preview).toContainText('交通出行');
  await preview.scrollIntoViewIfNeeded();
  await page
    .getByRole('button', { name: /提\s*交/ })
    .first()
    .click();
  await expect.poll(() => writes.length).toBe(1);
  assert.equal(writes[0][0].expenseTypeId, typeId);
  await page.screenshot({ path: `${output}/preview.png` });
  const entry = page.getByText('微信账单分类', { exact: true }).first();
  if (!(await entry.isVisible()))
    await page.getByText('系统管理', { exact: true }).first().click();
  await entry.click();
  await page.getByRole('status', { name: '加载中' }).waitFor();
  release();
  await button('重试').waitFor();
  fail = false;
  await button('重试').click();
  await button(
    '编辑滴滴出行 · 商品说明「打车」 · 交易类型「商户消费」',
  ).waitFor();
  await page.locator('.ant-message-notice').last().waitFor({ state: 'hidden' });
  await page.getByLabel('搜索规则').fill('滴滴');
  await expect(page.getByRole('button', { name: /^编辑/ })).toHaveCount(1);
  await page.getByLabel('搜索规则').clear();
  for (const width of [390, 820, 1440])
    for (const mode of ['light', 'dark']) {
      const shot = await setupViewport(width, mode);
      await shot('list');
      await button(
        '编辑滴滴出行 · 商品说明「打车」 · 交易类型「商户消费」',
      ).click();
      await expect(modal.locator('input').first()).toHaveValue('滴滴出行');
      await expect(modal).toHaveCSS('opacity', '1');
      await expect(page.locator('.ant-modal-mask:visible')).toHaveCSS(
        'opacity',
        '1',
      );
      await shot('edit');
      await modal.getByRole('button', { name: /取\s*消/ }).click();
      await modal.waitFor({ state: 'hidden' });
    }
  await button('新增规则').click();
  await modal.locator('[data-modal-confirm]').click();
  await expect(modal).toContainText('请至少填写一个匹配条件');
  await modal.locator('input').first().fill('模拟出租车');
  await modal.getByPlaceholder('例如单车').fill(' 快车 ');
  await modal.getByPlaceholder('例如商户消费').fill('消费');
  await modal.locator('.ant-select').click();
  await page
    .locator('.ant-select-dropdown:visible')
    .getByText('交通出行')
    .click();
  await modal.locator('[data-modal-confirm]').click();
  await button('编辑模拟出租车 · 商品说明「快车」 · 交易类型「消费」').click();
  await modal.getByPlaceholder('例如单车').clear();
  await modal.getByPlaceholder('例如商户消费').clear();
  await modal.locator('input').first().fill('模拟出租');
  await modal.locator('[data-modal-confirm]').click();
  await button('删除模拟出租').click();
  await expect(page.locator('.ant-popconfirm:visible')).toHaveCSS(
    'opacity',
    '1',
  );
  await page.screenshot({ path: `${output}/confirm.png` });
  await page.locator('.ant-popconfirm:visible .ant-btn-primary').click();
  await expect(button('编辑模拟出租')).toHaveCount(0);
  assert.deepEqual(writes.slice(1), [
    {
      keyword: '模拟出租车',
      goodsKeyword: '快车',
      transactionTypeKeyword: '消费',
      expenseTypeId: typeId,
    },
    {
      keyword: '模拟出租',
      goodsKeyword: '',
      transactionTypeKeyword: '',
      expenseTypeId: typeId,
    },
    'delete',
  ]);
  assert.deepEqual(errors, []);
  console.log('微信规则与导入通过');
} catch (error) {
  console.error(
    errors,
    await page
      .locator('body')
      .innerText()
      .then((text) => text.slice(-600)),
  );
  await page.screenshot({ path: `${output}/failed.png` });
  throw error;
} finally {
  await browser.close();
}
