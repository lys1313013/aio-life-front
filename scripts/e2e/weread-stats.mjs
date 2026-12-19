import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';

import { chromium, expect } from '@playwright/test';

const origin = process.env.HOME_CARDS_WEB_ORIGIN || 'http://127.0.0.1:5666';
const merged = process.argv.includes('--merged');
const output = 'node_modules/.cache/weread-stats';
const preferencesModule = `/@fs${new URL('../../packages/@core/preferences/src/index.ts', import.meta.url).pathname}`;
await mkdir(output, { recursive: true });
const visual = {
  menuId: 'weread-menu',
  path: '/record/weread',
  icon: 'svg:weread',
  iconColor: '#0069eb',
};
const menus = [
  {
    name: 'FixtureLayout',
    path: '/fixture',
    component: 'BasicLayout',
    meta: { title: '生活' },
    children: [
      {
        name: 'Home',
        path: '/',
        component: '/dashboard/home/index',
        meta: { title: '首页', keepAlive: true },
      },
      {
        name: 'Weread',
        path: '/record/weread',
        component: '/my-hub/weread/index',
        meta: { title: '微信读书', ...visual },
      },
    ],
  },
];
const browser = await chromium.launch({
  channel: process.env.CI ? undefined : 'chrome',
});
try {
  for (const width of merged ? [390, 820, 1440, 1720, 1920] : [390, 820, 1440])
    for (const dark of [false, true]) {
      const context = await browser.newContext({
        viewport: { width, height: 1000 },
        hasTouch: merged && width < 1024,
      });
      const page = await context.newPage();
      page.on('pageerror', (error) => console.error(error.message));
      const fixtures = {
        '/auth/login': { accessToken: 'reading-stats-fixture' },
        '/user/info': {
          userId: '9007199254740993',
          id: '9007199254740993',
          username: 'fixture',
          realName: '模拟用户',
          roles: ['user'],
          homePath: '/',
        },
        '/auth/codes': [],
        '/menu/all': menus,
        '/menu/visuals': {
          menus: [visual],
          cards: { 'section.weread-stats': visual },
        },
        '/home/cards': [
          {
            cardKey: 'section.weread-stats',
            group: 'section',
            title: '阅读统计',
            isEnabled: 1,
            sortOrder: 0,
            ...visual,
          },
          {
            cardKey: 'section.thoughts',
            group: 'section',
            title: '闪念',
            isEnabled: 1,
            sortOrder: 1,
          },
        ],
        '/auth/secondary-lock/menus': [],
        '/message/unread-count': { count: 0 },
        '/message/list': [],
        '/message/page': { records: [], total: 0 },
        '/menu/preferences': { menus: [], hiddenMenuIds: [] },
        '/auth/wechat/web/capabilities': { enabled: false },
        '/dashboard/tasks': [],
        '/userbinds/list': [],
        '/thought/dashboard': [],
        '/weread/connection': { connected: false },
        '/timeTrackerCategory/all': [],
        '/timeTrackerCategory/list': [],
      };
      if (merged) {
        fixtures['/menu/visuals'].cards['section.weread'] = visual;
        fixtures['/home/cards'].unshift({
          ...fixtures['/home/cards'][0],
          cardKey: 'section.weread',
          title: '微信读书',
          sortOrder: -1,
        });
      }
      for (const [path, data] of Object.entries(fixtures)) {
        const respond = (route) =>
          route.fulfill({ json: { code: 0, message: null, data } });
        await page.route(`**/api${path}`, respond);
        await page.route(`**/api${path}?*`, respond);
      }
      const coversSvg = new Map();
      const books = [
        '山间来信',
        '潮汐',
        '远方纪事',
        '春日散步',
        '风与海',
        '青山',
        '野草',
        '飞鸟集',
        '平原',
        '落日',
        '风声',
        '草木',
        '山海经',
        '这是一条很长的模拟书名用于检查封面点击和长文字展示',
      ].map((title, i) => {
        const [bg, ink] = [
          ['#f4dcb2', '#234637'],
          ['#213951', '#b3dfdf'],
          ['#ede9df', '#b05337'],
          ['#d7e2dd', '#314c46'],
          ['#386890', '#f9ddaa'],
          ['#f9be87', '#3d4166'],
        ][i % 6];
        const art =
          i % 2
            ? `<circle cx="94" cy="160" r="68" fill="none" stroke-width="20" stroke="${
                ink
              }" />`
            : `<path d="M0 156L50 95L89 130L150 89V216H0Z" fill="${ink}"/>`;
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="144" height="216"><rect width="144" height="216" fill="${bg}"/>${art}<text x="14" y="46" font-size="26" font-weight="bold" fill="${ink}">${title.slice(0, 4)}</text></svg>`;
        const cover = `/mock-weread-${i}.svg`;
        coversSvg.set(cover, svg);
        return {
          bookId: String(i + 1),
          title,
          progress: 42,
          readUpdateTime: '1791163200',
          cover,
          deepLink: `https://weread.qq.com/web/reader/fixture-${i}`,
        };
      });
      function defer() {
        let release;
        const promise = new Promise((resolve) => {
          release = resolve;
        });
        return { promise, resolve: release };
      }
      let gate = defer();
      if (merged)
        await page.route('**/mock-weread-*.svg', (route) =>
          route.fulfill({
            contentType: 'image/svg+xml',
            body: coversSvg.get(new URL(route.request().url()).pathname),
          }),
        );
      const recentRequests = [];
      let recentBooks = books;
      let recentFail = false;
      if (merged)
        await page.route('**/api/weread/recent?*', async (route) => {
          const params = new URL(route.request().url()).searchParams;
          const size = Number(params.get('pageSize'));
          const cursor = params.get('cursor');
          recentRequests.push({ cursor, size });
          const start = cursor ? Number(cursor.split(':')[1]) : 0;
          const end = start + size;
          await gate.promise;
          return route.fulfill({
            json: recentFail
              ? { code: 1, message: '模拟失败' }
              : {
                  code: 0,
                  message: null,
                  data: {
                    connected: true,
                    books: recentBooks.slice(start, end),
                    nextCursor: end < recentBooks.length ? `200:${end}` : null,
                  },
                },
          });
        });
      let empty = false;
      let fail = false;
      let single = false;
      await page.route('**/api/home/sections/weread-stats?*', async (route) => {
        await new Promise((resolve) => setTimeout(resolve, 450));
        if (fail)
          return route.fulfill({ json: { code: 1, message: '模拟失败' } });
        const granularity = new URL(route.request().url()).searchParams.get(
          'granularity',
        );
        const count = { week: 7, month: 30, year: 12 }[granularity];
        const buckets = Array.from({ length: count }, (_, i) => {
          let key = `2026-11-${String(i + 1).padStart(2, '0')}`;
          let label = String(i + 1);
          if (granularity === 'week') {
            key = `2026-11-${String(i + 2).padStart(2, '0')}`;
            label = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'][i];
          } else if (granularity === 'year') {
            key = `2026-${String(i + 1).padStart(2, '0')}`;
            label = `${i + 1}月`;
          }
          let seconds = [3000, 9000, 1200][i] || 0;
          if (merged)
            seconds =
              60 *
              ((granularity === 'week'
                ? [18, 24, 4, 15, 12, 0, 11]
                : [148, 57, 0, 9, 26, 150, 0, 5, 3, 0, 1, 0, 4])[i] || 0);
          if (empty) seconds = 0;
          else if (single) seconds = Number(i === 0) * 10;
          return { key, label, seconds };
        });
        const totalSeconds = buckets.reduce(
          (sum, bucket) => sum + bucket.seconds,
          0,
        );
        return route.fulfill({
          json: {
            code: 0,
            message: null,
            data: {
              connected: true,
              granularity,
              periodStart: '2026-11-02',
              periodEnd: '2026-11-08',
              elapsedDays: 3,
              buckets,
              totalSeconds,
              dailyAverageSeconds: Math.round(totalSeconds / 3),
              previousPeriodStart: '2026-10-26',
              previousPeriodEnd: '2026-10-28',
              previousTotalSeconds: 9300,
              refreshInterval: 600,
            },
          },
        });
      });
      await page.goto(`${origin}/auth/login`);
      await page
        .locator('input:not([type="password"])')
        .first()
        .fill('fixture');
      await page.locator('input[type="password"]').fill('fixture-password');
      await page
        .locator('button')
        .filter({ hasText: /^登录$/ })
        .click();
      const card = page.getByLabel(
        merged ? '微信读书首页卡片' : '微信读书阅读统计',
        { exact: true },
      );
      await expect(card)
        .toBeVisible({ timeout: 20_000 })
        .catch(async (error) => {
          console.error(await page.locator('body').innerText());
          console.error(page.url());
          await page.screenshot({ path: `${output}/failure.png` });
          throw error;
        });
      await page.evaluate(
        async ({ module, dark }) => {
          const { updatePreferences } = await import(module);
          updatePreferences({ theme: { mode: dark ? 'dark' : 'light' } });
        },
        { module: preferencesModule, dark },
      );
      const geometry = () =>
        card.evaluate((el) => ({
          height: el.getBoundingClientRect().height,
          nextTop: document
            .querySelector('[data-card-key="section.thoughts"]')
            .getBoundingClientRect().top,
        }));
      const loading = await geometry();
      if (merged) {
        const capture = (name) =>
          card.screenshot({
            path: `${output}/merged-${width}-${dark ? 'dark' : 'light'}-${name}.png`,
          });
        const refresh = () =>
          card.getByLabel('刷新微信读书').click({ position: { x: 8, y: 8 } });
        const covers = card.locator('.weread-book-link');
        const week = card.getByRole('button', { name: '查看本周阅读统计' });
        const month = card.getByRole('button', { name: '查看本月阅读统计' });
        const pending = card.getByLabel('正在加载最近阅读');
        await expect(pending).toBeVisible();
        const dismiss = page.locator('.ant-notification-notice-close').first();
        if (await dismiss.isVisible()) await dismiss.click();
        await expect(page.locator('.ant-notification-notice')).toHaveCount(0, {
          timeout: 8000,
        });
        await capture('loading');
        assert.equal(loading.height, { 390: 240, 820: 250 }[width] ?? 280);
        const initialCount = width === 1920 ? 10 : 8;
        gate.resolve();
        await expect(covers.first()).toBeVisible();
        await expect(week).toContainText('1小时24分钟');
        await expect(month.locator('.reading-track')).toHaveCount(30);
        await expect(week.locator('.reading-active')).toHaveCount(6);
        await expect(
          page.locator('[data-card-key="section.weread-stats"]'),
        ).toHaveCount(0);
        const bounds = await card
          .locator('.reading-preview,.weread-book-link')
          .evaluateAll((els) =>
            els.map((el) => {
              const { y, height } = el.getBoundingClientRect();
              return [y, height, getComputedStyle(el).borderRadius];
            }),
          );
        for (const [i, rect] of bounds.entries())
          assert.deepEqual(rect, bounds[i % 2]);
        await expect(covers.locator('img')).toHaveCount(bounds.length - 2);
        await expect(week).toHaveAttribute('aria-busy', 'false');
        await expect(month).toHaveAttribute('aria-busy', 'false');
        await expect(covers).toHaveCount(initialCount);
        assert.deepEqual(recentRequests, [
          { cursor: null, size: initialCount },
        ]);
        await capture('ready');
        assert.deepEqual(await geometry(), loading);
        await month.click();
        const dialog = page.getByRole('dialog');
        await expect(dialog.getByLabel('按月统计')).toHaveAttribute(
          'aria-pressed',
          'true',
        );
        await dialog.getByLabel('按年统计').click();
        await expect(dialog).toContainText('比上年');
        await dialog.screenshot({
          path: `${output}/merged-${width}-${dark ? 'dark' : 'light'}-details.png`,
        });
        await dialog.getByRole('button', { name: /关\s*闭/ }).click();
        await expect(dialog).toBeHidden();
        gate = defer();
        const shelf = card.getByLabel('最近阅读列表');
        const shelfRect = await shelf.boundingBox();
        const first = await covers.first().boundingBox();
        const second = await covers.nth(2).boundingBox();
        const pitch = second.x - first.x;
        const weekRect = await week.boundingBox();
        const monthRect = await month.boundingBox();
        const x = weekRect.x + weekRect.width / 2;
        const y = shelfRect.y + 20;
        const checkScroll = async (left) => {
          await expect
            .poll(() => shelf.evaluate((el) => el.scrollLeft))
            .toBe(left);
          for (const [item, rect] of [
            [week, weekRect],
            [month, monthRect],
            [covers.first(), first],
          ]) {
            const current = await item.boundingBox();
            assert.equal(current.x, rect.x - left);
          }
          await expect(dialog).toBeHidden();
        };
        const drag = async (distance) => {
          await page.mouse.move(x, y);
          await page.mouse.down();
          await page.mouse.move(x - distance, y, { steps: 8 });
          await page.mouse.up();
        };
        // 从周统计起拖，两个摘要和书封应一起移动两列，且不打开详情。
        await drag(42);
        const more = shelf.getByRole('status', { name: '正在加载更多书籍' });
        await expect(more).toHaveCount(1);
        await expect(shelf.locator('.weread-skeleton')).toHaveCount(4);
        await expect(covers).toHaveCount(initialCount);
        await checkScroll(Math.round(pitch * 2));
        const pendingLeft = await shelf.evaluate((el) => el.scrollLeft);
        const pendingCover = await more
          .locator('.weread-cover')
          .first()
          .boundingBox();
        await capture('pagination');
        assert.deepEqual(await geometry(), loading);
        gate.resolve();
        await expect(covers).toHaveCount(books.length);
        await expect(more).toHaveCount(0);
        assert.equal(await shelf.evaluate((el) => el.scrollLeft), pendingLeft);
        assert.deepEqual(
          await covers.nth(initialCount).boundingBox(),
          pendingCover,
        );
        await expect(covers.last()).toHaveAttribute('title', /长文字/);
        await capture('drag');
        await drag(-42);
        await checkScroll(0);
        if (width < 1024) {
          const cdp = await context.newCDPSession(page);
          await cdp.send('Input.dispatchTouchEvent', {
            type: 'touchStart',
            touchPoints: [{ x, y }],
          });
          for (const dx of [8, 18, 32, 42]) {
            await cdp.send('Input.dispatchTouchEvent', {
              type: 'touchMove',
              touchPoints: [{ x: x - dx, y }],
            });
          }
          await cdp.send('Input.dispatchTouchEvent', {
            type: 'touchEnd',
            touchPoints: [],
          });
          await cdp.detach();
          await checkScroll(Math.round(pitch * 2));
        }
        assert.equal(context.pages().length, 1);
        assert.deepEqual(recentRequests, [
          { cursor: null, size: initialCount },
          { cursor: `200:${initialCount}`, size: 6 },
        ]);
        gate = defer();
        recentBooks = [];
        await refresh();
        await expect(card).toHaveAttribute('aria-busy', 'true');
        await expect(covers).toHaveCount(books.length);
        await capture('refresh');
        assert.deepEqual(await geometry(), loading);
        gate.resolve();
        await expect(card).toContainText('暂无最近阅读');
        await expect(week).toHaveAttribute('aria-busy', 'false');
        await expect(month).toHaveAttribute('aria-busy', 'false');
        await capture('empty');
        assert.deepEqual(await geometry(), loading);
        recentFail = true;
        await refresh();
        await expect(card).toContainText('加载失败');
        await capture('error');
        assert.deepEqual(await geometry(), loading);
        recentFail = false;
        recentBooks = books.slice(-1);
        await card.getByRole('button', { name: '重试最近阅读' }).click();
        await expect(covers).toHaveCount(1);
        await capture('single');
        assert.deepEqual(await geometry(), loading);
        await context.close();
        console.log('PASS merged', width, dark ? 'dark' : 'light');
        continue;
      }
      await expect(card).toContainText('比上周');
      assert.deepEqual(await geometry(), loading);
      for (const [label, text] of [
        ['周', '比上周'],
        ['月', '比上月'],
        ['年', '比上年'],
      ]) {
        await card.getByLabel(`按${label}统计`).click();
        await expect(card).toContainText(text);
        await expect(card).toHaveAttribute('aria-busy', 'false');
        await page.waitForTimeout(300);
        await card.screenshot({
          path: `${output}/${width}-${dark ? 'dark' : 'light'}-${label}.png`,
        });
        assert.equal(
          await card.evaluate((el) => el.scrollWidth > el.clientWidth + 1),
          false,
        );
        assert.deepEqual(await geometry(), loading);
      }
      empty = true;
      await card.getByLabel('按周统计').click();
      await expect(card).toContainText('本周还没有阅读记录');
      await expect(card).toHaveAttribute('aria-busy', 'false');
      await page.waitForTimeout(300);
      await card.screenshot({
        path: `${output}/${width}-${dark ? 'dark' : 'light'}-empty.png`,
      });
      assert.deepEqual(await geometry(), loading);
      empty = false;
      single = true;
      await card.getByLabel('按月统计').click();
      await expect(card).toContainText('不足 1 分钟');
      fail = true;
      await card.getByLabel('按年统计').click();
      await expect(
        card.getByRole('button', { name: '阅读统计加载失败，重试' }),
      ).toBeVisible();
      assert.deepEqual(await geometry(), loading);
      fail = false;
      await card
        .getByRole('button', { name: '阅读统计加载失败，重试' })
        .click();
      await expect(card).toHaveAttribute('aria-busy', 'false');
      await expect(
        card.getByRole('button', { name: '阅读统计加载失败，重试' }),
      ).toHaveCount(0);
      await expect(card).toContainText('比上年');
      assert.deepEqual(await geometry(), loading);
      await context.close();
      console.log(`PASS ${width} ${dark ? 'dark' : 'light'}`);
    }
} finally {
  await browser.close();
}
