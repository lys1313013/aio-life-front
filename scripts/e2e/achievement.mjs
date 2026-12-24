import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';

import { chromium, expect } from '@playwright/test';

const origin = process.env.ACHIEVEMENT_WEB_ORIGIN || 'http://127.0.0.1:5666';
const output = 'node_modules/.cache/achievement';
await mkdir(output, { recursive: true });
const preferencesModule = `/@fs${new URL('../../packages/@core/preferences/src/index.ts', import.meta.url).pathname}`;
const pagePath = '/profile/achievement';
const fixtures = {
  '/auth/login': { accessToken: 'fixture-achievement' },
  '/user/info': {
    userId: '9223372036854775807',
    id: '9223372036854775807',
    username: 'fixture',
    realName: '模拟用户',
    roles: ['user'],
    homePath: '/profile',
  },
  '/auth/codes': [],
  '/menu/all': [
    {
      name: 'Profile',
      path: '/profile',
      component: '_core/profile/index',
      meta: { title: '个人中心', menuId: '2200', hideInMenu: true },
    },
    {
      name: 'Achievement',
      path: pagePath,
      component: 'my-hub/achievement/index',
      iconColor: '#C17A19',
      meta: {
        title: '成就图鉴',
        menuId: '1513',
        icon: 'ph:star-duotone',
        hideInMenu: true,
      },
    },
    {
      name: 'Demos',
      path: '/record',
      component: 'BasicLayout',
      meta: { title: '记录' },
      children: [
        {
          name: 'ReadRecord',
          path: '/record/read',
          component: 'my-hub/read-record/index',
          meta: { title: '阅读', menuId: '1514' },
        },
      ],
    },
  ],
  '/auth/secondary-lock/menus': ['1514'],
  '/auth/secondary-lock/unlocks': {},
  '/message/unread-count': { count: 0 },
  '/menu/visuals': { menus: [], cards: {} },
  '/menu/preferences': { menus: [], hiddenMenuIds: [] },
  '/auth/wechat/web/capabilities': { enabled: false },
};
const pins = Array.from({ length: 150 }, (_, i) => ({
  code: String(i + 1).padStart(2, '0'),
  category: i === 2 || i === 4 ? '隐藏成就' : i < 15 ? '阅读' : '记录',
  name:
    ['初次翻阅', '猫咪书友', '纸上旅行', '私人图书馆'][i] ?? `模拟徽章 ${i}`,
  condition: i === 0 ? '读完第 1 本书' : '模拟条件'.repeat(15),
  current: i === 6 ? null : i % 9,
  target: 10,
  unit: '本',
  hidden: i === 2 || i === 4,
  unlocked: i < 3,
  unlockedOn: i === 2 ? '2018-02-18' : i >= 3 ? null : `2026-12-0${i + 1}`,
  unread: i < 2,
  trackingSince: null,
  menuPaths: i === 7 ? ['/record/read'] : [],
  lockedMenuPath: i === 5 ? '/record/read' : null,
}));
const browser = await chromium.launch({ channel: 'chrome' });
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 980 },
  });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'canShare', { value: () => false });
    Object.defineProperty(navigator, 'share', {
      value: async (data) => { window.badgeShare = data; },
    });
  });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  let rows = pins;
  const seen = [];
  const images = new Set();
  let fail = true;
  let hold = true;
  let release;
  let polls = 0;
  let profileReads = 0;
  let wornCode = null;
  let pending = false;
  await page.route('**/api/**', async (route) => {
    if (!new URL(route.request().url()).pathname.startsWith('/api/'))
      return route.fallback();
    const req = route.request();
    const path = new URL(req.url()).pathname.replace(/^\/api/, '');
    const art = /^\/achievement-badges\/(\d+)\.png$/.exec(path);
    if (art) {
      images.add(art[1]);
      const folder = process.env.ACHIEVEMENT_ART_DIR;
      if (folder)
        return route.fulfill({
          contentType: 'image/png',
          body: await readFile(`${folder}/${art[1]}.png`),
        });
      return route.fulfill({
        contentType: 'image/svg+xml',
        body: '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><circle r="110" cx="128" cy="128" fill="#238b71" stroke="#dca947" stroke-width="12"/></svg>',
      });
    }
    let data = fixtures[path] ?? null;
    if (
      path.startsWith('/achievements') &&
      path !== '/achievements/01/wear' &&
      req.headers()['x-page-path'] === '/profile'
    ) {
      assert.equal(path, '/achievements');
      assert.equal(req.method(), 'GET');
      if (++profileReads === 1)
        return route.fulfill({ json: { code: 1, message: '模拟快照失败' } });
      data = {
        items: rows,
        wornCode,
        refreshing: false,
        updatedAt: '2026-12-20 18:00:00',
        failedSources: [],
      };
    } else if (path === '/achievements' || path === '/achievements/refresh') {
      if (hold)
        await new Promise((resolve) => {
          release = resolve;
        });
      if (fail)
        return route.fulfill({ json: { code: 1, message: '模拟刷新失败' } });
      const refreshing = path.endsWith('/refresh') && pending;
      if (path === '/achievements') polls++;
      data = {
        items: rows,
        wornCode,
        refreshing,
        updatedAt: '2026-12-20 18:00:00',
        failedSources: [],
      };
    }
    if (path === '/achievements/01/wear') {
      assert.equal(req.method(), 'PUT');
      const body = req.postDataJSON();
      assert.deepEqual(body, { worn: wornCode === null });
      wornCode = body.worn ? '01' : null;
      data = { wornCode };
    }
    if (path === '/achievements/seen') seen.push(req.postDataJSON());
    return route.fulfill({ json: { code: 0, message: null, data } });
  });
  await page.goto(`${origin}/auth/login`);
  await page
    .locator('input:not([type="password"])')
    .first()
    .fill('fixture', { timeout: 60_000 });
  await page.locator('input[type="password"]').fill('fixture-password');
  await page
    .locator('button')
    .filter({ hasText: /^登录$/ })
    .click();
  const entry = page.locator('.achievement-count');
  const accessory = page.getByRole('button', { name: '查看佩戴的徽章' });
  await page
    .getByRole('button', { name: '重试加载成就数量' })
    .click({ timeout: 60_000 });
  await expect(entry).toHaveAccessibleName('成就图鉴');
  await expect(entry).toHaveText('2');
  await expect(accessory).toHaveCount(0);
  assert.equal(seen.length, 0);
  await entry.click();
  await expect(page).toHaveURL(origin + pagePath);
  const album = page.locator('.album');
  const pin = (code) => album.locator(`[data-code="${code}"]`);
  const metrics = () =>
    album.evaluate((el) =>
      ['.overview', '.toolbar', '.pins'].map(
        (selector) => el.querySelector(selector).getBoundingClientRect().top,
      ),
    );
  await expect(album)
    .toBeVisible({ timeout: 60_000 })
    .catch(async (error) => {
      console.error(errors, page.url(), await page.locator('body').innerText());
      throw error;
    });
  await expect.poll(() => typeof release).toBe('function');
  await page.waitForTimeout(500);
  const before = await metrics();
  hold = false;
  release();
  await expect(album).toContainText('暂时无法获取成就');
  fail = false;
  await album.locator('.head button').click();
  await expect(pin('01')).toBeVisible();
  await expect.poll(() => seen.length).toBe(1);
  assert.deepEqual(seen, [{ codes: ['01', '02'] }]);
  assert.ok(images.size < 100 && !images.has('05') && !images.has('06'));
  await expect(pin('05')).toHaveCount(0);
  await expect(album.locator('.numbers')).toHaveText(/2\s*\/\s*148 枚/);
  const hidden = album.locator('section[aria-label="隐藏成就"]');
  await expect(hidden.locator('.pin')).toHaveCount(1);
  await expect(hidden.locator('.pin')).toHaveAttribute('data-code', '03');
  await expect(hidden.locator('.heading')).toContainText('1 枚');
  await expect(album.locator('.highlights [aria-label="纸上旅行"]')).toHaveCount(0);
  await expect(pin('06')).toContainText('需解锁');
  await expect(pin('07')).toContainText('暂无进度');
  await expect(pin('08')).toContainText('需解锁');
  await expect(pin('03')).toContainText('2018-02-18');
  const after = await metrics();
  for (const [i, v] of before.entries())
    assert.ok(Math.abs(v - after[i]) <= 2, JSON.stringify({ before, after }));

  const topArt = album.locator('.highlights img, [data-code="03"] img');
  const loadedTopArt = () =>
    topArt.evaluateAll(
      (elements) => elements.filter((img) => img.naturalWidth > 0).length,
    );
  // 两枚最近解锁、三枚即将达成和首组的隐藏成就。
  await expect.poll(loadedTopArt).toBe(6);
  await pin('150').scrollIntoViewIfNeeded();
  await expect(pin('150').locator('img')).toBeInViewport();
  await expect(album.locator('.overview')).not.toBeInViewport();
  await album.locator('.head').scrollIntoViewIfNeeded();
  await expect(album.locator('.overview')).toBeInViewport();
  await expect.poll(loadedTopArt).toBe(6);

  const refresh = album.locator('.head button');
  const settle = () =>
    expect(album).toHaveAttribute('aria-busy', 'false', { timeout: 12_000 });
  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 980 });
    for (const theme of ['light', 'dark']) {
      await page.evaluate(
        async ({ theme, module }) => {
          const { updatePreferences } = await import(module);
          updatePreferences({ theme: { mode: theme } });
        },
        { theme, module: preferencesModule },
      );
      await page.waitForTimeout(350);
      await page.evaluate(() => document.fonts.ready);
      const stable = await metrics();
      await page.screenshot({ path: `${output}/${width}-${theme}.png` });
      hold = true;
      fail = true;
      release = undefined;
      await refresh.click();
      await expect.poll(() => typeof release).toBe('function');
      assert.deepEqual(await metrics(), stable);
      hold = false;
      release();
      await expect(album).toContainText('更新失败');
      assert.deepEqual(await metrics(), stable);
      fail = false;
      await refresh.click();
      await settle();
      assert.deepEqual(await metrics(), stable);
      assert.ok(await album.evaluate((el) => el.scrollWidth <= el.clientWidth));
      await pin('04').click();
      await expect(page.locator('.detail p')).toHaveText(pins[3].condition);
      await expect(page.locator('.detail [aria-label="佩戴"]')).toHaveCount(0);
      await expect(page.locator('.app-modal-footer [aria-label="分享"]')).toHaveCount(0);
      await page.locator('.app-modal-footer button').last().click();
      await expect(page.locator('.app-modal')).toHaveCount(0);
      await pin('01').click();
      const detail = page.locator('.detail');
      await expect(detail).toBeVisible();
      await detail.getByRole('button', { name: '佩戴' }).click();
      await expect(pin('01')).toContainText('佩戴中');
      await detail.getByRole('button', { name: '摘下' }).click();
      await expect(pin('01')).not.toContainText('佩戴中');
      await page.locator('.app-modal-footer [aria-label="收藏到本机"]').click();
      await expect(
        page.locator('.app-modal-footer [aria-label="取消收藏"]'),
      ).toBeVisible();
      await page.locator('.app-modal-footer [aria-label="取消收藏"]').click();
      await page.evaluate(() => { window.badgeShare = null; });
      await page.locator('.app-modal-footer [aria-label="分享"]').click();
      assert.deepEqual(await page.evaluate(() => window.badgeShare), {
        title: '初次翻阅',
        text: '我解锁了「初次翻阅」\n读完第 1 本书\n2026-12-01',
      });
      await expect(detail).toBeVisible();
      await page.locator('.app-modal-footer button').last().click();
      await expect(page.locator('.app-modal')).toHaveCount(0);
      await album.getByRole('button', { name: '历程' }).click();
      await expect(album.locator('.pin')).toHaveCount(3);
      await expect(pin('03')).toContainText('隐藏成就 · 2018-02-18');
      await expect(album.locator('.pin').first()).toHaveAttribute(
        'data-code',
        '02',
      );
      await album.getByRole('button', { name: '图鉴' }).click();
      const search = album.getByPlaceholder('搜索成就');
      await search.fill('私人图书馆');
      await expect(album.locator('.pin')).toHaveCount(1);
      await search.fill('');
      rows = [];
      await refresh.click();
      await settle();
      await expect(album).toContainText('暂无可展示');
      rows = [pins[0], pins[4]];
      await refresh.click();
      await settle();
      await expect(album.locator('.pin')).toHaveCount(1);
      await expect(hidden).toHaveCount(0);
      rows = pins;
      await refresh.click();
      await settle();
      console.log('PASS', width, theme);
    }
  }
  pending = true;
  await refresh.click();
  await settle();
  assert.equal(polls, 2);
  assert.equal(seen.length, 1);
  pending = false;
  await pin('01').click();
  await page.locator('.detail [aria-label="佩戴"]').click();
  await expect(pin('01')).toContainText('佩戴中');
  await page.locator('.app-modal-footer button').last().click();
  await page.goBack();
  await expect(entry).toHaveText('2');
  await expect(accessory.locator('img')).toHaveAttribute('src', /01\.png$/);
  const profile = page.url();
  const reads = profileReads;
  await accessory.click();
  await expect(page.locator('.detail strong')).toHaveText('初次翻阅');
  await expect(page).toHaveURL(profile);
  await page.locator('.detail [aria-label="摘下"]').click();
  await expect(page.locator('.detail [aria-label="佩戴"]')).toBeVisible();
  await expect(accessory).toHaveCount(0);
  await page.locator('.app-modal-footer button').last().click();
  await expect(page.locator('.detail')).toHaveCount(0);
  await expect(page).toHaveURL(profile);
  assert.equal(profileReads, reads);
  assert.equal(seen.length, 1);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
