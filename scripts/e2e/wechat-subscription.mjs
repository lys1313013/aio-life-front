import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';

// 真实 Web 页面 + 隔离接口数据；不请求或修改真实用户通知配置。
import { chromium, expect } from '@playwright/test';

const origin = process.env.WECHAT_WEB_ORIGIN || 'http://127.0.0.1:5666';
const output = 'node_modules/.cache/wechat-subscription';
const preferencesModule = `/@fs${
  new URL('../../packages/@core/preferences/src/index.ts', import.meta.url)
    .pathname
}`;
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  channel: process.env.CI ? undefined : 'chrome',
});
try {
  const page = await browser.newPage();
  const errors = [];
  const writes = [];
  let bound = false;
  let enabled = false;
  const cards = ['今日阅读', '今日运动', '扇贝单词', '多邻国', 'GitHub', '每日一题'].map((title, i) => ({
    title, cardKey: 'overview.' + ['read', 'exercise', 'shanbay', 'duolingo', 'github', 'leetcode'][i], isEnabled: 0,
  }));
  let rejectRead = true;
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  const preferences = [
    {
      bizType: 'HOME_CARD_REMINDER',
      description: '首页卡片提醒',
      visible: true,
      channels: [
        { channel: 'STATION', isEnabled: 1 },
        { channel: 'EMAIL', isEnabled: 1 },
        { channel: 'FEISHU', isEnabled: 1 },
        { channel: 'WECHAT_MINI', isEnabled: 0 },
      ],
    },
    ...['新反馈通知', '反馈回复通知'].map((description, i) => ({
      bizType: i ? 'FEEDBACK_REPLY' : 'FEEDBACK_ADMIN', description, visible: true,
      channels: ['STATION','EMAIL','FEISHU'].map(channel => ({channel, isEnabled: 1})),
    })),
  ];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route(`${origin}/api/**`, async (route) => {
    const path = new URL(route.request().url()).pathname.replace(/^\/api/, '');
    let data = [];
    if (path === '/auth/login') data = { accessToken: 'wechat-web-fixture' };
    if (path === '/user/info')
      data = {
        id: '9223372036854775807',
        userId: '9223372036854775807',
        username: 'fixture',
        realName: '通知测试用户',
        roles: ['user'],
        homePath: '/profile?tab=notice',
      };
    if (path === '/menu/all')
      data = [
        {
          name: 'FixtureLayout',
          path: '/fixture',
          component: 'BasicLayout',
          meta: { title: '生活' },
          children: [
            {
              name: 'Profile',
              path: '/profile',
              component: '/_core/profile/index',
              meta: { title: '个人中心' },
            },
          ],
        },
      ];
    if (path === '/auth/wechat/web/capabilities') data = { enabled: false };
    if (path === '/menu/preferences') data = { menus: [], hiddenMenuIds: [] };
    if (path === '/message/unread-count') data = { count: 0 };
    if (path === '/notification/channels/feishu')
      data = { configured: false, enabled: false, bound: false };
    if (path === '/notification/channels/wechat-mini')
      data = {
        enabled,
        bound,
        bizType: 'HOME_CARD_REMINDER',
        templateId: enabled ? 'fixture-template' : null,
      };
    if (path === '/notification/home-cards') data = cards;
    if (path.startsWith('/notification/home-cards/')) {
      const card = cards.find(item => path.endsWith('/' + item.cardKey));
      const body = route.request().postDataJSON();
      writes.push({ path, body });
      if (card === cards[0] && rejectRead) {
        await gate;
        rejectRead = false;
        return route.fulfill({ json: { code: 1, message: '模拟保存失败' } });
      }
      card.isEnabled = body.isEnabled;
      data = card;
    }
    if (path === '/notification/preferences') {
      if (route.request().method() === 'PUT')
        writes.push(route.request().postDataJSON());
      data = preferences;
    }
    await route.fulfill({ json: { code: 0, data } });
  });
  await page.goto(`${origin}/auth/login`);
  await page.locator('input:not([type="password"])').first().fill('fixture');
  await page.locator('input[type="password"]').fill('fixture-password');
  await page
    .locator('button')
    .filter({ hasText: /^登录$/ })
    .click();
  await page.getByText('暂未开通订阅消息', { exact: true }).waitFor();
  const wechat = page.getByRole('switch', {
    name: '首页卡片提醒微信',
    exact: true,
  });
  assert.equal(await wechat.isDisabled(), true);
  enabled = true;
  await page.reload();
  await page
    .getByText('请先通过微信登录绑定当前账号', { exact: true })
    .waitFor();
  assert.equal(await wechat.isDisabled(), true);
  bound = true;
  await page.reload();
  await page.getByText('请在微信小程序内订阅', { exact: true }).waitFor();
  assert.equal(await wechat.isDisabled(), false);
  for (const width of [390, 820, 1440])
    for (const dark of [false, true]) {
      await page.setViewportSize({ width, height: 1000 });
      await page.evaluate(
        async ({ module, dark }) => {
          const { updatePreferences } = await import(module);
          updatePreferences({ theme: { mode: dark ? 'dark' : 'light' } });
        },
        { module: preferencesModule, dark },
      );
      await page.locator('.ant-spin-spinning').waitFor({ state: 'hidden' });
      await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.allSettled(document.getAnimations().filter(animation =>
          animation.effect?.getComputedTiming().iterations !== Infinity).map(animation => animation.finished));
      });
      await page.screenshot({
        animations: 'disabled',
        path: `${output}/web-${width}-${dark ? 'dark' : 'light'}.png`,
        fullPage: true,
      });
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        true,
      );
    }
  const read = page.getByRole('switch', { name: '今日阅读未完成提醒' });
  const exercise = page.getByRole('switch', { name: '今日运动未完成提醒' });
  await expect(read).not.toBeChecked();
  await read.click();
  await expect(read).toBeChecked();
  await read.click();
  await exercise.click();
  await expect(exercise).toBeChecked();
  await expect.poll(() => writes.length).toBe(2);
  release();
  await expect(read).not.toBeChecked();
  await expect(exercise).toBeChecked();
  await read.click();
  await expect.poll(() => cards[0].isEnabled).toBe(1);
  await wechat.click();
  await expect.poll(() => writes.length).toBe(4);
  assert.deepEqual(writes, [
    { path: '/notification/home-cards/overview.read', body: { isEnabled: 1 } },
    { path: '/notification/home-cards/overview.exercise', body: { isEnabled: 1 } },
    { path: '/notification/home-cards/overview.read', body: { isEnabled: 1 } },
    { items: [{ bizType: 'HOME_CARD_REMINDER', channel: 'WECHAT_MINI', isEnabled: 1 }] },
  ]);
  await page.reload();
  await expect(read).toBeChecked();
  await expect(exercise).toBeChecked();
  assert.deepEqual(errors, []);
  console.log('PASS: Web 微信渠道三种状态、通知偏好保存、三类视口与深浅主题');
} finally {
  await browser.close();
}
