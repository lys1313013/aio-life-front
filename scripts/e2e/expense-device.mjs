import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium, expect } from '@playwright/test';
const origin = process.env.EXPENSE_DEVICE_WEB_ORIGIN || 'http://127.0.0.1:5666';
const output = 'node_modules/.cache/expense-device';
await mkdir(output, { recursive: true });
const expenseId = '9223372036854775806', deviceId = '9223372036854775805';
const defaults = { name: '模拟耳机', purchasePrice: 42.5, purchaseDate: '2026-10-22', purchasePlace: '模拟商家', remark: '模拟备注', status: '1' };
const devices = Array.from({ length: 35 }, (_, i) => ({ id: i === 0 ? deviceId : String(100 + i), name: `模拟设备${i + 1}`, spec: '256GB · 深空灰', purchaseDate: '2026-10-01' }));
let linked = null, fail = false;
let expenseTime = '23:30:17';
const writes = [], pages = [], errors = [];
const browser = await chromium.launch({ channel: process.env.CI ? undefined : 'chrome' });
try {
 const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
 page.on('pageerror', e => errors.push(e.message));
 await page.route('**/api/**', async route => {
  const url = new URL(route.request().url()), path = url.pathname.replace(/^\/api/, ''), method = route.request().method();
  if (!url.pathname.startsWith('/api/')) return route.fallback();
  let data = [];
  const fixtures = {
   '/auth/login': { accessToken: 'synthetic-device-token' },
   '/user/info': { userId: '7', id: '7', username: 'fixture', realName: '模拟用户', roles: ['admin'], homePath: '/finance/expense' },
   '/auth/codes': ['admin'], '/auth/secondary-lock/menus': [],
   '/menu/all': [{ name: 'Finance', path: '/finance', component: 'BasicLayout', meta: { title: '财务', icon: 'mdi:wallet' }, children: [{ name: 'Expense', path: '/finance/expense', component: 'my-hub/expense/index', meta: { title: '支出', menuId: '1', icon: 'mdi:cash-minus' } }] }],
   '/message/unread-count': { count: 0 }, '/message/page': { items: [], total: 0 },
   '/menu/visuals': { menus: [], cards: {} }, '/menu/preferences': { menus: [], hiddenMenuIds: [] },
   '/auth/wechat/web/capabilities': { enabled: false },
  };
  if (Object.hasOwn(fixtures, path)) data = fixtures[path];
  if (path === '/userDictType/getByDictType') data = { dictDetailList: [
   { id: '81', dictLabel: url.searchParams.get('dictType') === 'pay_type' ? '现金' : '电子设备', dictValue: '1' },
  ] };
  if (path === '/expense/query') data = { items: [{ id: expenseId, bookkeepingAmount: 42.5, transactionAmount: 60, refundAmount: 17.5, expenseDate: '2026-10-22', expenseTime, remark: '模拟账单', expenseTypeId: '81', payTypeId: '81', deviceId: linked?.id, deviceName: linked?.name }], total: 1, totalAmount: '42.50' };
  if (path === '/expense') {
   const body = route.request().postDataJSON();
   if (method === 'PUT' && Object.hasOwn(body, 'expenseTime')) expenseTime = body.expenseTime ?? undefined;
   data = true;
  }
  if (path === '/device/query') {
   const current = Number(url.searchParams.get('page') || 1), name = url.searchParams.get('name') || '';
   pages.push(current); const matches = devices.filter(row => row.name.includes(name));
   data = { items: matches.slice((current - 1) * 30, current * 30), total: matches.length };
  }
  if (path === `/expense/${expenseId}/device`) {
   if (method === 'GET') data = { device: linked, defaults };
   else {
    const body = route.request().postDataJSON(); writes.push({ method, body });
    if (fail) return route.fulfill({ json: { code: 1, message: '模拟保存失败' } });
    if (method === 'POST') linked = { ...body, id: deviceId };
    if (method === 'PUT') linked = devices.find(row => row.id === body.deviceId);
    if (method === 'DELETE') linked = null;
    data = method === 'DELETE' ? true : linked;
   }
  }
  return route.fulfill({ json: { code: 0, data } });
 });
 await page.goto(origin + '/auth/login');
 await page.locator('input:not([type="password"])').first().fill('fixture');
 await page.locator('input[type="password"]').fill('fixture-password');
 await page.locator('button').filter({ hasText: /^登录$/ }).click();
 await page.waitForURL('**/finance/expense');
 await expect(page.getByRole('button', { name: '关联设备', exact: true })).toHaveCount(0);
 const amountHeader = page.locator('th.vxe-header--column:visible').filter({ hasText: '记账金额' }).first();
 const [sortedRequest] = await Promise.all([
  page.waitForRequest(req => {
   const url = new URL(req.url());
   return url.pathname === '/api/expense/query' && url.searchParams.get('sort') === 'AMOUNT_DESC';
  }),
  amountHeader.locator('.vxe-sort--desc-btn').click(),
 ]);
 assert.equal(new URL(sortedRequest.url()).searchParams.get('page'), '1');
 await expect(page.locator('.vxe-table--footer-wrapper:visible').first()).toContainText('42.50');
 await page.getByRole('button', { name: '编辑支出', exact: true }).first().click();
 const editor = page.getByRole('dialog').filter({ has: page.getByRole('button', { name: '关联设备', exact: true }) });
 await expect(editor).toBeVisible();
 const more = editor.getByRole('button', { name: '更多', exact: true });
 const refund = editor.getByRole('textbox', { name: '退款金额', exact: true });
 const booked = editor.getByPlaceholder('实际记账的钱');
 await expect(refund).toHaveCount(0);
 await more.click();
 await expect(refund).toHaveValue('17.5');
 await expect(booked).toHaveValue('42.5');
 await refund.fill('60');
 await expect(booked).toHaveValue('0');
 await refund.fill('');
 await expect(booked).toHaveValue('60');
 await refund.fill('17.55');
 await expect(booked).toHaveValue('42.45');
 await booked.fill('40');
 await refund.fill('17.5');
 await expect(booked).toHaveValue('40');
 await booked.fill('42.5');
 const preferencesModule = `/@fs${new URL('../../packages/@core/preferences/src/index.ts', import.meta.url).pathname}`;
 for (const width of [390, 768, 1440]) for (const theme of ['light', 'dark']) {
  await page.setViewportSize({ width, height: 1000 });
  await page.evaluate(async ({ url, theme }) => { const { updatePreferences } = await import(url); updatePreferences({ theme: { mode: theme } }); }, { url: preferencesModule, theme });
  await page.waitForTimeout(150);
  await expect(editor.getByRole('button', { name: '关联设备', exact: true })).toBeVisible();
  await page.screenshot({ path: `${output}/editor-${width}-${theme}.png` });
  const bounds = await editor.boundingBox(); assert(bounds.x >= 0 && bounds.x + bounds.width <= width + 1);
 }
 await more.click();
 const remark = editor.getByRole('textbox').last();
 await remark.fill('尚未保存的备注');
 const open = async () => {
  await editor.getByRole('button', { name: '关联设备', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: '关联设备', exact: true });
  await expect(dialog.getByText('已有设备', { exact: true })).toBeVisible(); return dialog;
 };
 let dialog = await open();
 await dialog.getByRole('combobox').click();
 await page.locator('.rc-virtual-list-holder').hover(); await page.mouse.wheel(0, 2000);
 await expect.poll(() => pages.includes(2)).toBe(true);
 await page.locator('.rc-virtual-list-holder').hover(); await page.mouse.wheel(0, 2000);
 await page.getByTitle('模拟设备35 · 256GB · 深空灰 · 2026-10-01', { exact: true }).click();
 await dialog.getByRole('button', { name: /^保\s*存$/ }).click(); await expect(dialog).toHaveCount(0);
 assert.equal(writes.at(-1).body.deviceId, '134');
 await expect(remark).toHaveValue('尚未保存的备注');
 await expect(editor.getByText('模拟设备35', { exact: true })).toBeVisible();
 dialog = await open();
 await dialog.getByRole('button', { name: '解除设备关联', exact: true }).click();
 await page.getByRole('button', { name: /确\s*定/ }).last().click(); await expect(dialog).toHaveCount(0);
 dialog = await open(); await dialog.getByText('新建设备', { exact: true }).click();
 await expect(dialog.getByRole('textbox', {name: '设备名称', exact: true})).toHaveValue(defaults.name);
 await expect(dialog.getByRole('spinbutton')).toHaveValue('42.50');
 await dialog.getByRole('textbox', {name: '设备名称', exact: true}).fill('用户确认的设备'); fail = true;
 await dialog.getByRole('button', { name: /^保\s*存$/ }).click();
 await expect(page.getByText('模拟保存失败', { exact: true })).toBeVisible();
 await expect(dialog.getByRole('textbox', {name: '设备名称', exact: true})).toHaveValue('用户确认的设备'); fail = false;
 for (const width of [390, 768, 1440]) for (const theme of ['light', 'dark']) {
  await page.setViewportSize({ width, height: 1000 });
  await page.evaluate(async ({ url, theme }) => { const { updatePreferences } = await import(url); updatePreferences({ theme: { mode: theme } }); }, { url: preferencesModule, theme });
  await page.waitForTimeout(150); await page.screenshot({ path: `${output}/${width}-${theme}.png` });
  const bounds = await dialog.boundingBox(); assert(bounds.x >= 0 && bounds.x + bounds.width <= width + 1);
 }
 await dialog.getByRole('button', { name: /^保\s*存$/ }).click(); await expect(dialog).toHaveCount(0);
 assert.equal(writes.at(-1).body.purchasePrice, 42.5); assert.equal(writes.at(-1).body.purchaseDate, '2026-10-22');
 assert.equal(writes.at(-1).body.purchasePlace, '模拟商家'); assert.equal(writes.at(-1).body.name, '用户确认的设备');
 assert(!Object.hasOwn(writes.at(-1).body, 'expense_purpose'));
 await expect(remark).toHaveValue('尚未保存的备注');
 await expect(editor.getByText('用户确认的设备', { exact: true })).toBeVisible();
 await editor.getByRole('button', { name: /^取\s*消$/ }).click();
 await expect(editor).toHaveCount(0);
 await expect(page.getByRole('button', { name: '关联设备', exact: true })).toHaveCount(0);
 await expect(page.getByText('用户确认的设备', { exact: true })).toBeVisible();
 await page.getByRole('button', { name: '编辑支出', exact: true }).first().click();
 await more.click();
 await refund.fill('60.01');
 await editor.getByRole('button', { name: /^确\s*定$|^保\s*存$/ }).click();
 await expect(page.getByText(/退款金额不能超过交易金额/)).toBeVisible();
 await refund.fill('10.25');
 await expect(booked).toHaveValue('49.75');
 await more.click();
 const [saved] = await Promise.all([
  page.waitForRequest(req => req.method() === 'PUT' && new URL(req.url()).pathname === '/api/expense'),
  editor.getByRole('button', { name: /^确\s*定$|^保\s*存$/ }).click(),
 ]);
 assert(!Object.hasOwn(saved.postDataJSON(), 'expenseDate'));
 assert(!Object.hasOwn(saved.postDataJSON(), 'expenseTime'));
 assert.equal(saved.postDataJSON().refundAmount, 10.25);
 assert.equal(Number(saved.postDataJSON().bookkeepingAmount), 49.75);
 await expect(editor).toHaveCount(0);
 const clock = editor.getByRole('textbox', { name: '时间', exact: true });
 const date = editor.getByRole('textbox', { name: /日期/ });
 const clearTime = editor.getByRole('button', { name: '清除时间' });
 const submit = async (method) => {
  const [request] = await Promise.all([
   page.waitForRequest(req => req.method() === method && new URL(req.url()).pathname === '/api/expense'),
   editor.getByRole('button', { name: /^确\s*定$|^保\s*存$/ }).click(),
  ]);
  await expect(editor).toHaveCount(0);
  return request.postDataJSON();
 };
 const edit = page.getByRole('button', { name: '编辑支出', exact: true }).first();
 await edit.click();
 await expect(date).toHaveValue('2026-10-22');
 await expect(clock).toHaveValue('23:30');
 await clock.click();
 await clock.fill('08:09');
 await clock.press('Enter');
 await expect(page.locator('.ant-picker-time-panel-column:visible')).toHaveCount(0);
 await expect(clock).toHaveValue('08:09');
 await expect(editor).toBeVisible();
 assert.equal(expenseTime, '23:30:17');
 await clearTime.press('Enter');
 await expect(clock).toHaveValue('');
 await expect(date).toHaveValue('2026-10-22');
 const removedTime = await submit('PUT');
 assert.deepEqual(removedTime, { id: expenseId, expenseTime: null });
 await expect(page.getByText('2026-10-22', { exact: true }).first()).toBeVisible();
 await edit.click();
 await expect(clock).toHaveValue('');
 await expect(clearTime).toHaveCount(0);
 await clock.click();
 const columns = page.locator('.ant-picker-time-panel-column:visible');
 await expect(columns).toHaveCount(2);
 for (const column of await columns.all()) await column.getByText('00', { exact: true }).click();
 await page.locator('.ant-picker-ok:visible button').click();
 await expect(clock).toHaveValue('00:00');
 assert.equal((await submit('PUT')).expenseTime, '00:00:00');
 await expect(page.getByText('2026-10-22 00:00', { exact: true }).first()).toBeVisible();
 await page.getByRole('button', { name: /^新\s*增$/ }).first().click();
 await expect(clock).toHaveValue('');
 await expect(date).toHaveValue(/^\d{4}-\d{2}-\d{2}$/);
 const defaultDate = await date.inputValue();
 await booked.fill('10.25');
 for (const [index, label] of ['电子设备', '现金'].entries()) {
  const select = editor.locator('.ant-select-selector').nth(index);
  await select.click();
  const option = page.locator('.ant-select-item-option:visible').filter({ hasText: label });
  await option.click();
  await expect(select).toContainText(label);
  await expect(option).toHaveCount(0);
 }
 await editor.screenshot({ path: `${output}/date-only.png` });
 const created = await submit('POST');
 assert.equal(created.expenseDate, defaultDate);
 assert(!Object.hasOwn(created, 'expenseTime'));
 assert.deepEqual(errors, []);
 console.log('Web passed: edit-only device action, preserved unsaved expense fields, local row update, paginated binding, unbind, prefill, failed save recovery, cleared and restored time, midnight and date-only entry.');
} finally { await browser.close(); }
