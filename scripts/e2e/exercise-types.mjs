import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';

import { chromium, expect } from '@playwright/test';

const origin = process.env.EXERCISE_WEB_ORIGIN || 'http://127.0.0.1:5666';
const output = 'node_modules/.cache/exercise-types';
const prefs = `/@fs${new URL('../../packages/@core/preferences/src/index.ts', import.meta.url).pathname}`;
const path = '/record/exercise';
const groups = [
  '走跑与户外',
  '骑行与有氧',
  '球类与飞盘',
  '操课与舞蹈',
  '传统健身与舒展',
  '全身训练',
  '胸部训练',
  '背部训练',
  '肩臂训练',
  '腿臀训练',
  '腹部与核心',
  '其他运动',
].map((dictLabel, i) => ({
  id: String(9_007_199_254_741_100n + BigInt(i)),
  dictLabel,
  isEnabled: 1,
}));
const legs = groups[9].id;
const walk = groups[0].id;
const hike = '9007199254741902';
const run = '9007199254741901';
const squat = '9007199254741903';
const types = [
  ...groups,
  {
    id: run,
    parentId: walk,
    dictLabel: '跑步',
    icon: 'mdi:run',
    recentRank: 1,
  },
  {
    id: hike,
    parentId: walk,
    dictLabel: '健走',
    icon: 'svg:exercise-brisk-walk',
    extraData: '{"aliases":["快走"]}',
  },
  {
    id: squat,
    parentId: legs,
    dictLabel: '深蹲',
    icon: 'svg:exercise-squat',
    frequentRank: 1,
  },
  { id: '9007199254741904', parentId: walk, dictLabel: '旧项目', isEnabled: 0 },
  ...groups.slice(1).map((group, i) => ({
    id: String(9_007_199_254_742_000n + BigInt(i)),
    parentId: group.id,
    dictLabel: `模拟运动${i}`,
  })),
];
const rows = [run, hike, squat].map((exerciseTypeId, i) => ({
  id: String(9_007_199_254_743_000n + BigInt(i)),
  exerciseTypeId,
  exerciseCount: i + 10,
  exerciseDate: '2026-12-20',
}));
const fixtures = {
  '/auth/login': { accessToken: 'fixture-exercise-groups' },
  '/user/info': {
    id: '7',
    userId: '7',
    username: 'fixture',
    realName: '模拟用户',
    roles: ['admin'],
    homePath: path,
  },
  '/menu/all': [
    {
      name: 'Records',
      path: '/record',
      component: 'BasicLayout',
      meta: { title: '记录' },
      children: [
        {
          name: 'Exercise',
          path,
          component: '/my-hub/exercise/index',
          meta: { title: '运动记录', menuId: '1555' },
        },
      ],
    },
  ],
  '/auth/codes': ['admin'],
  '/auth/secondary-lock/menus': [],
  '/auth/wechat/web/capabilities': { enabled: false },
  '/message/unread-count': { count: 0 },
  '/message/page': { items: [], total: 0 },
  '/menu/visuals': { menus: [], cards: {} },
  '/menu/preferences': { menus: [], hiddenMenuIds: [] },
  '/exerciseRecord/types': types,
};
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
try {
  for (const width of (process.env.EXERCISE_WIDTHS || '390,820,1440')
    .split(',')
    .map(Number)) {
    for (const theme of (process.env.EXERCISE_THEMES || 'light,dark').split(
      ',',
    )) {
      const page = await browser.newPage({
        viewport: { width, height: 900 },
        colorScheme: theme,
      });
      page.setDefaultTimeout(12_000);
      const errors = [];
      const queries = [];
      const saved = [];
      const summaries = [];
      const unexpected = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.route('**/api/**', async (route) => {
        const request = route.request();
        const url = new URL(request.url());
        if (!url.pathname.startsWith('/api/')) return route.fallback();
        const key = url.pathname.slice(4);
        const ok = (data) =>
          route.fulfill({ json: { code: 0, message: null, data } });
        if (key in fixtures) return ok(fixtures[key]);
        if (key === '/exerciseRecord' && request.method() === 'POST') {
          saved.push(request.postDataJSON());
          return ok(true);
        }
        if (
          key === '/exerciseRecord/query' ||
          key === '/exerciseRecord/statistics/summary'
        ) {
          const type = url.searchParams.get('exerciseTypeId');
          const selected = rows.filter(
            (row) =>
              !type ||
              row.exerciseTypeId === type ||
              types.find((item) => item.id === row.exerciseTypeId)?.parentId ===
                type,
          );
          if (key.endsWith('/query')) {
            queries.push(type);
            return ok({ items: selected, total: selected.length });
          }
          summaries.push(type);
          return ok(selected.map((item) => ({ ...item, recordCount: 1 })));
        }
        unexpected.push(`${request.method()} ${key}`);
        return route.fulfill({
          status: 400,
          json: { code: 1, message: '未声明模拟接口' },
        });
      });
      const button = (scope, name) =>
        scope.getByRole('button', { name, exact: true });
      const modal = page.getByRole('dialog', { name: '选择运动', exact: true });
      const shot = async (label) =>
        page.screenshot({
          path: `${output}/${width}-${theme}-${label}.png`,
          animations: 'disabled',
        });
      try {
        await page.goto(`${origin}/auth/login`);
        await page
          .locator('input:not([type="password"])')
          .first()
          .fill('fixture');
        await page.locator('input[type=password]').fill('fixture-password');
        await page
          .locator('button')
          .filter({ hasText: /^登录$/ })
          .click();
        await page.waitForURL(`**${path}`);
        await page.evaluate(
          async ({ prefs, theme }) => {
            const { updatePreferences } = await import(prefs);
            updatePreferences({ theme: { mode: theme } });
          },
          { prefs, theme },
        );
        const filter = button(page, '筛选运动类型');
        await expect(page.locator('.total-amount').last()).toHaveText('3条');
        await filter.click();
        await expect(button(modal, '走跑与户外 / 旧项目')).toBeVisible();
        await button(modal, '全部走跑与户外').click();
        await expect(filter).toHaveText('走跑与户外');
        await expect(page.locator('.total-amount').last()).toHaveText('2条');
        assert.equal(queries.at(-1), walk);
        assert.equal(summaries.at(-1), walk);
        await filter.scrollIntoViewIfNeeded();
        await expect(page.locator('.ant-notification-notice')).toHaveCount(0);
        await shot('filter');
        await button(page, '每日运动量类型').click();
        await expect(button(modal, '腿臀训练')).toHaveCount(0);
        await button(modal, '走跑与户外 / 健走').click();
        await expect(button(page, '每日运动量类型')).toHaveText('健走');
        await button(page, '清除运动筛选').click();
        await expect(page.locator('.total-amount').last()).toHaveText('3条');
        await button(page, '新增').click();
        const form = page.getByRole('dialog', {
          name: '新增运动记录',
          exact: true,
        });
        const field = button(form, '选择运动类型');
        await field.click();
        await expect(button(modal, '最近 · 跑步')).toBeVisible();
        await expect(button(modal, '常用 · 深蹲')).toBeVisible();
        await expect(
          button(modal, '走跑与户外 / 健走').locator('svg'),
        ).toHaveAttribute('viewBox', '0 0 64 64');
        await expect(modal.locator('.group-tabs button')).toHaveCount(12);
        await expect(button(modal, '全部走跑与户外')).toHaveCount(0);
        await expect(button(modal, '走跑与户外 / 旧项目')).toHaveCount(0);
        await expect(modal.locator('.ant-modal')).not.toHaveClass(
          /ant-zoom-(enter|appear)/,
        );
        await shot('picker');
        assert.ok(
          await modal
            .locator('.exercise-picker')
            .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
        );
        await button(modal, '腿臀训练').click();
        await expect(button(modal, '腿臀训练 / 深蹲')).toBeVisible();
        await expect(
          button(modal, '腿臀训练 / 深蹲').locator('svg'),
        ).toHaveAttribute('viewBox', '0 0 64 64');
        await modal.getByLabel('搜索运动', { exact: true }).fill('快走');
        await expect(
          modal.getByText('走跑与户外', { exact: true }),
        ).toBeVisible();
        await button(modal, '走跑与户外 / 健走').click();
        await expect(field).toHaveText('健走');
        await form.getByRole('spinbutton').fill('22');
        await form.getByRole('button', { name: /^保\s*存$/ }).click();
        await expect(form).toHaveCount(0);
        assert.equal(saved.length, 1);
        assert.equal(saved[0].exerciseTypeId, hike);
        assert.equal(saved[0].exerciseCount, 22);
        assert.deepEqual(unexpected, []);
        assert.deepEqual(errors, []);
        console.log('PASS exercise directory', width, theme);
      } catch (error) {
        await shot('failure');
        const body = await page.locator('body').innerText();
        console.error({
          unexpected,
          errors,
          queries,
          summaries,
          saved,
          body: body.slice(-650),
        });
        throw error;
      } finally {
        await page.close();
      }
    }
  }
} finally {
  await browser.close();
}
