// 本地真实 Web 页面 + 精确范围模拟接口，不调用微信或业务服务器。
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { chromium } from '@playwright/test';

import QRCode from '../../apps/web-antd/node_modules/qrcode/lib/index.js';

const root = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../..',
);
const output = path.join(root, 'node_modules/.cache/wechat-web-login');
await mkdir(output, { recursive: true });
const port = 5688;
const origin = `http://127.0.0.1:${port}`;
const server = spawn(
  'pnpm',
  [
    '--filter',
    '@vben/web-antd',
    'dev',
    '--host',
    '127.0.0.1',
    '--port',
    String(port),
    '--strictPort',
  ],
  { cwd: root, detached: true, stdio: ['ignore', 'pipe', 'pipe'] },
);
const fixtureQr = await QRCode.toDataURL(
  'AIO LIFE TEST FIXTURE - NOT A LOGIN CODE',
  { width: 280, margin: 2 },
);
let logs = '';
server.stdout.on('data', (chunk) => {
  logs += chunk;
});
server.stderr.on('data', (chunk) => {
  logs += chunk;
});
let browser;

async function checkAppLogin(page, appLink, label) {
  let created = 0;
  let showFirst, showRetry;
  const first = new Promise((resolve) => {
    showFirst = resolve;
  });
  const retry = new Promise((resolve) => {
    showRetry = resolve;
  });
  await page.route(
    /\/api\/auth\/qr-login(?:\/cancel|\/[^/]+\/status)?$/,
    async (route) => {
      const path = new URL(route.request().url()).pathname;
      if (path.endsWith('/cancel'))
        return route.fulfill({ json: { code: 0, data: null } });
      if (path.endsWith('/status')) {
        return route.fulfill({
          json: { code: 0, data: { status: 'WAITING', expiresIn: 118 } },
        });
      }
      created++;
      if (created === 2) {
        return route.fulfill({
          json: { code: 100_400, message: '模拟取码失败', data: null },
        });
      }
      await (created === 1 ? first : retry);
      await route.fulfill({
        json: {
          code: 0,
          data: {
            id: String(created),
            browserSecret: 'fixture',
            expiresIn: 120,
            pollInterval: 2,
            qrContent: `AIO LIFE APP TEST FIXTURE ${created}`,
            verificationCode: '1234',
          },
        },
      });
    },
  );

  const spinner = page.getByLabel('正在生成二维码');
  const image = page.getByAltText('AIO Life 登录二维码');
  const back = page.getByRole('button', { name: '返回账号登录' });
  const top = async () => {
    await page
      .locator('.side-content:not(.slide-right-enter-active)')
      .waitFor();
    await back.evaluate((el) =>
      Promise.all(
        el
          .closest('.side-content')
          .getAnimations()
          .map((a) => a.finished),
      ),
    );
    const box = await back.boundingBox();
    return box.y;
  };
  // 必须从账号页点击，直接打开扫码地址会绕过登录页退出动画。
  await appLink.click();
  await spinner.waitFor({ timeout: 5000 });
  const loadingTop = await top();
  await page.screenshot({
    path: path.join(output, `app-loading-${label}.png`),
  });
  showFirst();
  await image.waitFor();
  await image.evaluate((el) => el.decode());
  assert.equal(await image.evaluate((el) => el.naturalWidth), 256);
  await page.screenshot({ path: path.join(output, `app-ready-${label}.png`) });
  assert.equal(await top(), loadingTop);
  await back.click();
  await appLink.click();
  await page.getByText('模拟取码失败').waitFor();
  assert.equal(await top(), loadingTop);
  await page.getByRole('button', { name: '刷新二维码' }).click();
  await spinner.waitFor();
  assert.equal(await top(), loadingTop);
  showRetry();
  await image.waitFor();
  assert.equal(await top(), loadingTop);
  assert.equal(created, 3);
  await back.click();
  await appLink.waitFor();
}

