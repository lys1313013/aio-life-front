import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';

import { chromium, expect } from '@playwright/test';

const origin = process.env.TIME_WEB_ORIGIN || 'http://127.0.0.1:5666';
const output = 'node_modules/.cache/time-exercise-groups';
const preferencesModule = `/@fs${new URL('../../packages/@core/preferences/src/index.ts', import.meta.url).pathname}`;
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
try {
  const widths = process.env.TIME_TEST_WIDTH
    ? [Number(process.env.TIME_TEST_WIDTH)]
    : [390, 820, 1440];
  for (const width of widths) {
    for (const dark of [false, true]) {
      const context = await browser.newContext({
        viewport: { width, height: 1000 },
      });
      await context.addInitScript(() =>
        localStorage.setItem('time-tracker-view-mode', 'card'),
      );
      const page = await context.newPage();
      const errors = [];
      const unexpected = [];
      page.on('pageerror', (error) => errors.push(error.message));
      const recordId = '9007199254740993';
      const pushupId = '9007199254741001';
      const squatId = '9007199254741002';
      const longId = '9007199254741003';
      const longName = '很长的运动项目名称用于检查横向滚动和弹窗排版';
      const initialExercises = [
        {
          id: '9007199254741011',
          exerciseTypeId: pushupId,
          exerciseCount: 12,
          description: '保留组备注',
        },
        { id: '9007199254741012', exerciseTypeId: squatId, exerciseCount: 20 },
        { id: '9007199254741013', exerciseTypeId: pushupId, exerciseCount: 12 },
        { id: '9007199254741014', exerciseTypeId: pushupId, exerciseCount: 12 },
        { id: '9007199254741015', exerciseTypeId: longId, exerciseCount: 0 },
      ];
      const detail = {
        id: recordId,
        categoryId: 'sports',
        date: '2026-11-12',
        startMinute: 1143,
        endMinute: 1151,
        title: '模拟运动记录',
        description: '保留记录备注',
        durationMinutes: 9,
        isManual: 1,
        exerciseVersion: 'opened',
        exercises: structuredClone(initialExercises),
      };
      let saved;
      const dayReads = [];
      let trendReads = 0;
      let categoryReads = 0;
      let releaseCategories;
      const categoryGate = new Promise((resolve) => {
        releaseCategories = resolve;
      });
      const fixtures = {
        '/auth/login': { accessToken: 'fixture-time-exercises' },
        '/user/info': {
          id: '7',
          userId: '7',
          username: 'fixture',
          realName: '模拟用户',
          roles: ['admin'],
          homePath: '/time/time-tracker',
        },
        '/auth/codes': ['admin'],
        '/menu/all': [
          {
            name: 'TimeManagement',
            path: '/time-management',
            component: 'BasicLayout',
            meta: { title: '时间' },
            children: [
              {
                name: 'TimeTracker',
                path: '/time/time-tracker',
                component: '/time/time-tracker/index',
                meta: { title: '时迹', menuId: 'time-menu' },
              },
            ],
          },
        ],
        '/auth/secondary-lock/menus': [],
        '/message/unread-count': { count: 0 },
        '/message/page': { items: [], total: 0 },
        '/menu/visuals': { menus: [], cards: {} },
        '/menu/preferences': { menus: [], hiddenMenuIds: [] },
        '/auth/wechat/web/capabilities': { enabled: false },
        '/timeTrackerCategory/all': [
          {
            id: 'sports',
            name: '运动',
            icon: 'lucide:dumbbell',
            color: '#ff681f',
            parentId: '0',
            isEnabled: 1,
            isTrackTime: 1,
            timeType: 2,
          },
        ],
        '/timeRecord/relateTypes': [],
        '/exerciseRecord/types': [
          { id: '9007199254742001', dictLabel: '胸部训练' },
          { id: '9007199254742002', dictLabel: '腿臀训练' },
          { id: '9007199254742003', dictLabel: '传统健身与舒展' },
          {
            id: '9007199254742004',
            parentId: '9007199254742003',
            dictLabel: '停用项目',
            isEnabled: 0,
          },
          {
            id: pushupId,
            parentId: '9007199254742001',
            recentRank: 1,
            dictLabel: '俯卧撑',
            icon: 'lucide:dumbbell',
            color: '#1890ff',
          },
          {
            id: squatId,
            parentId: '9007199254742002',
            frequentRank: 1,
            dictLabel: '深蹲',
            icon: 'lucide:dumbbell',
            color: '#18a058',
          },
          {
            id: '9007199254741004',
            parentId: '9007199254742003',
            dictLabel: '瑜伽',
            extraData: '{"measureInMinutes":true,"aliases":["Yoga"]}',
          },
          {
            id: longId,
            parentId: '9007199254742001',
            dictLabel: longName,
            icon: 'lucide:dumbbell',
            color: '#9856d9',
          },
        ],
      };
      await page.route('**/api/**', async (route) => {
        const request = route.request();
        const pathname = new URL(request.url()).pathname;
        if (!pathname.startsWith('/api/')) return route.fallback();
        const path = pathname.replace(/^\/api/, '');
        const ok = (data) =>
          route.fulfill({ json: { code: 0, message: null, data } });
        const currentDetail = () => ({ ...detail, ...saved });
        if (path === '/timeTrackerCategory/all') {
          categoryReads++;
          await categoryGate;
          return ok(fixtures[path]);
        }
        if (path === `/timeRecord/${recordId}`) {
          if (request.method() === 'PUT') {
            saved = request.postDataJSON();
            return ok(null);
          }
          return ok(currentDetail());
        }
        if (
          path === '/timeRecord/query' ||
          path === '/timeRecord/queryByDateRange'
        ) {
          if (path === '/timeRecord/query') {
            dayReads.push(new URL(request.url()).searchParams.get('date'));
          } else trendReads++;
          const { description: _description, ...row } = currentDetail();
          return ok([row]);
        }
        if (path in fixtures) return ok(fixtures[path]);
        unexpected.push(`${request.method()} ${path}`);
        return route.fulfill({
          status: 500,
          json: { code: 1, message: `未声明模拟接口 ${path}` },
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
      await page.waitForURL('**/time/time-tracker');
      try {
        await expect.poll(() => categoryReads).toBe(1);
        await expect.poll(() => dayReads.length).toBe(2);
        assert.equal(new Set(dayReads).size, 2, '当日和前一日各读一次');
        await expect.poll(() => trendReads).toBe(1);
      } finally {
        releaseCategories();
      }
      await page.evaluate(
        async ({ module, dark }) => {
          const { updatePreferences } = await import(module);
          updatePreferences({ theme: { mode: dark ? 'dark' : 'light' } });
        },
        { module: preferencesModule, dark },
      );
      await page
        .locator('.time-card')
        .filter({ hasText: '模拟运动记录' })
        .click();
      const main = page.getByRole('dialog', { name: '时迹录入', exact: true });
      await expect(main.locator('[aria-label="记录备注"]')).toHaveValue(
        detail.description,
      );
      assert.equal(categoryReads, 1, '编辑时使用当前页面的分类');
      assert.equal(trendReads, 1, '日列表就绪后不重复读取趋势');
      const editor = page.getByRole('dialog', {
        name: '编辑运动组',
        exact: true,
      });
      const selector = page.getByRole('dialog', {
        name: '选择运动',
        exact: true,
      });
      const tab = (name) => main.getByRole('button', { name, exact: true });
      const countInput = editor.getByRole('spinbutton', { name: '本组数量' });
      const deleteGroup = async (button) => {
        await button.click();
        await editor
          .getByRole('button', { name: '删除本组', exact: true })
          .click();
        await expect(editor).toHaveCount(0);
      };
      const saveGroup = () =>
        editor.getByRole('button', { name: /^保\s*存$/ }).click();
      const cancelGroup = () =>
        editor.getByRole('button', { name: /^取\s*消$/ }).click();
      const snapshot = async (name) => {
        const section = main.locator('.exercise-section');
        assert.ok(
          await section.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
          '运动区不应横向溢出',
        );
        await expect(main.locator('.ant-modal')).not.toHaveClass(
          /ant-zoom-(enter|appear)/,
        );
        await main.locator('.ant-modal-content').screenshot({
          animations: 'disabled',
          path: `${output}/${width}-${dark ? 'dark' : 'light'}-${name}.png`,
        });
      };
      await expect(main.locator('.app-modal-body')).toHaveAttribute(
        'aria-busy',
        'false',
      );
      await expect(tab('俯卧撑，3组，合计36')).toHaveAttribute(
        'aria-pressed',
        'true',
      );
      await expect(main.locator('.exercise-set-value')).toHaveText([
        '12',
        '12',
        '12',
      ]);
      await snapshot('groups');
      await tab('深蹲，1组，合计20').click();
      await expect(main.locator('.exercise-set-value')).toHaveText(['20']);
      await snapshot('single');
      await tab(`${longName}，1组，合计0`).click();
      await snapshot('long');
      await tab('俯卧撑，3组，合计36').click();
      await main
        .getByRole('button', { name: '俯卧撑第1组，数量12，编辑', exact: true })
        .click();
      await countInput.fill('18');
      await expect(
        editor.getByRole('button', { name: '修改运动类型', exact: true }),
      ).toHaveCSS('border-top-width', '1px');
      await expect(editor.locator('.ant-modal')).not.toHaveClass(
        /ant-zoom-(enter|appear)/,
      );
      await editor.locator('.ant-modal-content').screenshot({
        animations: 'disabled',
        path: `${output}/${width}-${dark ? 'dark' : 'light'}-set-editor.png`,
      });
      await cancelGroup();
      await expect(tab('俯卧撑，3组，合计36')).toBeVisible();
      await main
        .getByRole('button', { name: '俯卧撑第1组，数量12，编辑', exact: true })
        .click();
      await countInput.fill('18');
      await countInput.press('Enter');
      await expect(editor).toHaveCount(0);
      await expect(tab('俯卧撑，3组，合计42')).toBeVisible();
      assert.equal(saved, undefined, '子弹窗回车不应保存整条时迹');
      await main
        .getByRole('button', { name: '为俯卧撑加一组', exact: true })
        .click();
      await expect(countInput).toHaveValue('12');
      await countInput.fill('');
      await expect(countInput).toHaveAttribute('placeholder', '数量');
      await saveGroup();
      await expect(editor.getByRole('alert')).toContainText('填写有效数量');
      await countInput.fill('8');
      await saveGroup();
      await expect(tab('俯卧撑，4组，合计50')).toBeVisible();
      await deleteGroup(
        main.getByRole('button', {
          name: '俯卧撑第4组，数量8，编辑',
          exact: true,
        }),
      );
      await main
        .getByRole('button', { name: '俯卧撑第2组，数量12，编辑', exact: true })
        .click();
      await editor
        .getByRole('button', { name: '修改运动类型', exact: true })
        .click();
      await selector
        .getByRole('button', { name: '腿臀训练', exact: true })
        .click();
      await selector
        .getByRole('button', { name: '腿臀训练 / 深蹲', exact: true })
        .click();
      await expect(editor.locator('.exercise-type-name')).toHaveText('深蹲');
      await saveGroup();
      await expect(tab('深蹲，2组，合计32')).toHaveAttribute(
        'aria-pressed',
        'true',
      );
      await main.getByRole('button', { name: '添加运动', exact: true }).click();
      await selector
        .getByRole('button', { name: '胸部训练 / 俯卧撑', exact: true })
        .click();
      await saveGroup();
      await expect(tab('俯卧撑，3组，合计42')).toBeVisible();
      await main.getByRole('button', { name: /^保\s*存$/ }).click();
      await expect.poll(() => saved).toBeTruthy();
      assert.equal(
        Object.hasOwn(saved, 'description'),
        false,
        '未修改的时迹备注应省略',
      );
      assert.equal(detail.description, '保留记录备注');
      assert.equal(saved.exerciseVersion, detail.exerciseVersion);
      assert.equal(saved.exercises[0].id, initialExercises[0].id);
      assert.equal(saved.exercises[0].description, '保留组备注');
      assert.equal(saved.exercises[0].exerciseCount, 18);
      assert.equal(saved.exercises[2].exerciseTypeId, squatId);
      assert.equal(saved.exercises[4].exerciseCount, 0);
      assert.deepEqual(
        detail.exercises,
        initialExercises,
        '编辑草稿不能修改输入数据',
      );
      // 删除当前类型最后一组后应回到剩余类型；删空后仍可添加。
      await page
        .locator('.time-card')
        .filter({ hasText: '模拟运动记录' })
        .click();
      await expect(main.locator('.app-modal-body')).toHaveAttribute(
        'aria-busy',
        'false',
      );
      assert.equal(saved.exercises.length, 6);
      for (let i = 0; i < saved.exercises.length; i++) {
        await deleteGroup(main.locator('.exercise-set-edit').first());
      }
      await expect(main.locator('.exercise-set-tile')).toHaveCount(0);
      await snapshot('empty');
      await main.getByRole('button', { name: '添加运动', exact: true }).click();
      await selector
        .getByRole('button', { name: '胸部训练 / 俯卧撑', exact: true })
        .click();
      await countInput.fill('0');
      await saveGroup();
      await expect(tab('俯卧撑，1组，合计0')).toBeVisible();
      const endInput = main.getByRole('textbox', {
        name: '结束时间',
        exact: true,
      });
      await endInput.fill('19:03');
      await tab('添加运动').click();
      await selector
        .getByRole('button', { name: '传统健身与舒展', exact: true })
        .click();
      await expect(selector.getByText('停用项目')).toHaveCount(0);
      await expect(
        selector.getByRole('button', { name: '全部传统健身与舒展' }),
      ).toHaveCount(0);
      await selector
        .getByRole('button', { name: '传统健身与舒展 / 瑜伽', exact: true })
        .click();
      await expect(countInput).toHaveValue('1');
      await cancelGroup();
      await endInput.fill('19:47');
      await tab('添加运动').click();
      const pick = async (name) => {
        const search = selector.getByLabel('搜索运动', { exact: true });
        await search.fill(name === '瑜伽' ? 'yOgA' : name);
        const path =
          name === '瑜伽' ? '传统健身与舒展 / 瑜伽' : '胸部训练 / 俯卧撑';
        await selector.getByRole('button', { name: path, exact: true }).click();
      };
      const change = () =>
        editor.getByRole('button', { name: '修改运动类型' }).click();
      await pick('瑜伽');
      await expect(countInput).toHaveValue('45');
      await change();
      await pick('俯卧撑');
      await expect(countInput).toHaveValue('0');
      await change();
      await pick('瑜伽');
      await expect(countInput).toHaveValue('45');
      await countInput.fill('5');
      await change();
      await pick('俯卧撑');
      await expect(countInput).toHaveValue('5');
      await change();
      await pick('瑜伽');
      await expect(countInput).toHaveValue('5');
      await saveGroup();
      await tab('瑜伽第1组，数量5，编辑').click();
      await expect(countInput).toHaveValue('5');
      await cancelGroup();
      await tab('为瑜伽加一组').click();
      await expect(countInput).toHaveValue('45');
      await saveGroup();
      await expect(main.locator('.compact-duration')).toHaveText('45分');
      await expect(tab('瑜伽，2组，合计50')).toBeVisible();
      assert.deepEqual(unexpected, []);
      assert.deepEqual(errors, []);
      console.log(
        `PASS exercise groups ${width} ${dark ? 'dark' : 'light'}: tabs, edit, cancel, Enter, add, change type, remove, metadata, zero, empty`,
      );
      await context.close();
    }
  }
} finally {
  await browser.close();
}
