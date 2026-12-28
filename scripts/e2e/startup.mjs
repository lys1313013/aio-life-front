// 在独立检出目录按顺序构建工作区依赖和带 manifest 的生产应用。
// pnpm run build --filter='@vben/web-antd^...'
// pnpm --filter @vben/web-antd exec vite build --mode production --manifest
// node scripts/e2e/startup.mjs [dist]
// STARTUP_ROUNDS=3 node scripts/e2e/startup.mjs 新版目录 基线目录 [其他版本目录]
// 先校验第一个版本，再按参数顺序标记版本（index 从 0 开始），逐轮输出限速实测。
// STARTUP_TRACE=1 输出逐个请求的起止时间，STARTUP_BASELINE=1 允许旧基线超过优化预算。
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';

import { chromium, expect } from '@playwright/test';

import { compareStartup } from './startup-network.mjs';

const dist = resolve(process.argv[2] || 'apps/web-antd/dist');
const manifest = JSON.parse(
  readFileSync(resolve(dist, '.vite/manifest.json'), 'utf8'),
);
const entry = 'index.html';
const bootstrap = manifest[entry].dynamicImports.find((key) =>
  manifest[key].file.startsWith('js/bootstrap-'),
);
const home = 'src/views/dashboard/home/index.vue';
const policy = 'src/views/_core/authentication/policy.vue';
const login = 'src/views/_core/authentication/login.vue';

// 只沿静态 imports 递归。HTML 还会直接请求运行配置，bootstrap 另算。
function closure(...roots) {
  const files = new Set(['_app.config.js']);
  function visit(key) {
    const chunk = manifest[key];
    assert.ok(chunk, key);
    if (files.has(chunk.file)) return;
    files.add(chunk.file);
    for (const css of chunk.css ?? []) files.add(css);
    for (const child of chunk.imports ?? []) visit(child);
  }
  for (const key of roots) visit(key);
  return files;
}

// 统计独立 JS/CSS 响应体字节。served 复现 nginx gzip_static，gzip 补算未预压的小文件。
function sizes(files) {
  let gzip = 0;
  let raw = 0;
  let served = 0;
  for (const file of files) {
    const path = resolve(dist, file);
    const content = readFileSync(path);
    const compressed = existsSync(`${path}.gz`)
      ? readFileSync(`${path}.gz`)
      : null;
    raw += content.length;
    gzip += (compressed ?? gzipSync(content, { level: 9 })).length;
    served += (compressed ?? content).length;
  }
  return { count: files.size, raw, gzip, served };
}