try {
  let ready = false;
  for (let i = 0; i < 180; i++) {
    if (server.exitCode !== null) throw new Error(logs);
    try {
      const response = await fetch(origin);
      if (response.ok) {
        ready = true;
        break;
      }
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  assert.ok(ready, logs);
  browser = await chromium.launch({
    channel: process.env.CI ? undefined : 'chrome',
  });
  for (const width of [390, 768, 1440]) {
    for (const colorScheme of ['light', 'dark']) {
      const context = await browser.newContext({
        viewport: { width, height: 900 },
        colorScheme,
      });
      const page = await context.newPage();
      let created = 0;
      let exchanged = 0;
      let available = false;
      let state = 'WAITING';
      const errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await page.route(
        /\/api\/auth\/wechat\/web\/(capabilities|create|status|exchange|revoke)$/,
        async (route) => {
          const operation = new URL(route.request().url()).pathname
            .split('/')
            .at(-1);
          let data;
          if (operation === 'capabilities') data = { enabled: available };
          if (operation === 'create') {
            if (!available) {
              return route.fulfill({
                status: 502,
                json: {
                  code: 100_400,
                  message: '模拟微信取码失败',
                  data: null,
                },
              });
            }
            created++;
            data = {
              scene: 'a'.repeat(32),
              browserSecret: 'b'.repeat(64),
              expiresIn: 300,
              // 仅为布局占位，模拟码不能用于登录。
              qrCode: fixtureQr,
            };
          }
          if (operation === 'status') {
            assert.deepEqual(route.request().postDataJSON(), {
              scene: 'a'.repeat(32),
              browserSecret: 'b'.repeat(64),
            });
            data = { status: state };
          }
          if (operation === 'exchange') {
            exchanged++;
            return route.fulfill({
              status: 400,
              json: { code: 100_400, message: '模拟兑换失败，请重新扫码' },
            });
          }
          await route.fulfill({ json: { code: 0, data } });
        },
      );
      const checked = page.waitForResponse('**/auth/wechat/web/capabilities');
      await page.goto(`${origin}/auth/login`);
      const alternatives = page.getByRole('navigation', {
        name: '其他登录方式',
      });
      const wechatLink = alternatives.getByRole('link', {
        name: '微信扫码登录',
        exact: true,
      });
      const appLink = alternatives.getByRole('link', {
        name: 'App 扫码登录',
        exact: true,
      });
      await checked;
      await appLink.waitFor();
      await page.locator('#__app-loading__').waitFor({ state: 'detached' });
      await page.evaluate(
        (dark) => document.documentElement.classList.toggle('dark', dark),
        colorScheme === 'dark',
      );
      assert.equal(await wechatLink.count(), 0);
      assert.ok(await page.getByLabel('login', { exact: true }).isVisible());
      assert.deepEqual(
        await appLink.boundingBox(),
        await alternatives.boundingBox(),
      );
      await page.screenshot({
        path: path.join(output, `no-wechat-${width}-${colorScheme}.png`),
      });
      available = true;
      await checkAppLogin(page, appLink, `${width}-${colorScheme}`);
      await wechatLink.waitFor();
      const wechatBox = await wechatLink.boundingBox();
      const appBox = await appLink.boundingBox();
      assert.ok(wechatBox && appBox);
      assert.ok(Math.abs(wechatBox.width - appBox.width) < 1);
      assert.equal(wechatBox.y, appBox.y);
      assert.ok(wechatBox.height >= 44 && appBox.height >= 44);
      assert.equal(
        await appLink.getAttribute('href'),
        '/auth/app-qrcode-login',
      );
      await page.screenshot({
        path: path.join(output, `login-${width}-${colorScheme}.png`),
        fullPage: true,
      });
      console.log(
        `App 首次跳转、加载占位、返回和失败重试 ${width}px ${colorScheme}: passed`,
      );
      await wechatLink.click();
      await page.getByAltText('微信登录小程序码').waitFor();
      // 明确切换根主题，独立验证深浅色，避免持久化偏好影响截图。
      await page.evaluate(
        (dark) => document.documentElement.classList.toggle('dark', dark),
        colorScheme === 'dark',
      );
      await page.screenshot({
        path: path.join(output, `web-${width}-${colorScheme}.png`),
        fullPage: true,
      });
      state = 'SCANNED';
      await page.getByText('已扫码，请在小程序确认', { exact: true }).waitFor();
      assert.equal(exchanged, 0);
      state = width === 768 ? 'CANCELLED' : 'CONFIRMED';
      await page
        .getByText(width === 768 ? '已取消登录' : '连接失败，请重试', {
          exact: true,
        })
        .waitFor();
      assert.equal(exchanged, width === 768 ? 0 : 1);
      state = 'EXPIRED';
      await page.getByRole('button', { name: '刷新二维码' }).click();
      await page.getByText('二维码已过期', { exact: true }).waitFor();
      assert.equal(created, 2);
      await page
        .getByText('模拟兑换失败，请重新扫码')
        .waitFor({ state: 'hidden' });
      // 能力检查成功后取码仍可能失败，回到登录页时隐藏入口，且不弹全局错误。
      available = false;
      await page.getByRole('button', { name: '刷新二维码' }).click();
      await appLink.waitFor({ timeout: 5000 });
      assert.equal(await wechatLink.count(), 0);
      assert.equal(await page.getByText('模拟微信取码失败').count(), 0);
      assert.deepEqual(
        await page.locator('.ant-message-error').allTextContents(),
        [],
      );
      assert.deepEqual(errors, []);
      console.log(
        `Web 扫码、确认/取消、失败恢复、过期 ${width}px ${colorScheme}: passed`,
      );
      await context.close();
    }
  }
} finally {
  if (browser) await browser.close();
  try {
    process.kill(-server.pid, 'SIGTERM');
  } catch {
    /* 已退出。 */
  }
  await writeFile(path.join(output, 'server.log'), logs);
}
