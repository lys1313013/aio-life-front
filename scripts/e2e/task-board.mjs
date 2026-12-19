import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';

import { chromium } from '@playwright/test';

const origin = process.env.BOARD_WEB_ORIGIN || 'http://127.0.0.1:5752';
const output = 'node_modules/.cache/task-board';
const preferencesModule = `/@fs${
  new URL('../../packages/@core/preferences/src/index.ts', import.meta.url)
    .pathname
}`;
function delayResponse() {
  let resolve;
  const promise = new Promise((release) => {
    resolve = release;
  });
  return { promise, resolve };
}
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  channel: process.env.CI ? undefined : 'chrome',
});
try {
  for (const width of [390, 768, 1440])
    for (const theme of ['light', 'dark']) {
      if (
        process.env.BOARD_CASE &&
        process.env.BOARD_CASE !== `${width}-${theme}`
      )
        continue;
      const context = await browser.newContext({
        viewport: { width, height: 1000 },
        colorScheme: theme,
      });
      const page = await context.newPage();
      const projectId = '9223372036854775807';
      const projects = ['周末露营', '阅读计划', '界面改版', '骑行训练'].map(
        (name, i) => ({
          id: i === 0 ? projectId : String(i + 1),
          name,
          icon: ['tent-tree', 'book-open', 'panels-top-left', 'heart-pulse'][i],
          coverKey: ['camping', 'reading', 'design', 'cycling'][i],
          color: ['#2c9274', '#4c82cd', '#8162d4', '#d87838'][i],
          version: 1,
          createTime: '2026-12-18 08:00:00',
          totalCount: 0,
          completedCount: 0,
        }),
      );
      const tasks = [
        '确认露营装备清单',
        '完成首页改版设计',
        '整理本月读书笔记',
        '寄出快递',
        '预订湖畔营位',
        '规划周末骑行路线',
        '准备出发前的物资与接送安排'.repeat(6),
      ].map((title, i) => {
        const p = projects[[0, 2, 1, -1, 0, 3, 0][i]];
        return {
          id: String(9_007_199_254_740_993n + BigInt(i)),
          title,
          status: i % 3,
          version: 1,
          isStarred: i % 2,
          priority: i % 3,
          plannedDate: '2026-12-19',
          startTime: '2026-12-19 10:00:00',
          dueDate: '2026-12-20',
          projectId: p?.id ?? null,
          projectName: p?.name ?? null,
          coverKey: i < 3 || i === 5 ? p?.coverKey : null,
          steps: [
            { id: '802', title: '整理材料', isCompleted: 1, sortOrder: 0 },
            { id: '803', title: '核对清单', isCompleted: 0, sortOrder: 1 },
          ],
          createTime: '2026-12-19 08:00:00',
        };
      });
      let rows = tasks;
      const errors = [];
      const unhandled = [];
      const writes = [];
      let gate = delayResponse();
      let fail = false;
      page.setDefaultTimeout(45_000);
      page.on('pageerror', (error) => errors.push(error.message));
      const fixtures = {
        '/auth/login': { accessToken: 'fixture-web-board' },
        '/user/info': {
          id: '101',
          userId: '101',
          username: 'fixture',
          roles: ['user'],
          homePath: '/task/todo',
        },
        '/auth/codes': [],
        '/menu/visuals': { menus: [], cards: {} },
        '/menu/all': [
          {
            name: 'FixtureLayout',
            path: '/fixture',
            component: 'BasicLayout',
            meta: { title: '生活' },
            children: [
              {
                name: 'TaskBoard',
                path: '/task/todo',
                component: '/task-center/todo/index',
                meta: { title: '任务', keepAlive: true },
              },
            ],
          },
        ],
        '/auth/secondary-lock/menus': [],
        '/message/unread-count': { count: 0 },
        '/message/list': [],
        '/message/page': { items: [], total: 0 },
        '/menu/preferences': { menus: [], hiddenMenuIds: [] },
        '/auth/wechat/web/capabilities': { enabled: false },
      };
      await page.route(
        (url) => url.pathname.startsWith('/api/'),
        async (route) => {
          const req = route.request();
          const url = new URL(req.url());
          const path = url.pathname.replace(/^\/api/, '');
          let data;
          if (path === '/tasks' && req.method() === 'GET') {
            assert.equal(url.searchParams.get('pageSize'), '200');
            if (gate) await gate.promise;
            if (fail)
              return route.fulfill({
                json: { code: 1, message: '模拟加载失败' },
              });
            data = { items: rows, total: rows.length };
          } else if (path === '/tasks/projects' && req.method() === 'GET')
            data = { items: projects, total: projects.length };
          else if (
            path.startsWith('/tasks') &&
            ['POST', 'PUT'].includes(req.method())
          ) {
            const body = req.postDataJSON();
            writes.push({ path, body });
            const id = path
              .split('/')
              .at(
                path.endsWith('/state') || path.endsWith('/delete') ? -2 : -1,
              );
            const record = path.includes('/projects')
              ? projects.find((p) => p.id === id)
              : tasks.find((t) => t.id === id);
            if (path.endsWith('/delete')) data = null;
            else if (record) {
              assert.equal(body.version, record.version);
              if (body.stepId) {
                const step = record.steps.find(
                  (item) => item.id === body.stepId,
                );
                step.isCompleted = body.isCompleted;
                record.version++;
              } else
                Object.assign(record, body, { version: record.version + 1 });
              data = record;
            } else {
              data = {
                ...body,
                id: path.endsWith('/projects')
                  ? '9007199254745996'
                  : '9007199254745995',
                version: 1,
                createTime: '2026-12-19 12:00:00',
              };
              if (path === '/tasks') tasks.push(data);
            }
          } else if (Object.hasOwn(fixtures, path)) data = fixtures[path];
          else {
            unhandled.push(`${req.method()} ${path}`);
            return route.fulfill({
              status: 400,
              json: { code: 1, message: 'fixture 未声明' },
            });
          }
          return route.fulfill({ json: { code: 0, message: null, data } });
        },
      );
      await page.goto(`${origin}/auth/login`);
      await page
        .locator('input:not([type="password"])')
        .first()
        .fill('fixture')
        .catch(async (error) => {
          await page.screenshot({
            path: `${output}/failure.png`,
            fullPage: true,
          });
          console.error({
            url: page.url(),
            body: await page.locator('body').innerText(),
            errors,
            unhandled,
          });
          throw error;
        });
      await page.locator('input[type="password"]').fill('fixture-password');
      await page
        .locator('button')
        .filter({ hasText: /^登录$/ })
        .click()
        .catch(async (error) => {
          console.error({
            body: await page.locator('body').innerText(),
            buttons: await page.locator('button').allTextContents(),
            errors,
            unhandled,
          });
          throw error;
        });
      try {
        const board = page.locator('.board');
        const button = (name) =>
          page.getByRole('button', { name, exact: true });
        const shot = async (name) =>
          page.screenshot({
            animations: 'disabled',
            path: `${output}/${width}-${theme}-${name}.png`,
          });
        await board.waitFor();
        await page.evaluate(
          async ({ url, mode }) => {
            const { updatePreferences } = await import(url);
            updatePreferences({ theme: { mode } });
          },
          { url: preferencesModule, mode: theme },
        );
        const waitReady = () =>
          page.waitForFunction(
            () => !document.querySelector('.board .animate-spin'),
          );
        await page.locator('[aria-label="正在加载任务"]').waitFor();
        await shot('loading');
        const { height: h } = await board.boundingBox();
        const checkHeight = async () => {
          const { height } = await board.boundingBox();
          assert.equal(height, h);
        };

        gate.resolve();
        gate = null;
        const card = page.locator('.task-card').first();
        await card.waitFor();
        await page
          .locator('.art img')
          .first()
          .evaluate((el) => el.decode());
        await shot('list');
        await checkHeight();
        assert.equal(
          await board.evaluate((el) => el.scrollWidth - el.clientWidth),
          0,
        );
        await page.locator('.chip').first().click();
        await page.locator('.banner').waitFor();
        await shot('project');
        await button('编辑项目').click();
        await page.locator('input[aria-label="项目名称"]').waitFor();
        await button('旅行户外').waitFor();
        assert.equal(await button('露营').getAttribute('aria-pressed'), 'true');
        await button('兴趣爱好').click();
        await button('摄影').click();
        await shot('project-editor');
        await page.locator('input[aria-label="项目名称"]').fill('新的露营');
        await button('保存修改').click();
        await page
          .locator('.headline')
          .filter({ hasText: '新的露营' })
          .waitFor();
        assert.equal(writes.at(-1).body.coverKey, 'photography');
        await button('返回全部任务').click();
        await page.locator('.name').first().click();
        const titleLabel = page
          .locator('label')
          .filter({ hasText: /^\*\s*任务名称$/ });
        const titleInput = titleLabel.getByRole('textbox', {
          name: '任务名称',
        });
        const checkRequiredTitle = async () => {
          await titleLabel
            .locator('[aria-hidden="true"]')
            .filter({ hasText: /^\*$/ })
            .waitFor({ state: 'visible' });
          await titleInput.waitFor();
          assert.equal(await titleInput.getAttribute('aria-required'), 'true');
        };
        await checkRequiredTitle();
        await shot('task-name');
        await button('随机封面').click();
        assert.equal(await button('定位封面露营').count(), 0);
        await button('纯色').click();
        await button('松石').click();
        await button('定位封面松石').waitFor();
        await button('无封面').click();
        await button('渐变').click();
        await button('极光').click();
        await button('极光').scrollIntoViewIfNeeded();
        await shot('task-editor');
        await titleInput.fill('编辑后的任务');
        await button('保存修改').click();
        await page
          .locator('.name')
          .filter({ hasText: '编辑后的任务' })
          .waitFor();
        assert.equal(writes.at(-1).body.steps[0].id, '802');
        assert.equal(writes.at(-1).body.coverKey, 'gradient-polar');
        await card.getByRole('button', { name: '查看步骤' }).click();
        await card.locator('.step').first().click();
        await card.locator('.step[aria-pressed=false]').first().waitFor();
        await button('添加任务').first().click();
        await checkRequiredTitle();
        await titleInput.fill('新增独立任务');
        await page
          .getByRole('dialog')
          .getByRole('button', { name: '添加任务' })
          .click();
        await page
          .locator('.name')
          .filter({ hasText: '新增独立任务' })
          .waitFor();
        assert.equal(writes.at(-1).body.projectId, null);
        await button('新建项目').click();
        await page.locator('input[aria-label="项目名称"]').fill('收纳计划');
        await button('创建项目').click();
        await page
          .locator('.headline')
          .filter({ hasText: '收纳计划' })
          .waitFor();
        await button('删除项目').click();
        await page
          .locator('.ant-popconfirm .ant-popconfirm-buttons button')
          .last()
          .click();
        await page.locator('.projects').waitFor();
        assert.equal(await page.locator('.chip').count(), 4);
        await button('搜索任务').click();
        await page.locator('input[aria-label="搜索"]').fill('检查材料');
        await page.locator('.task-card').first().waitFor({ state: 'detached' });
        assert.equal(await page.locator('.task-card').count(), 0);
        await button('搜索任务').click();
        if (width === 1440) {
          const drag = page.locator('.task-card').first();
          const target = page.locator('[data-lane="1"] .lane-head');
          await drag.dragTo(target);
          await page
            .locator('[data-lane="1"] .name')
            .filter({ hasText: '新增独立任务' })
            .waitFor();
        }
        await button('查看独立任务').click();
        await page
          .locator('.name')
          .filter({ hasText: '新增独立任务' })
          .waitFor();
        await button('返回全部任务').click();
        gate = delayResponse();
        await button('刷新任务').click();
        await page.locator('.board .animate-spin').waitFor();
        assert.equal(await card.isVisible(), true);
        await checkHeight();

        fail = true;
        gate.resolve();
        gate = null;
        await button('重新加载任务').waitFor();
        assert.equal(await card.isVisible(), true);
        rows = tasks.slice(0, 1);
        fail = false;
        await button('重新加载任务').click();
        await waitReady();
        await page.waitForFunction(
          () => document.querySelectorAll('.task-card').length === 1,
        );
        rows = [];
        await button('刷新任务').click();
        await page.waitForFunction(
          () => document.querySelectorAll('.task-card').length === 0,
        );
        await shot('empty');
        assert.deepEqual(unhandled, []);
        assert.deepEqual(errors, []);
        console.log('PASS', width, theme);
      } catch (error) {
        await page.screenshot({ path: `${output}/failure.png` });
        const doc = await page.locator('body').innerText();
        console.error({ unhandled, errors, text: doc.slice(-650) });
        throw error;
      }
      await context.close();
    }
} finally {
  await browser.close();
}