const fixtures = {
  '/auth/login': { accessToken: 'fixture' },
  '/auth/codes': [],
  '/user/info': {
    userId: '9007199254740993',
    id: '9007199254740993',
    username: 'fixture',
    roles: ['user'],
    homePath: '/',
  },
  '/auth/secondary-lock/menus': [],
  '/auth/wechat/web/capabilities': { enabled: false },
  '/auth/legal': {
    version: '1',
    privacy: [['测试', '模拟隐私正文']],
    terms: [],
  },
  '/menu/visuals': { menus: [], cards: {} },
  '/menu/preferences': { menus: [], hiddenMenuIds: [] },
  '/menu/all': [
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
      ],
    },
  ],
  '/message/unread-count': { count: 0 },
  '/message/page': { items: [], total: 0 },
  '/dashboard/tasks': [],
  '/timeTrackerCategory/all': [],
  '/timeRecord/queryByDateRange': [],
  '/home/cards': [
    {
      cardKey: 'section.thoughts',
      title: '闪念',
      icon: 'mdi:lightbulb-on-outline',
      group: 'section',
      sortOrder: 0,
      isEnabled: 1,
    },
  ],
  '/thought/dashboard': [
    {
      id: '9007199254740994',
      content: '首屏测试闪念',
      createTime: '2026-10-05T00:00:00Z',
    },
  ],
};
const mime = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};
const errors = [];
let servedRoot = dist;
const server = createServer((req, res) => {
  const { pathname } = new URL(req.url, 'http://localhost');
  if (pathname.startsWith('/api/')) {
    const key = pathname.slice(4);
    if (!Object.hasOwn(fixtures, key)) errors.push(`Unexpected API ${key}`);
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ code: 0, message: null, data: fixtures[key] }));
    return;
  }
  const file = pathname === '/' ? entry : pathname.slice(1);
  const path = resolve(servedRoot, file);
  if (
    !path.startsWith(`${servedRoot}/`) ||
    !mime[extname(file)] ||
    !existsSync(path)
  ) {
    errors.push(`Missing ${file}`);
    res.writeHead(404).end();
    return;
  }
  const encoded = existsSync(`${path}.gz`);
  res.setHeader('Content-Type', mime[extname(file)]);
  if (encoded) res.setHeader('Content-Encoding', 'gzip');
  res.end(readFileSync(encoded ? `${path}.gz` : path));
});
const browser = await chromium.launch({
  channel: process.env.CI ? undefined : 'chrome',
});
try {
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  const origin = `http://127.0.0.1:${server.address().port}`;
  async function open(storageState, root = dist, prepare) {
    servedRoot = root;
    const context = await browser.newContext({
      storageState,
      serviceWorkers: 'block',
    });
    await context.route(
      (url) => url.origin !== origin,
      (route) => route.abort(),
    );
    const page = await context.newPage();
    page.on('pageerror', (error) => errors.push(error.message));
    page.setDefaultTimeout(25_000);
    await page.addInitScript(() =>
      performance.setResourceTimingBufferSize(2000),
    );
    await prepare?.(page);
    await page.goto(origin);
    return page;
  }
  async function checkMenuRecovery(state) {
    const failure = '模拟菜单读取失败';
    let releaseMenu;
    const gate = new Promise((resolve) => {
      releaseMenu = resolve;
    });
    let menuCalls = 0;
    let homeCalls = 0;
    const page = await open(state, dist, async (page) => {
      await page.addInitScript(() => {
        window.rejections = [];
        window.addEventListener('unhandledrejection', (event) => {
          window.rejections.push(event.reason?.message ?? String(event.reason));
        });
      });
      page.on('request', (request) => {
        if (new URL(request.url()).pathname === '/api/home/cards') homeCalls++;
      });
      await page.route(`${origin}/api/menu/all*`, async (route) => {
        menuCalls++;
        if (menuCalls > 1) return route.continue();
        await gate;
        await route.fulfill({ json: { code: 1, message: failure } });
      });
    });
    const mask = page.locator('#__app-loading__');
    await expect.poll(() => menuCalls).toBe(1);
    // 慢菜单响应期间不允许提前卸载首屏遮罩。
    await page.waitForTimeout(320);
    assert.ok(await mask.isVisible());
    releaseMenu();
    const notice = page.getByText(failure, { exact: true });
    await notice.waitFor();
    await mask.waitFor({ state: 'detached' });
    assert.equal(await page.locator('.ant-message-notice').count(), 1);
    await notice.waitFor({ state: 'detached' });
    assert.deepEqual(await page.evaluate(() => window.rejections), []);
    assert.equal(await page.locator('#nprogress').count(), 0);
    const refresh = page.getByRole('button', { name: '刷新', exact: true });
    assert.equal(homeCalls, 0);
    assert.equal(menuCalls, 1);
    await refresh.click();
    await page.getByText('首屏测试闪念', { exact: true }).waitFor();
    await mask.waitFor({ state: 'detached' });
    assert.equal(menuCalls, 2);
    assert.ok(homeCalls > 0);
    assert.deepEqual(await page.evaluate(() => window.rejections), []);
    await page.context().close();
    console.log(
      '菜单失败仅提示一次，遮罩清除，无未处理拒绝，刷新后重新鉴权进入首页',
    );
  }
  async function checkHomeRequests(page, timeEnabled) {
    if (process.env.STARTUP_BASELINE === '1') return;
    const paths = await page.evaluate(() =>
      performance
        .getEntriesByType('resource')
        .map((e) => new URL(e.name).pathname),
    );
    assert.equal(
      paths.filter((path) => path === '/api/timeTrackerCategory/all').length,
      timeEnabled ? 1 : 0,
      '仅时迹卡片启用时读取一次分类',
    );
    assert.ok(
      !paths.includes('/api/dashboard/tasks'),
      '未启用概览和提交时跳过目录',
    );
  }
  async function measure(page, phase) {
    await page.waitForLoadState('networkidle');
    const resources = await page.evaluate(() =>
      performance
        .getEntriesByType('resource')
        .filter(
          (e) =>
            e.name.startsWith(`${location.origin}/`) &&
            /\.(?:js|css)$/.test(new URL(e.name).pathname),
        )
        .map((e) => ({
          file: new URL(e.name).pathname.slice(1),
          bytes: e.encodedBodySize,
          start: Math.round(e.startTime),
          end: Math.round(e.responseEnd),
        })),
    );
    const files = new Set(resources.map((e) => e.file));
    const stats = sizes(files);
    console.log(
      phase,
      stats,
      'CSS',
      sizes(new Set([...files].filter((file) => file.endsWith('.css')))),
    );
    if (process.env.STARTUP_TRACE) console.table(resources);
    assert.equal(
      resources.reduce((n, e) => n + e.bytes, 0),
      stats.served,
    );
    for (const file of closure(entry, bootstrap))
      assert.ok(files.has(file), file);
    return files;
  }
  console.log('entry', sizes(closure(entry)));
  console.log('entry + bootstrap', sizes(closure(entry, bootstrap)));
  const page = await open();
  const password = page.locator('input[type=password]');
  await password.waitFor();
  assert.ok(page.url().endsWith('#/auth/login'));
  const initial = await measure(page, 'login');
  assert.ok(initial.has(manifest[login].file));
  assert.ok(!initial.has(manifest[home].file));
  await page.locator('input:not([type=password])').first().fill('fixture');
  await password.fill('fixture-password');
  await page.locator('button[aria-label=login]').click();
  await page.getByText('首屏测试闪念', { exact: true }).waitFor();
  const session = await measure(page, 'login + home');
  assert.ok(session.has(manifest[home].file));
  await page.getByRole('button', { name: '记录闪念' }).click();
  const field = page.getByPlaceholder('这一刻的想法...');
  await field.fill('合成表单输入');
  await field.press('Escape');
  await field.waitFor({ state: 'hidden' });
  const state = await page.context().storageState();
  await page.close();
  const restored = await open(state);
  await restored.getByText('首屏测试闪念', { exact: true }).waitFor();
  const authenticated = await measure(restored, 'cold home');
  await checkHomeRequests(restored, false);
  assert.ok(authenticated.has(manifest[home].file));
  assert.ok(!authenticated.has(manifest[policy].file));
  await restored.goto(`${origin}/#/auth/policy?kind=privacy`);
  await restored.getByText('模拟隐私正文', { exact: true }).waitFor();
  const after = await measure(restored, 'home + policy');
  assert.ok(after.has(manifest[policy].file));
  await restored.goBack();
  await restored.getByText('首屏测试闪念', { exact: true }).waitFor();
  await restored.close();
  if (process.env.STARTUP_BASELINE !== '1') await checkMenuRecovery(state);
  const plainCards = fixtures['/home/cards'];
  fixtures['/home/cards'] = [
    ...plainCards,
    {
      cardKey: 'section.time',
      title: '时迹',
      icon: 'mdi:clock-outline',
      group: 'section',
      sortOrder: 1,
      isEnabled: 1,
    },
  ];
  const chart = await open(state);
  await chart.locator('.time-day-page-active canvas').first().waitFor();
  await chart.getByText('首屏测试闪念', { exact: true }).waitFor();
  const withChart = await measure(chart, 'cold home + time');
  await checkHomeRequests(chart, true);
  const time =
    manifest['src/views/dashboard/home/analytics-time-tracker.vue'].file;
  assert.ok(withChart.has(time));
  if (process.env.STARTUP_BASELINE !== '1') {
    assert.ok(sizes(closure(entry, bootstrap)).gzip < 550 * 1024);
    assert.ok(sizes(authenticated).gzip < 1200 * 1024);
    // 同时约束传输量和碎片化，防止小文件在限速 HTTP/1.1 下重新排队。
    assert.ok(initial.size <= 28, '登录页 JS/CSS 请求过多');
    assert.ok(authenticated.size <= 180, '基础首页 JS/CSS 请求过多');
    assert.ok(withChart.size <= 185, '时迹首页 JS/CSS 请求过多');
    assert.ok(!authenticated.has(time));
    assert.ok(sizes(initial).gzip < 650 * 1024);
  }
  await chart.close();
  const preferences = await open();
  await preferences.locator('button[aria-label=dark]').click();
  await preferences.locator('html.dark').waitFor();
  await preferences.locator('button:has(.lucide-languages)').click();
  await preferences.getByText('English', { exact: true }).click();
  await preferences.locator('html[lang=en-US]').waitFor();
  await preferences.locator('input[placeholder=Password]').waitFor();
  await preferences.waitForFunction(() =>
    Object.keys(localStorage).some(
      (key) =>
        key.endsWith('-preferences') &&
        JSON.parse(localStorage[key]).value?.app?.locale === 'en-US',
    ),
  );
  await preferences.reload();
  await preferences
    .locator('html.dark[lang=en-US] input[placeholder=Password]')
    .waitFor();
  await preferences.context().close();
  assert.deepEqual(errors, []);
  if (process.env.STARTUP_ROUNDS) {
    fixtures['/home/cards'] = plainCards;
    const targets = process.argv.slice(2).map((dir) => resolve(dir));
    console.log('Chrome', browser.version());
    await compareStartup({
      rounds: Number(process.env.STARTUP_ROUNDS),
      targets: targets.length > 0 ? targets : [dist],
      fixtures,
      open,
      state,
    });
    assert.deepEqual(errors, []);
  }
  console.log('登录、表单、会话恢复、路由往返、按需图表、主题和语言通过');
} finally {
  await browser.close();
  server.close();
}
