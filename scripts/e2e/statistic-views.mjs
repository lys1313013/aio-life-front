import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';

import { chromium, expect } from '@playwright/test';

const origin = process.env.GOAL_WEB_ORIGIN || 'http://127.0.0.1:5689';
const out = 'node_modules/.cache/statistic-views';
await mkdir(out, { recursive: true });
const pref = `/@fs${
  new URL('../../packages/@core/preferences/src/index.ts', import.meta.url)
    .pathname
}`;
const source = {
  code: 'exercise_record',
  name: '运动',
  dates: [{ code: 'exerciseDate', name: '运动日期' }],
  relations: [{ code: 'exerciseType', name: '运动类型 · 用户字典' }],
  fields: [
    {
      code: 'records',
      name: '记录数',
      unit: '条',
      kind: 'id',
      filterable: false,
      relation: '',
      dictionary: '',
      functions: ['count'],
      options: [],
    },
    {
      code: 'quantity',
      name: '运动数量',
      unit: '个',
      kind: 'number',
      filterable: true,
      relation: '',
      dictionary: '',
      functions: ['sum', 'max'],
      options: [],
    },
    {
      code: 'exerciseType',
      name: '运动类型',
      unit: '',
      kind: 'dictionary',
      filterable: true,
      relation: 'exerciseType',
      dictionary: 'exercise_type',
      functions: ['distinct'],
      options: [],
    },
  ],
};
const browser = await chromium.launch();
try {
  for (const width of (process.env.GOAL_WIDTHS || '1440,768,390')
    .split(',')
    .map(Number)) {
    for (const theme of (process.env.GOAL_THEMES || 'light,dark').split(',')) {
      const context = await browser.newContext({
        viewport: { width, height: 960 },
        colorScheme: theme,
      });
      const page = await context.newPage();
      page.setDefaultTimeout(12_000);
      const errors = [];
      const unhandled = [];
      const rows = [];
      const goals = [];
      const fixtures = {
        '/auth/login': { accessToken: 'fixture-admin' },
        '/user/info': {
          id: '7',
          userId: '7',
          username: 'fixture',
          realName: '模拟管理员',
          roles: ['admin'],
          homePath: '/query/views',
        },
        '/auth/codes': ['admin'],
        '/auth/secondary-lock/menus': [],
        '/message/unread-count': { count: 0 },
        '/message/page': { items: [], total: 0 },
        '/menu/visuals': { menus: [], cards: {} },
        '/menu/preferences': { menus: [], hiddenMenuIds: [] },
        '/auth/wechat/web/capabilities': { enabled: false },
        '/menu/all': [
          {
            name: 'Fixture',
            path: '/fixture',
            component: 'BasicLayout',
            meta: { title: '模拟菜单' },
            children: [
              {
                name: 'StatisticViews',
                path: '/query/views',
                component: '/data-query/views/index',
                meta: {
                  title: '统计视图',
                  authority: ['admin'],
                  menuId: '2308',
                },
              },
              {
                name: 'TaskCenterGoal',
                path: '/task/goal',
                component: '/task-center/goal/index',
                meta: { title: '目标', menuId: '55' },
              },
            ],
          },
        ],
        '/statistics/admin/sources': [source],
        '/exerciseRecord/types': [
          { id: '9007199254740993122', dictLabel: '胸部训练', isEnabled: 1 },
          {
            id: '9007199254740993123',
            parentId: '9007199254740993122',
            dictLabel: '模拟俯卧撑',
            isEnabled: 1,
          },
        ],
        '/statistics/views/fitness/options': [
          { code: '9007199254740993122', name: '胸部训练' },
          {
            code: '9007199254740993123',
            name: '胸部训练 / 模拟俯卧撑',
            parentId: '9007199254740993122',
          },
        ],
      };
      const shot = async (name) =>
        page.screenshot({
          path: `${out}/${width}-${theme}-${name}.png`,
          fullPage: true,
          animations: 'disabled',
        });
      page.on('pageerror', (e) => errors.push(e.message));
      await page.route(
        (url) => url.pathname.startsWith('/api/'),
        async (route) => {
          const req = route.request();
          const url = new URL(req.url());
          const path = url.pathname.slice(4);
          const key = `${req.method()} ${path}`;
          let data;
          if (Object.hasOwn(fixtures, path)) data = fixtures[path];
          else
            switch (key) {
              case 'GET /goals': {
                data = goals;
                break;
              }
              case 'GET /statistics/admin/views': {
                data = rows;
                break;
              }
              case 'GET /statistics/views': {
                data = rows
                  .filter((r) => r.published)
                  .map((r) => ({ ...r.definition, dateName: '运动日期' }));
                break;
              }
              case 'POST /goals/progress/preview': {
                const body = req.postDataJSON();
                assert.equal(body.progressMode, 'view');
                assert.equal(body.targetOperator, 'gt');
                assert.equal(body.targetValue, 60);
                assert.equal(body.startDate, '2026-01-01 00:00:00');
                assert.equal(body.endDate, '2026-12-31 23:59:59');
                assert.equal(body.viewMeasure.view, 'fitness');
                assert.equal(body.viewMeasure.field, 'quantity');
                assert.equal(
                  body.viewMeasure.filters[0].value,
                  '9007199254740993123',
                );
                assert.equal(body.progressQuery, undefined);
                data = {
                  currentValue: 60,
                  progressPercent: 99,
                  achieved: false,
                  variables: {},
                };
                break;
              }
              case 'POST /goals/progress/refresh': {
                data = goals.filter((g) =>
                  req.postDataJSON().ids.includes(g.id),
                );
                break;
              }
              case 'POST /statistics/admin/preview': {
                const { definition, query } = req.postDataJSON();
                assert.deepEqual(definition.filters, []);
                assert.deepEqual(query.measure.filters, [
                  {
                    field: 'exerciseType',
                    operator: 'eq',
                    value: '9007199254740993123',
                  },
                ]);
                data = { value: 42, days: [{ date: '2026-12-01', value: 42 }] };
                break;
              }
              case 'POST /statistics/admin/views': {
                const definition = req.postDataJSON();
                definition.fields = definition.fields.map((field) => ({
                  ...source.fields.find((f) => f.code === field.code),
                  ...field,
                }));
                data = {
                  id: '9007199254740993124',
                  revision: 1,
                  published: false,
                  changed: true,
                  definition,
                };
                rows.push(data);

                break;
              }
              case 'POST /statistics/admin/views/9007199254740993124/publish': {
                data = Object.assign(rows[0], {
                  revision: 2,
                  published: true,
                  changed: false,
                });

                break;
              }
              case 'PUT /goals': {
                const patch = req.postDataJSON();
                assert.deepEqual(patch, {
                  id: '9007199254740993150',
                  progressMode: 'view',
                  viewMeasure: {
                    view: 'fitness',
                    field: 'quantity',
                    function: 'sum',
                    filters: [
                      {
                        field: 'exerciseType',
                        operator: 'eq',
                        value: '9007199254740993123',
                      },
                    ],
                  },
                });
                data = Object.assign(goals[1], patch, {
                  currentValue: 60,
                  progressCheckedAt: '2026-12-23 11:00:00',
                });
                delete data.progressQuery;
                delete data.progressValuePath;
                break;
              }
              default: {
                if (
                  ['POST /goals', 'POST /goals/period/preview', 'POST /goals/9007199254740993125/period/preview'].includes(key)
                ) {
                  data = {
                    ...req.postDataJSON(),
                    id: '9007199254740993125',
                    currentValue: 2,
                    conditionNames: ['模拟健身 · 运动数量'],
                    conditionUnits: ['个'],
                    periodValues: [140],
                    todayValues: [30],
                    eligibleDays: 7,
                    achievedDays: 2,
                    cycleState: 'active',
                    periodStart: '2026-12-21',
                    periodEnd: '2026-12-27',
                    progressCheckedAt: '2026-12-23 10:00:00',
                  };
                  if (path === '/goals') goals.push(data);
                } else if (key === 'GET /goals/9007199254740993125/period') {
                  data = {
                    ...goals[0],
                    periodDays: [
                      { date: '2026-12-21', values: [50], achieved: true },
                      { date: '2026-12-22', values: [60], achieved: true },
                      { date: '2026-12-23', values: [30], achieved: false },
                    ],
                  };
                } else {
                  unhandled.push(key);
                  return route.fulfill({
                    status: 400,
                    json: { code: 1, message: '未声明的模拟请求' },
                  });
                }
              }
            }
          return route.fulfill({ json: { code: 0, message: null, data } });
        },
      );
      async function choose(label, text) {
        const control = page.locator(
          `.ant-select[aria-label="${
            label
          }"]:visible, .ant-select:has([aria-label="${label}"]):visible`,
        );
        await control.locator('.ant-select-selector').click();
        const box = control.locator('[role="combobox"]');
        await expect(box).toHaveAttribute('aria-expanded', 'true');
        const id = await box.getAttribute('aria-controls');
        const popup = page
          .locator('.ant-select-dropdown:visible')
          .filter({ has: page.locator(`[id="${id}"]`) });
        await popup
          .locator('.ant-select-item-option')
          .filter({ hasText: new RegExp(`^${text}$`) })
          .click();
        await expect(control.locator('[role="combobox"]')).toHaveAttribute(
          'aria-expanded',
          'false',
        );
      }
      const button = (name) =>
        page.getByRole('button', {
          name: new RegExp(`^${[...name].join(' *')}$`),
        });
      try {
        await page.goto(`${origin}/auth/login`);
        await page
          .locator('input:not([type=password])')
          .first()
          .fill('fixture');
        await page.locator('input[type=password]').fill('fixture-password');
        await page
          .locator('button')
          .filter({ hasText: /^登录$/ })
          .click();
        await page.waitForURL('**/query/views');
        await page.evaluate(
          async ({ url, mode }) => {
            const { updatePreferences } = await import(url);
            updatePreferences({ theme: { mode } });
          },
          { url: pref, mode: theme },
        );
        await expect(page.getByText('登录成功', { exact: true })).toBeHidden({
          timeout: 12_000,
        });
        await expect(page.locator('.ant-notification-notice')).toHaveCount(0);
        await button('新增').click();
        await page.getByLabel('名称', { exact: true }).fill('模拟健身');
        await page.getByLabel('标识符', { exact: true }).fill('fitness');
        await choose('主表', '运动 · exercise_record');
        await page.getByText('运动类型 · 用户字典', { exact: true }).click();
        await page.getByLabel('运动类型显示名称').fill('训练项目');
        await choose('预览字段', '运动数量');
        await button('预览运动项目').click();
        await button('胸部训练 / 模拟俯卧撑').click();
        await expect(button('预览运动项目')).toHaveText('模拟俯卧撑');
        await button('预览').click();
        await expect(
          page.getByRole('status').filter({ hasText: '42' }),
        ).toBeVisible();
        await page
          .getByRole('heading', { name: '统计视图' })
          .scrollIntoViewIfNeeded();
        await shot('preview');
        await button('保存草稿').click();
        await expect(page.getByText('草稿', { exact: true })).toBeVisible();
        assert.deepEqual(rows[0].definition.relations, ['exerciseType']);
        await button('发布').click();
        await page
          .locator('.ant-popconfirm')
          .getByRole('button', { name: /发 *布/ })
          .click();
        await expect(page.getByText('已发布', { exact: true })).toBeVisible();
        await shot('list');
        await page.goto(`${origin}/task/goal`);
        await button('新增').click();
        await page
          .locator('.ant-modal:visible input')
          .first()
          .fill('模拟每周目标');
        await page.getByLabel('周期目标', { exact: true }).click();
        await choose('目标类型', '周');
        await button('自动统计').click();
        await expect(button('自动统计')).toHaveAttribute(
          'aria-pressed',
          'true',
        );
        await choose('达标要求', '达标天数');
        await choose('数据源 1', '模拟健身');
        await choose('统计字段 1', '运动数量');
        await button('添加筛选').click();
        await choose('筛选字段 1', '训练项目');
        await button('筛选值 1').click();
        await button('胸部训练 / 模拟俯卧撑').click();
        await expect(button('筛选值 1')).toHaveText('模拟俯卧撑');
        await page.getByLabel('单项要求 1', { exact: true }).fill('50');
        await page.getByLabel('本期要求', { exact: true }).fill('3');
        await button('手动记录').click();
        await expect(page.getByLabel('数据源 1', { exact: true })).toHaveCount(
          0,
        );
        await button('自动统计').click();
        await expect(
          page.getByLabel('单项要求 1', { exact: true }),
        ).toHaveAttribute('aria-valuenow', '50');
        await expect(page.locator('.ant-modal:visible')).toContainText(
          '模拟俯卧撑',
        );
        await choose('达标要求', '达标比例');
        await choose('达标要求', '达标天数');
        await expect(page.getByLabel('本期要求', { exact: true })).toHaveValue(
          '3',
        );
        await button('预览本期').click();
        await expect(
          page.getByRole('status').filter({ hasText: '2 / 3 天' }),
        ).toBeVisible();
        await shot('goal');
        await page
          .locator('.ant-modal:visible .ant-btn-primary')
          .last()
          .click();
        await expect(
          page.getByText('模拟每周目标', { exact: true }),
        ).toBeVisible();
        assert.equal(goals.length, 1);
        assert.equal(goals[0].targetValue, 3);
        assert.equal(goals[0].type, 2);
        assert.deepEqual(goals[0].cycleRule.conditions[0].measure, {
          view: 'fitness',
          field: 'quantity',
          function: 'sum',
          filters: [
            {
              field: 'exerciseType',
              operator: 'eq',
              value: '9007199254740993123',
            },
          ],
        });
        await page.getByText('模拟每周目标', { exact: true }).click();
        const edited = page.waitForResponse((response) =>
          response.url().endsWith('/goals/9007199254740993125/period/preview'),
        );
        await button('预览本期').click();
        await edited;
        await expect(page.getByRole('status').filter({ hasText: '2 / 3 天' })).toBeVisible();
        await button('查看周期与记录').click();
        await expect(
          page.getByText('2026-12-21', { exact: true }),
        ).toBeVisible();
        await shot('period');
        goals.push({
          id: '9007199254740993150',
          title: '模拟年度目标',
          type: 6,
          status: 'in_progress',
          isPinned: 1,
          startDate: '2026-01-01 00:00:00',
          endDate: '2026-12-31 23:59:59',
          targetValue: 60,
          targetOperator: 'gt',
          progressMode: 'graphql',
          progressQuery: 'query Original { progress { count } }',
          progressValuePath: 'progress.count',
        });
        await page.reload();
        await page.getByText('模拟年度目标', { exact: true }).click();
        await expect(
          page.getByLabel('周期目标', { exact: true }),
        ).toHaveAttribute('aria-checked', 'false');
        await button('自动统计').click();
        await choose('数据源 1', '模拟健身');
        await choose('统计字段 1', '运动数量');
        await button('添加筛选').click();
        await choose('筛选字段 1', '训练项目');
        await button('筛选值 1').click();
        await expect(button('全部胸部训练')).toHaveCount(0);
        await button('胸部训练 / 模拟俯卧撑').click();
        await button('执行预览').click();
        await expect(
          page.getByText('当前值 60 · 99% · 未达标', { exact: true }),
        ).toBeVisible();
        await shot('single');
        await page
          .locator('.ant-modal:visible .ant-btn-primary')
          .last()
          .click();
        await expect(
          page.locator('.apple-card').filter({ hasText: '模拟年度目标' }),
        ).toContainText('99%');
        await page.getByText('模拟年度目标', { exact: true }).click();
        await expect(button('自动统计')).toHaveAttribute(
          'aria-pressed',
          'true',
        );
        await expect(page.locator('.ant-modal:visible')).toContainText(
          '模拟健身',
        );
        assert.deepEqual(unhandled, []);
        assert.deepEqual(errors, []);
        console.log('PASS statistic views', width, theme);
      } catch (error) {
        await shot('failure');
        const body = await page.locator('body').innerText();
        console.error(body.slice(-1300), errors, unhandled);
        throw error;
      } finally {
        await context.close();
      }
    }
  }
} finally {
  await browser.close();
}
