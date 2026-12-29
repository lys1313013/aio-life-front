// 在独立的 Web 开发实例运行，所有账单及接口均为合成数据。
import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { createRequire } from 'node:module';

import { chromium, expect } from '@playwright/test';
import { utils as codepage } from 'xlsx/dist/cpexcel.full.mjs';

const JSZip = createRequire(
  new URL('../../apps/web-antd/package.json', import.meta.url),
)('jszip');
const origin = process.env.BILL_WEB_ORIGIN || 'http://127.0.0.1:5666';
const browser = await chromium.launch({
  channel: process.env.CI ? undefined : 'chrome',
});
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
const writes = [];
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
const path = '/finance/import';
const typeId = '900719925474099399';
const fixtures = {
  '/auth/login': { accessToken: 'bill-fixture' },
  '/user/info': {
    id: '1',
    userId: '1',
    username: 'fixture',
    realName: '测试用户',
    roles: ['admin'],
    homePath: path,
  },
  '/auth/codes': ['admin'],
  '/menu/all': [
    {
      name: 'Finance',
      path: '/finance',
      component: 'BasicLayout',
      meta: { title: '财务管理' },
      children: [
        {
          name: 'BillImport',
          path,
          component: '/my-hub/expense/import',
          meta: { title: '账单导入' },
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
};
let releaseTypes;
let holdTypes = false;
let parserUnavailable = false;
const pendingTypes = new Promise((resolve) => {
  releaseTypes = resolve;
});
let release;
const hold = new Promise((resolve) => {
  release = resolve;
});
await page.route('**/*', async (route) => {
  const url = new URL(route.request().url());
  if (url.origin !== origin) return route.abort();
  if (parserUnavailable && url.pathname.includes('/importWorker')) {
    return route.abort();
  }
  if (!url.pathname.startsWith('/api/')) return route.continue();
  const key = url.pathname.slice(4);
  const ok = (data) =>
    route.fulfill({ json: { code: 0, message: null, data } });
  if (key === '/userDictType/getByDictType') {
    if (holdTypes) await pendingTypes;
    return ok({
      dictDetailList:
        url.searchParams.get('dictType') === 'exp_type'
          ? [
              { id: '1', dictLabel: '其他' },
              { id: typeId, dictLabel: '购物' },
            ]
          : [{ id: '98', dictLabel: '支付宝', dictValue: '1' }],
    });
  }
  if (Object.hasOwn(fixtures, key)) return ok(fixtures[key]);
  if (key === '/expense/saveBatch') {
    writes.push(route.request().postDataJSON());
    if (writes.length === 1) {
      return route.fulfill({
        json: { code: 1, message: '模拟写入失败', data: null },
      });
    }
    await hold;
    return ok(true);
  }
  errors.push(key);
  return route.fulfill({
    status: 400,
    json: { code: 1, message: '未声明的模拟接口' },
  });
});
const header =
  '交易号,商户订单号,交易创建时间,付款时间,最近修改时间,交易来源地,交易类型,交易对方,商品名称,金额（元）,收/支,交易状态,服务费（元）,成功退款（元）,备注,资金状态';
const row = (id, name, amount = '￥12.30', refund = '0') =>
  `${id},M1,,2026-01-02 09:31:00,,PC,购物,模拟商店,"${name}",${amount},支出,交易成功,0,${refund},,已支付`;
const csv = (...rows) => [header, ...rows].join('\r\n');
function upload(buffer, name = '支付宝交易明细.CSV') {
  return page.locator('input[type=file]').setInputFiles({
    name,
    mimeType: 'application/octet-stream',
    buffer: Buffer.from(buffer),
  });
}
const submit = page.getByRole('button', { name: /提\s*交$/ }).first();
const total = page.locator('.stats .expense').last();
const records = page.locator('.vxe-table--main-wrapper .vxe-body--row');
const preview = (name) => records.filter({ hasText: name }).first();
async function confirm(title) {
  const dialog = page.locator('.ant-popconfirm').filter({ hasText: title });
  await dialog.locator('.ant-btn-primary').click();
  await expect(dialog).toBeHidden();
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
  await expect(submit).toBeDisabled();
  parserUnavailable = true;
  await upload(csv(row('1', '模拟解析器不可用')));
  await expect(
    page.getByText('账单解析器加载失败，请重新选择文件'),
  ).toBeVisible();
  await expect(submit).toBeDisabled();
  await expect(records).toHaveCount(0);
  parserUnavailable = false;
  for (const [bom, amount, expected] of [
    ['', '"1,234.56"', '1234.56'],
    ['\uFEFF', '￥12.30', '12.30'],
  ]) {
    await upload(bom + csv(row('1', '水杯,蓝', amount)));
    await expect(total).toHaveText(expected);
    await expect(records).toHaveCount(1);
    await expect(preview('水杯,蓝')).toContainText(expected);
  }
  await upload(
    csv(
      ...Array.from({ length: 300 }, (_, i) =>
        row(String(i + 1), `账单样本${i + 1}`, '1.00'),
      ),
    ),
  );
  await expect(total).toHaveText('300.00');
  await expect(preview('账单样本1')).toBeVisible();
  assert.ok((await records.count()) < 100, '预览只挂载可见行和滚动缓冲行');
  await preview('账单样本1').locator('.vxe-cell--checkbox').first().click();
  const scroll = page.locator('.vxe-table--scroll-y-handle');
  await scroll.evaluate((el) => {
    el.scrollTop = el.scrollHeight - el.clientHeight - 320;
  });
  await expect(records.first()).not.toContainText('账单样本1');
  await preview('账单样本286').locator('.vxe-cell--checkbox').first().hover();
  await page.mouse.wheel(0, 420);
  await expect(preview('账单样本300')).toBeVisible();
  await preview('账单样本300').locator('.vxe-cell--checkbox').first().click();
  await page
    .getByRole('button', { name: /^删\s*除$/ })
    .first()
    .click();
  await confirm('确定要删除选中的记录吗');
  await expect(total).toHaveText('298.00');
  holdTypes = true;
  await upload(csv(row('2', '等待字典')));
  await expect(page.getByText(/正在处理文件/)).toBeVisible();
  await expect(submit).toBeDisabled();
  await expect(records).toHaveCount(0);
  await upload(csv(row('3', '并发文件')));
  releaseTypes();
  holdTypes = false;
  await expect(preview('等待字典')).toBeVisible();
  const mobile = [
    '交易时间,交易分类,交易对方,对方账号,商品说明,收/支,金额,收/付款方式,交易状态,交易订单号,商家订单号,备注,',
    '2026-01-02 09:31:00,购物,商户,/,手机商品,支出,10,余额,交易成功,123,m1,,',
    '2026-01-02 09:32:00,退款,商户,/,退款,收入,2,余额,退款成功,123_1,m1,,',
  ].join('\n');
  for (const [text, error] of [
    [csv(row('1', '模拟商品', 'oops')), '第 2 行交易金额'],
    [csv(row('1', '模拟商品', '12.30', '2w')), '第 2 行退款金额'],
    [header, '没有可导入的支出记录'],
    [mobile.replace('10,余额', '1,234.56,余额'), '第 2 行 CSV 列数有误'],
    [mobile.replace('收入,2,', '收入,1,234.56,'), '第 3 行 CSV 列数有误'],
    [`${mobile}\n${mobile.split('\n').at(-1)}`, '第 4 行退款单号重复'],
  ]) {
    await upload(text);
    await expect(
      page.locator('.ant-message-error').filter({ hasText: error }),
    ).toBeVisible();
    await expect(submit).toBeDisabled();
    await expect(records).toHaveCount(0);
  }
  await upload(codepage.encode(936, mobile), 'renamed.csv');
  await expect(total).toHaveText('8.00');
  await expect(preview('手机商品')).toContainText('退款￥2.00');
  const zip = new JSZip();
  zip.file(
    '账单/明细.CSV',
    codepage.encode(
      936,
      csv(
        row('重复', '第一笔'),
        row('重复', '水杯,蓝', '"1,234.56"', '￥1.23'),
        row('', '第三笔'),
        row('', '第四笔'),
      ),
    ),
  );
  await upload(await zip.generateAsync({ type: 'nodebuffer' }), '账单.ZIP');
  await expect(total).toHaveText('1270.23');
  await expect(records).toHaveCount(4);
  await submit.click();
  await expect(page.getByText(/第 2、3 行交易号重复/)).toBeVisible();
  const edit = async (name, value, amount) => {
    await preview(name).getByText(value, { exact: true }).first().click();
    await preview(name).getByPlaceholder('请输入金额').fill(amount);
  };
  await edit('水杯,蓝', '1233.33', '19.99');
  await total.click();
  await expect(total).toHaveText('56.89');
  await page.getByRole('button', { name: '删除第 2 行' }).last().click();
  await confirm('是否确认删除');
  await expect(records).toHaveCount(3);
  await expect(preview('水杯,蓝')).toContainText('19.99');
  await preview('第三笔').locator('.vxe-cell--checkbox').first().click();
  await page
    .getByRole('button', { name: /^删\s*除$/ })
    .first()
    .click();
  await confirm('确定要删除选中的记录吗');
  await expect(records).toHaveCount(2);
  await expect(preview('第四笔')).toBeVisible();
  await expect(total).toHaveText('32.29');
  await edit('水杯,蓝', '19.99', '1.234');
  await submit.click();
  await expect(total).toHaveText('金额有误');
  await expect(page.getByText(/第 3 行记账金额有误/)).toBeVisible();
  assert.equal(writes.length, 0);
  await edit('水杯,蓝', '金额有误', '0');
  await submit.click();
  await expect(page.getByText('模拟写入失败')).toBeVisible();
  await expect(records).toHaveCount(2);
  await expect(submit).toBeEnabled();
  await submit.click();
  await expect.poll(() => writes.length).toBe(2);
  assert.deepEqual(writes[0], writes[1]);
  assert.ok(writes[0].every((r) => r.expenseDate === '2026-01-02' && r.expenseTime === '09:31:00'));
  await expect(submit).toBeDisabled();
  await expect(
    page.getByRole('button', { name: '删除第 3 行' }).last(),
  ).toBeDisabled();
  await upload(csv(row('2', '并发文件')));
  await expect(total).toHaveText('12.30');
  await expect(records).toHaveCount(2);
  assert.deepEqual(
    writes[0].map((r) => [
      r.transactionId,
      r.expenseDesc,
      r.transactionAmount,
      r.bookkeepingAmount,
      r.refundAmount,
      r.expenseTypeId,
      r.payTypeId,
    ]),
    [
      ['重复', '水杯,蓝', 1234.56, 0, 1.23, typeId, '98'],
      ['', '第四笔', 12.3, 12.3, 0, typeId, '98'],
    ],
  );
  assert.ok(
    writes[0].every(
      (r) => !('previewKey' in r || 'sourceLine' in r || 'amountInput' in r),
    ),
  );
  release();
  await expect(records).toHaveCount(0);
  await expect(submit).toBeDisabled();
  assert.deepEqual(errors, []);
  console.log('账单解析、预览、编辑、删除及提交通过');
} catch (error) {
  console.error(errors);
  throw error;
} finally {
  releaseTypes();
  release();
  await browser.close();
}
