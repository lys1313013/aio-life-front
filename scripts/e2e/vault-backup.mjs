import { strict as assert } from 'node:assert';
import { createCipheriv, randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { chromium, expect } from '@playwright/test';

const require = createRequire(
  new URL('../../apps/web-antd/package.json', import.meta.url),
);
const { argon2id } = require('@noble/hashes/argon2');
const origin = process.env.VAULT_WEB_ORIGIN || 'http://127.0.0.1:5678';
const master = 'fixture-master-only';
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
  m: 19456,
  t: 2,
  p: 1,
  dkLen: 32,
});
const wrappedKey =
  'k1.' +
  keySalt.toString('hex') +
  '.' +
  seal(dataKey, wrappingKey, 'aio/key/1/' + ownerId);
const rows = Array.from({ length: 29 }, (_, i) => {
  const salt = randomBytes(32).toString('hex');
  const encrypt = (value, field) =>
    'v1.' + seal(value, dataKey, 'aio/1/' + salt + '/' + field);
  return {
    id: String(BigInt(ownerId) + BigInt(i)),
    title: '模拟记录' + i,
    username: 'fixture' + i + '@sample.test',
    website: null,
    category: '学习',
    salt,
    password: encrypt('测试密码🔑' + i, 'password'),
    remark: i === 1 ? null : encrypt(i % 2 ? '' : '备注' + i, 'remark'),
    isDeleted: i >= 15 ? 1 : 0,
    favorite: false,
    createTime: '2026-12-01 10:00:00',
    updateTime: '2026-12-01 10:00:00',
  };
});
const original = { ownerId, wrappedKey, rows };
let snapshot = original;
let writes = 0;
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
await page.route(origin + '/api/**', async (route) => {
  const req = route.request(),
    key = new URL(req.url()).pathname.slice(4);
  const ok = (data) =>
    route.fulfill({ json: { code: 0, message: null, data } });
  if (Object.hasOwn(fixtures, key)) return ok(fixtures[key]);
  if (key === '/password/list')
    return ok(snapshot.rows.filter((r) => !r.isDeleted));
  if (key === '/password/key')
    return ok({
      ownerId,
      wrappedKey: snapshot.wrappedKey,
    });
  if (key === '/password/archive') {
    if (req.method() === 'GET' && snapshot.wrappedKey) return ok(snapshot);
    if (req.method() !== 'POST' || snapshot.wrappedKey) {
      errors.push('Unexpected archive request');
      return route.fulfill({ status: 409 });
    }
    const body = req.postDataJSON();
    assert.deepEqual(body, original);
    assert.doesNotMatch(req.postData(), /测试密码|备注|fixture-master-only/);
    writes++;
    snapshot = body;
    return ok(true);
  }
  errors.push(key);
  await route.fulfill({ status: 404 });
});
try {
  await page.goto(origin + '/auth/login');
  await page.locator('input:not([type=password])').first().fill('fixture');
  await page.locator('input[type=password]').fill('fixture-password');
  await page
    .locator('button')
    .filter({ hasText: /^登录$/ })
    .click();
  await page.waitForURL('**' + path, { timeout: 60000 });
  const search = page.getByPlaceholder('搜索标题、网站或账号');
  await search.fill('FIXTURE0@');
  await expect(page.getByText('模拟记录0', { exact: true })).toBeVisible();
  await expect(page.getByText('模拟记录1', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: '密码库管理' }).click();
  const dialog = page.getByRole('dialog');
  const confirm = dialog.locator('[data-modal-confirm]');
  await dialog.locator('input').first().fill(master);
  const download = page.waitForEvent('download', { timeout: 60000 });
  await confirm.click();
  const content = await readFile(await (await download).path(), 'utf8');
  assert.match(content, /^aio-vault-2[.]/);
  assert.doesNotMatch(content, /fixture|模拟记录/);
  assert.equal(writes, 0);
  await expect(dialog.getByRole('status')).toContainText('加密备份已生成');
  // 只重置模拟接口的内存状态，不发送删除请求。
  snapshot = { ownerId, wrappedKey: null, rows: [] };
  await page.reload();
  await page.getByRole('button', { name: '恢复备份' }).click();
  const choose = async (content) =>
    dialog.locator('input[type=file]').setInputFiles({
      name: 'fixture.vault',
      mimeType: 'application/octet-stream',
      buffer: Buffer.from(content),
    });
  await choose('unrecognized');
  await dialog.locator('.masked-password-input input').fill(master);
  await confirm.click();
  await expect(dialog.getByRole('alert')).toContainText('无法读取备份');
  assert.equal(writes, 0);
  await choose(content);
  await confirm.click();
  await expect(dialog).toContainText('有效 15 条，已删除 14 条', {
    timeout: 30000,
  });
  assert.equal(writes, 0);
  await confirm.click();
  await expect(page.getByText('密码库管理', { exact: true })).toBeVisible();
  assert.equal(writes, 1);
  await search.fill('fixture0@');
  await page.locator('.anticon-eye').first().click();
  await dialog.locator('input').first().fill(master);
  await dialog.locator('[data-modal-confirm]').click();
  await expect(page.getByText('测试密码🔑0', { exact: true })).toBeVisible({
    timeout: 15000,
  });
  await expect(page.getByText('备注0', { exact: true })).toBeVisible();
  assert.equal(
    await page.evaluate(() =>
      Object.keys(sessionStorage).some((k) => k.includes('password-vault')),
    ),
    false,
  );
  assert.deepEqual(errors, []);
  console.log(
    'Verified locked search, authenticated backup, restore, 15 active + 14 deleted, unlock and remark.',
  );
} catch (e) {
  console.error(errors, (await page.locator('body').innerText()).slice(-450));
  throw e;
} finally {
  await browser.close();
}
