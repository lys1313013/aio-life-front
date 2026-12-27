import { strict as assert } from 'node:assert';
import { Buffer } from 'node:buffer';
import { createCipheriv, randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';

import { chromium, expect } from '@playwright/test';

const require = createRequire(
  new URL('../../apps/web-antd/package.json', import.meta.url),
);
const { argon2id } = require('@noble/hashes/argon2');

const origin = process.env.VAULT_WEB_ORIGIN || 'http://127.0.0.1:5678';
const master = 'fixture-master-only';
const next = 'fixture-new-master';
const ownerId = '9007199254740993';
const path = '/record/password';
const browser = await chromium.launch({
  channel: process.env.CI ? undefined : 'chrome',
});
const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
// 仅使用模拟数据。用 Node 和 Web Crypto 的独立实现验证格式互通。
function seal(bytes, key, context) {
  const nonce = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, nonce);
  cipher.setAAD(Buffer.from(context));
  return Buffer.concat([
    nonce,
    cipher.update(bytes),
    cipher.final(),
    cipher.getAuthTag(),
  ]).toString('hex');
}
const dataKey = randomBytes(32);
const keySalt = randomBytes(32);
const wrappingKey = argon2id(master, keySalt, {
  m: 19_456,
  t: 2,
  p: 1,
  dkLen: 32,
});
let wrappedKey = `k1.${keySalt.toString('hex')}.${seal(
  dataKey,
  wrappingKey,
  `aio/key/1/${ownerId}`,
)}`;
let rows = Array.from({ length: 15 }, (_, i) => {
  const salt = randomBytes(32).toString('hex');
  const encrypt = (value, field) =>
    `v1.${seal(value, dataKey, `aio/1/${salt}/${field}`)}`;
  return {
    id: String(BigInt(ownerId) + BigInt(i)),
    title: `模拟记录${i}`,
    username: `fixture${i}@sample.test`,
    website: null,
    category: '学习',
    salt,
    password: encrypt(`测试密码🔑${i}`, 'password'),
    remark: i === 1 ? null : encrypt(i % 2 ? '' : `备注${i}`, 'remark'),
    favorite: false,
    createTime: '2026-12-01 10:00:00',
    updateTime: '2026-12-01 10:00:00',
  };
});
const writes = [];
const creates = [];
const fixtures = {
  '/auth/login': { accessToken: 'vault-fixture' },
  '/auth/codes': ['admin'],
  '/user/info': {
    id: ownerId,
    userId: ownerId,
    username: 'fixture',
    realName: '模拟',
    roles: ['admin'],
    homePath: path,
  },
  '/menu/all': [
    {
      name: 'Record',
      path: '/record',
      component: 'BasicLayout',
      meta: { title: '记录' },
      children: [
        {
          name: 'PasswordManager',
          path,
          component: '/password-manager/index',
          meta: { title: '密码管理' },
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
  '/password/categories': ['学习'],
};
await page.route(`${origin}/api/**`, async (route) => {
  const req = route.request();
  const key = new URL(req.url()).pathname.slice(4);
  const ok = (data) =>
    route.fulfill({ json: { code: 0, message: null, data } });
  if (Object.hasOwn(fixtures, key)) return ok(fixtures[key]);
  if (key === '/password' && req.method() === 'POST') {
    const payload = req.postDataJSON();
    creates.push(payload);
    if (creates.length === 1) {
      rows.push({ ...payload, id: '9007199254741555' });
      return route.abort('connectionreset');
    }
    return ok(true);
  }
  if (key === '/password/list' && req.method() === 'GET') return ok(rows);
  if (key === '/password/key' && req.method() === 'GET') {
    return ok({ ownerId, wrappedKey });
  }
  if (key === '/password/key' && req.method() === 'PUT') {
    const body = req.postDataJSON();
    writes.push(body);
    if ((body.previousKey ?? null) !== wrappedKey) {
      return route.fulfill({ status: 409 });
    }
    wrappedKey = body.wrappedKey;
    return ok(true);
  }
  errors.push(key);
  await route.fulfill({ status: 404 });
});
try {
  await page.goto(`${origin}/auth/login`);
  await page.locator('input:not([type=password])').first().fill('fixture');
  await page.locator('input[type=password]').fill('fixture-password');
  await page
    .locator('button')
    .filter({ hasText: /^登录$/ })
    .click();
  await page.waitForURL(`**${path}`, { timeout: 60_000 });
  const search = page.getByPlaceholder('搜索标题、网站或账号');
  await search.fill('FIXTURE0@');
  await expect(page.getByText('模拟记录0', { exact: true })).toBeVisible();
  await expect(page.getByText('模拟记录1', { exact: true })).toHaveCount(0);
  const dialog = page.getByRole('dialog');
  const confirm = dialog.locator('[data-modal-confirm]');
  const inputs = dialog.locator('.masked-password-input input');
  const change = page.getByRole('button', { name: '修改主密码' });
  const secret = page.getByText('测试密码🔑0', { exact: true });
  const remark = page.getByText('备注0', { exact: true });
  const showPassword = () => page.locator('.anticon-eye').first().click();
  const previousKey = wrappedKey;

  await showPassword();
  await inputs.first().fill(master);
  await confirm.click();
  await expect(secret).toBeVisible({ timeout: 15_000 });
  await change.click();
  await expect(inputs).toHaveCount(3);
  await inputs.nth(0).fill(master);
  await inputs.nth(1).fill(next);
  await inputs.nth(2).fill('different-value');
  await confirm.click();
  await expect(dialog.getByRole('alert')).toContainText('两次输入须一致');
  assert.equal(writes.length, 0);
  await inputs.nth(0).fill('incorrect');
  await inputs.nth(2).fill(next);
  await confirm.click();
  await expect(dialog.getByRole('alert')).toContainText('当前主密码不正确', {
    timeout: 15_000,
  });
  assert.equal(writes.length, 0);
  await inputs.first().fill(master);
  await confirm.click();
  await expect(dialog).toBeHidden({ timeout: 30_000 });
  await expect(secret).toHaveCount(0);
  await expect(remark).toHaveCount(0);
  assert.notEqual(wrappedKey, previousKey);
  assert.deepEqual(writes, [{ previousKey, wrappedKey }]);
  assert.match(wrappedKey, /^k1\.[0-9a-f]{64}\.[0-9a-f]{120}$/);

  await showPassword();
  await inputs.first().fill(master);
  await confirm.click();
  await expect(page.getByText('主密码不正确或密钥校验失败')).toBeVisible({
    timeout: 15_000,
  });
  await expect(secret).toHaveCount(0);
  await inputs.first().fill(next);
  await confirm.click();
  await expect(secret).toBeVisible({ timeout: 15_000 });
  await expect(remark).toBeVisible();

  // 仅切换本测试的内存夹具，验证空库仍能设置首个主密码。
  rows = [];
  wrappedKey = null;
  await page.reload();
  await expect(
    page.getByText('首次使用，请先设置主密码并添加密码'),
  ).toBeVisible();
  await expect(change).toHaveCount(0);
  await page
    .locator('button')
    .filter({ has: page.locator('.anticon-lock') })
    .first()
    .click();
  await expect(inputs).toHaveCount(2);
  await inputs.nth(0).fill(master);
  await inputs.nth(1).fill(master);
  await confirm.click();
  await expect(change).toBeVisible({ timeout: 15_000 });
  assert.equal(writes.length, 2);
  assert.deepEqual(writes[1], { wrappedKey });
  assert.match(wrappedKey, /^k1\.[0-9a-f]{64}\.[0-9a-f]{120}$/);
  await page.getByRole('button', { name: /添加密码/ }).click();
  await dialog.getByPlaceholder('如：GitHub').fill('模拟新增');
  await inputs.first().fill('synthetic-entry');
  await dialog.getByPlaceholder('可选备注信息').fill('模拟备注');
  await confirm.click();
  await expect.poll(() => creates.length).toBe(1);
  await expect(confirm).toBeEnabled();
  await confirm.click();
  await expect(dialog).toBeHidden();
  assert.equal(creates.length, 2);
  assert.deepEqual(creates[1], creates[0]);
  await expect(page.getByText('模拟新增', { exact: true })).toHaveCount(1);
  assert.equal(
    await page.evaluate(() =>
      Object.keys(sessionStorage).some((k) => k.includes('password-vault')),
    ),
    false,
  );
  assert.deepEqual(errors, []);
  console.log(
    'Verified locked search, initialization, master password change, relock and access to existing secrets.',
  );
} catch (error) {
  console.error('Unexpected requests or page errors', errors);
  throw error;
} finally {
  await browser.close();
}
