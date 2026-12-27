import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';

import { chromium, expect } from '@playwright/test';

const origin = process.env.DAILY_STATUS_WEB_ORIGIN || 'http://127.0.0.1:57247';
const preferencesModule = `/@fs${
  new URL('../../packages/@core/preferences/src/index.ts', import.meta.url)
    .pathname
}`;
const output = 'node_modules/.cache/daily-status';
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ args: ['--disable-gpu'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
page.setDefaultTimeout(30_000);
const issues = [];
page.on('console', (msg) => {
  if (msg.type() === 'error') console.log(msg.text().slice(0, 200));
});
page.on('response', (res) => {
  if (res.status() >= 400) console.error(res.status(), res.url());
});
page.on('pageerror', (error) => issues.push(error.message));
const path = '/record/daily-status';
const fixtures = {
  '/auth/login': { accessToken: 'synthetic-daily-status' },
  '/user/info': {
    id: '7',
    userId: '7',
    username: 'fixture',
    realName: '模拟用户',
    roles: ['admin'],
    homePath: path,
  },
  '/auth/codes': ['admin'],
  '/menu/all': [
    {
      name: 'Demos',
      path: '/record',
      component: 'BasicLayout',
      meta: { title: '记录' },
      children: [
        {
          name: 'DailyStatus',
          path,
          component: 'my-hub/daily-status/index',
          meta: {
            title: '每日状态',
            menuId: '1514',
            icon: 'ph:calendar-dot-duotone',
          },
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
const history = new Map();
const records = new Map();
let sequence = 0;
const writes = [];
function add(statusDate, statusText, stickerKey) {
  const item = {
    id: String(9_100_000_000_000_000n + BigInt(++sequence)),
    statusDate,
    statusText,
    stickerKey,
  };
  records.set(statusDate, item);
  remember(item);
  return item;
}
function remember({ statusText, stickerKey }) {
  history.delete(statusText);
  history.set(statusText, { statusText, stickerKey });
}
const texts = ['上班', '出差', '休息', '徒步', '居家', '请假'];
const stickers = ['work', 'flight', 'rest', 'walk', 'home', 'leave'];
[
  0, 0, 1, 1, 2, 3, 4, 0, 0, 5, 0, 2, 2, 1, 1, 4, 0, 0, 3, 2, 0, 0, 4, 2, 5, 1,
].forEach((v, i) =>
  add(`2026-12-${String(i + 1).padStart(2, '0')}`, texts[v], stickers[v]),
);
const range = (start, end) =>
  [...records.values()].filter(
    (r) => r.statusDate >= start && r.statusDate <= end,
  );
function statusApi(url, request) {
  const part = url.pathname.slice('/api/daily-status-records'.length);
  const query = url.searchParams;
  if (request.method() === 'GET') {
    if (part === '/options') {
      const size = Number(query.get('pageSize'));
      const offset = (Number(query.get('page')) - 1) * size;
      return {
        items: [...history.values()].toReversed().slice(offset, offset + size),
        total: history.size,
      };
    }
    return range(query.get('startDate'), query.get('endDate'));
  }
  const body = request.postDataJSON();
  writes.push({ part, body, method: request.method() });
  if (part === '/batch') {
    const old = range(body.startDate, body.endDate);
    for (
      let date = new Date(body.startDate);
      date <= new Date(body.endDate);
      date.setUTCDate(date.getUTCDate() + 1)
    ) {
      const day = date.toISOString().slice(0, 10);
      if (!records.has(day)) add(day, body.statusText, body.stickerKey);
    }
    const rows = range(body.startDate, body.endDate);
    return {
      records: rows,
      insertedCount: rows.length - old.length,
      skippedCount: old.length,
    };
  }
  if (request.method() === 'POST')
    return add(body.statusDate, body.statusText, body.stickerKey);
  const row = [...records.values()].find((item) => `/${item.id}` === part);
  assert.ok(row);
  if (request.method() === 'DELETE') {
    records.delete(row.statusDate);
    return null;
  }
  Object.assign(row, body);
  remember(row);
  return row;
}
await page.route('**/*', async (route) => {
  const req = route.request();
  const url = new URL(req.url());
  if (url.origin !== origin) return route.abort();
  if (!url.pathname.startsWith('/api/')) return route.continue();
  const key = url.pathname.slice(4);
  if (
    !key.startsWith('/daily-status-records') &&
    !Object.hasOwn(fixtures, key)
  ) {
    issues.push(`${req.method()} ${key}`);
    return route.fulfill({
      status: 400,
      json: { code: 1, message: '未声明的模拟接口' },
    });
  }
  const data = key.startsWith('/daily-status-records')
    ? statusApi(url, req)
    : fixtures[key];
  return route.fulfill({ json: { code: 0, message: null, data } });
});
const main = page.locator('main.daily');
const dialog = page
  .locator(
    '.daily-status-editor[role="dialog"], [role="dialog"].daily-status-editor, .daily-status-editor .ant-modal-content',
  )
  .last();
function control(area, name) {
  // Ant Design 会自动在两个汉字之间插入空格。
  if (name === '保存') return area.getByRole('button', { name: /^保\s*存$/ });
  if (name === '取消') return area.getByRole('button', { name: /^取\s*消$/ });
  return area.getByRole('button', { name, exact: true });
}
const click = (name) => control(main, name).click();
const day = (number) =>
  main.locator('button.day').filter({
    has: page.locator('.number').getByText(String(number), { exact: true }),
  });
const shot = async (name) => {
  await expect
    .poll(() =>
      page.evaluate(() =>
        [...document.querySelectorAll('.status-sticker')].every(
          (img) => img.complete && img.naturalWidth > 0,
        ),
      ),
    )
    .toBe(true);
  await page.screenshot({
    path: `${output}/${name}.png`,
    animations: 'disabled',
  });
};
try {
  await page.clock.install({ time: new Date(2026, 11, 26, 12) });
  await page.goto(`${origin}/auth/login`, {
    waitUntil: 'domcontentloaded',
    timeout: 90_000,
  });
  await page
    .locator('input:not([type="password"])')
    .first()
    .fill('fixture', { timeout: 90_000 });
  await page.locator('input[type="password"]').fill('fixture-password');
  await page
    .locator('button')
    .filter({ hasText: /^登录$/ })
    .click();
  await page.waitForURL('**/record/daily-status', { timeout: 90_000 });
  await expect(main.locator('.word')).toHaveCount(26);
  await expect(page.getByRole('heading', { name: '每日状态' })).toBeVisible();
  await expect(page.locator('.ant-notification-notice')).toHaveCount(0);
  await expect(page.locator('svg.iconify--ph').first()).toBeVisible();
  await shot('calendar');
  await day(17).click();
  await expect(dialog.locator('.option')).toHaveCount(6);
  await shot('edit');
  await control(dialog, '工作').click();
  await control(dialog, '远程').click();
  await expect(dialog.getByRole('textbox')).toHaveValue('上班');
  await shot('stickers');
  await control(dialog, '保存').click();
  await expect(dialog).toBeHidden();
  assert.deepEqual(writes.at(-1).body, { stickerKey: 'remote' });
  assert.equal(records.get('2026-12-18').stickerKey, 'work');
  await click('统计');
  await expect(main.locator('.wheel-label strong')).toHaveText('26');
  await expect(main.locator('.stat-button[title="出差"]')).toContainText(
    '19.2%',
  );
  await shot('month');
  await main.locator('.stat-button[title="出差"]').click();
  await expect(main.locator('.map .hit')).toHaveCount(5);
  await expect(main.locator('.map .hit')).toHaveText([
    '3',
    '4',
    '14',
    '15',
    '26',
  ]);
  await click('年');
  await main.locator('.stat-button[title="出差"]').click();
  await shot('year');
  await main.locator('.tile').last().click();
  await expect(main.locator('.map .hit')).toHaveCount(5);
  await main.locator('.map button').filter({ hasText: /^4$/ }).click();
  await control(dialog, '休息').click();
  await dialog.getByRole('textbox').press('Enter');
  await expect(dialog).toBeHidden();
  await expect(day(4)).toContainText('休息');
  await day(4).click();
  await control(dialog, '清空文字').click();
  await control(dialog, '删除记录').click();
  await expect(dialog).toBeHidden();
  await click('统计');
  await expect(main.locator('.wheel-label strong')).toHaveText('25');
  await expect(main.locator('.stat-button[title="出差"]')).toContainText('16%');
  await click('返回月历');
  await day(28).click();
  await control(dialog, '上班').click();
  await control(dialog, '保存').click();
  await expect(dialog).toBeHidden();
  assert.equal(records.get('2026-12-28').stickerKey, 'remote');
  await click('批量');
  await day(26).click();
  await click('下个月');
  await day(2).click();
  await expect(dialog).toContainText('可填 6 天 · 跳过 2 天');
  await control(dialog, '日常').click();
  await control(dialog, '休息').click();
  await expect(dialog.getByRole('textbox')).toHaveValue('休息');
  await control(dialog, '居家').click();
  await expect(dialog.getByRole('textbox')).toHaveValue('居家');
  await dialog.getByRole('textbox').fill('  旅行  ');
  await control(dialog, '出行').click();
  await control(dialog, '出差').click();
  await expect(dialog.getByRole('textbox')).toHaveValue('  旅行  ');
  await control(dialog, '保存').click();
  await expect(dialog).toBeHidden();
  await expect(day(2)).toContainText('旅行');
  assert.equal(records.get('2026-12-26').statusText, '出差');
  assert.equal(records.get('2026-12-28').statusText, '上班');
  await click('今天');
  await day(27).click();
  await dialog.getByRole('textbox').fill('放弃草稿');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  assert.ok(!history.has('放弃草稿'));
  for (const [width, height] of [
    [390, 844],
    [820, 980],
    [1360, 850],
  ])
    for (const mode of ['light', 'dark']) {
      await page.setViewportSize({ width, height });
      await page.evaluate(
        async ({ url, mode }) => {
          const { updatePreferences } = await import(url);
          updatePreferences({ theme: { mode } });
        },
        { url: preferencesModule, mode },
      );
      await (mode === 'dark'
        ? expect(page.locator('html')).toHaveClass(/dark/)
        : expect(page.locator('html')).not.toHaveClass(/dark/));
      await shot(`calendar-${width}-${mode}`);
      await day(18).click();
      await expect(dialog.locator('.option').first()).toHaveText('旅行');
      await shot(`edit-${width}-${mode}`);
      await control(dialog, '取消').click();
      await expect(dialog).toBeHidden();
      await click('统计');
      await shot(`statistics-${width}-${mode}`);
      await click('返回月历');
      assert.ok(
        await main.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
      );
    }
  await page.setViewportSize({ width: 360, height: 800 });
  const longWord = '上午请假，下午上班。'.repeat(10);
  await day(4).click();
  await dialog.getByRole('textbox').fill(longWord);
  await control(dialog, '保存').click();
  await expect(dialog).toBeHidden();
  await expect(day(4).locator('img')).toHaveCount(0);
  await expect(day(4).locator('.word')).toHaveText(longWord);
  assert.ok(
    await day(4).evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
  );
  await day(4).click();
  await expect(dialog.getByRole('textbox')).toHaveValue(longWord);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await click('统计');
  await main.locator('.expand').click();
  await expect(main.locator('.stat-button')).toHaveCount(8);
  await main.locator('.stat-button').filter({ hasText: longWord }).click();
  await expect(main.locator('.map .hit')).toHaveText('4');
  assert.ok(await main.evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
  assert.deepEqual(issues, []);
  console.log(
    `Daily status interaction checks passed. Screenshots in ${output}`,
  );
} catch (error) {
  console.error('Current location', page.url(), issues, error.message);
  await page
    .screenshot({ path: `${output}/error.png`, timeout: 10_000 })
    .catch(() => {});
  throw error;
} finally {
  await browser.close();
}
