import { Buffer } from 'node:buffer';

import { chromium, expect } from '@playwright/test';

const origin = process.env.TIME_WEB_ORIGIN || 'http://127.0.0.1:5666';
const browser = await chromium.launch();
try {
  for (const [path, name] of Object.entries({
    '/my-hub/event-record': 'EventRecord',
    '/time/time-tracker': 'TimeTracker',
    '/coding/github': 'GithubGraph',
  })) {
    const page = await browser.newPage();
    const time = path === '/time/time-tracker';
    const github = path === '/coding/github';
    const unexpected = [];
    page.on('pageerror', (e) => unexpected.push(e.message));
    await page.addInitScript(() =>
      localStorage.setItem('time-tracker-view-mode', 'card'),
    );
    const record = {
      id: '9007199254740993',
      title: '原始活动',
      venue: '场地',
      eventType: '1',
      eventDate: '2026-01-01',
      city: '南京',
      ticketPrice: '0',
      files: [{ id: 'a1b2c3d4-1234-4abc-8def-1234567890ab' }],
    };
    const fixtures = {
      '/userbinds/list': [{ platform: 'github', platformUsername: 'fixture' }],
      '/github/recent-commits': [],
      '/github/calendar': {
        data: {
          user: {
            contributionsCollection: { contributionCalendar: { weeks: [] } },
          },
        },
      },
      '/auth/login': { accessToken: 'record-test' },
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
          path: '/records',
          component: 'BasicLayout',
          meta: { title: '记录' },
          children: [
            {
              name,
              path,
              component: `${path}/index`,
              meta: { title: '记录', menuId: '7' },
            },
          ],
        },
      ],
      '/auth/codes': ['admin'],
      '/auth/secondary-lock/menus': [],
      '/auth/secondary-lock/unlocks': [],
      '/message/unread-count': { count: 0 },
      '/message/page': { items: [], total: 0 },
      '/menu/visuals': { menus: [], cards: {} },
      '/menu/preferences': { menus: [], hiddenMenuIds: [] },
      '/auth/wechat/web/capabilities': { enabled: false },
      '/timeTrackerCategory/all': [
        {
          id: '1',
          name: '工作',
          isEnabled: 1,
          isTrackTime: 1,
          parentId: '0',
          color: '#356def',
        },
      ],
      '/timeRecord/queryByDateRange': [],
      '/timeRecord/relateTypes': [],
      '/event-records': { items: [record], total: 1 },
    };
    let dictReads = 0;
    let failed = true;
    let release;
    const gate = new Promise((r) => {
      release = r;
    });
    const today = await page.evaluate(() =>
      new Date().toLocaleDateString('sv-SE'),
    );
    const days = [];
    let saved;
    let created;
    let writes = 0;
    const recommendedDates = [];
    const edits = [];
    const reads = new Set();
    await page.route('**/api/**', async (route) => {
      const url = new URL(route.request().url());
      if (!url.pathname.startsWith('/api/')) return route.fallback();
      const key = url.pathname.slice(4);
      const ok = (data) =>
        route.fulfill({ json: { code: 0, message: null, data } });
      if (key === '/github/repos') {
        const number = Number(url.searchParams.get('page'));
        return ok(
          Array.from({ length: number === 1 ? 100 : 1 }, (_, index) => {
            const id = String(100 * (number - 1) + index + 1);
            return {
              id,
              name: `repo-${id}`,
              html_url: 'https://example.test',
              fork: false,
              stargazers_count: 0,
              forks_count: 0,
            };
          }),
        );
      }
      if (key === '/github/repository/contributors') {
        const name = url.searchParams.get('name');
        reads.add(name);
        return ok([
          { login: 'fixture', contributions: name === 'repo-101' ? 1001 : 1 },
        ]);
      }
      if (key === `/file/preview/${record.files[0].id}`)
        return route.fulfill({
          contentType: 'image/png',
          body: Buffer.from(
            'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/3V8AAAAASUVORK5CYII=',
            'base64',
          ),
        });
      if (key === '/event-records' && route.request().method() === 'PUT') {
        saved = route.request().postDataJSON();
        return ok({ ...record, ...saved });
      }
      if (key === '/sysDictType/getByDictType') {
        if (++dictReads > 1) await gate;
        return ok({
          dictDetailList: [
            { label: dictReads > 1 ? '已加载类型' : '类型', value: '1' },
          ],
        });
      }
      if (key === '/timeRecord/recommendType') return ok('1');
      if (key === '/timeRecord/recommendNext') {
        recommendedDates.push(url.searchParams.get('date'));
        return ok({ records: [], recommend: null });
      }
      if (key === '/timeRecord/9007199254740998') {
        if (route.request().method() === 'GET') return ok(created);
        expect(route.request().method()).toBe('PUT');
        const patch = route.request().postDataJSON();
        edits.push(patch);
        if (edits.length === 1)
          return route.fulfill({
            json: { code: 1, message: '模拟拖动保存失败', data: null },
          });
        Object.assign(created, patch);
        return ok(null);
      }
      if (key === '/timeRecord/queryByDateRange' && created) {
        const start = url.searchParams.get('startDate');
        const end = url.searchParams.get('endDate');
        return ok(start <= today && end >= today ? [created] : []);
      }
      if (key === '/timeRecord' && route.request().method() === 'POST') {
        writes++;
        saved = route.request().postDataJSON();
        await gate;
        created = { ...saved, id: '9007199254740998' };
        return ok(created.id);
      }
      if (key === '/timeRecord/query') {
        const date = url.searchParams.get('date');
        days.push(date);
        if (date !== today && failed)
          return route.fulfill({
            json: { code: 1, message: '模拟失败', data: null },
          });
        return ok(
          date === today
            ? [
                {
                  id: '8',
                  title: '本期工作',
                  date,
                  startMinute: 60,
                  endMinute: 89,
                  categoryId: '1',
                },
                ...(created ? [created] : []),
              ]
            : [],
        );
      }
      if (key in fixtures) return ok(fixtures[key]);
      unexpected.push(key);
      return route.fulfill({ status: 400, json: { code: 1, message: key } });
    });
    await page.goto(`${origin}/auth/login`);
    await page.locator('input:not([type="password"])').first().fill('fixture');
    await page.locator('input[type="password"]').fill('fixture-password');
    await page
      .locator('button')
      .filter({ hasText: /^登录$/ })
      .click();
    await page.waitForURL(`**${path}`);
    if (github) {
      await expect.poll(() => reads.size, { timeout: 15_000 }).toBe(101);
      await page.locator('.ant-pagination-item-11').click();
      await expect(
        page.locator('tr').filter({ hasText: 'repo-101' }),
      ).toContainText('1001');
    } else if (time) {
      await expect(page.getByText('上期对比加载失败')).toBeVisible();
      await expect(page.getByText('本期工作').first()).toBeVisible();
      failed = false;
      await page.getByRole('button', { name: /重\s*试/ }).click();
      await expect(page.locator('.stat-diff-corner').first()).toBeVisible();
      expect(days.filter((day) => day === today)).toHaveLength(1);
      expect(days).toHaveLength(3);

      // 延迟新增的响应，等前一天完全加载再放行，不能污染该日时间轴和统计。
      await page.getByLabel('时间轴视图', { exact: true }).click();
      const track = page.locator('.timeline-track');
      const slots = track.locator('.time-slot');
      const before = page.getByRole('button', { name: '前一天' });
      const after = page.getByRole('button', { name: '后一天' });
      await expect(slots).toHaveCount(1);
      const rect = await track.boundingBox();
      await page.mouse.move(rect.x + 100, rect.y + 150);
      await page.mouse.down();
      await page.mouse.move(rect.x + 100, rect.y + 220, { steps: 5 });
      await page.mouse.up();
      await expect.poll(() => saved?.date).toBe(today);
      await before.click();
      await expect.poll(() => days.length).toBe(5);
      await expect(after).toBeEnabled();
      await expect(slots).toHaveCount(0);
      const response = page.waitForResponse(
        (r) =>
          r.url().endsWith('/timeRecord') && r.request().method() === 'POST',
      );
      release();
      await response;
      await expect(page.getByText('保存中', { exact: true })).toHaveCount(0);
      await expect(slots).toHaveCount(0);
      await expect(
        page.locator('.stats-cards-group .stat-value-center').first(),
      ).toHaveText('0m');
      expect(writes).toBe(1);
      await after.click();
      await expect(slots).toHaveCount(2);
      await expect(page.locator('.date-picker-wrapper .date-text')).toHaveText(
        today,
      );
      await expect(before).toBeEnabled();

      // 鼠标拖动被取消和请求失败都必须恢复原位置，调整下边缘只提交结束分钟。
      const slot = slots.last();
      const position = () => slot.evaluate((el) => el.style.top);
      const original = await position();
      const gesture = async (resize, cancel = false) => {
        const box = await slot.boundingBox();
        const x = box.x + box.width / 2;
        const y = box.y + (resize ? box.height - 3 : box.height / 2);
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x, y + 24, { steps: 4 });
        if (!resize) await expect.poll(position).not.toBe(original);
        if (cancel) await page.keyboard.press('Escape');
        await page.mouse.up();
      };
      await gesture(false, true);
      await expect.poll(position).toBe(original);
      const editor = page.getByRole('dialog', { name: '时迹录入' });
      await expect(editor).toHaveCount(0);
      expect(edits).toHaveLength(0);
      await gesture(false);
      await expect.poll(() => edits.length).toBe(1);
      await expect.poll(position).toBe(original);
      await gesture(true);
      await expect.poll(() => edits.length).toBe(2);
      expect(edits[1].endMinute).toBeGreaterThan(saved.endMinute);
      expect(edits[1].startMinute).toBeUndefined();
      expect(edits[1].id).toBeUndefined();
      await expect(editor).toHaveCount(0);
      await slot.click();
      await expect(editor).toBeVisible();
      await expect(editor.locator('[data-modal-confirm]')).toBeEnabled();
      await editor.press('Escape');
      await expect(editor).toBeHidden();

      // 同一份记录切换周/月时只属于原日期，切换显示形式不重复计时。
      for (const [mode, selector] of [
        ['周', '.week-day-track'],
        ['月', '.month-day-track'],
      ]) {
        await page
          .locator('.toolbar-segments label')
          .filter({ hasText: mode })
          .click();
        await expect(page.locator(`${selector} .time-slot`)).toHaveCount(1);
        await expect(
          page.getByRole('button', { name: '上一周期' }),
        ).toBeEnabled();
      }
      const selectedDay = today.endsWith('-01') ? '02' : '01';
      const target = today.slice(0, 8) + selectedDay;
      const header = page
        .locator('.month-day-header')
        .nth(Number(selectedDay) - 1);
      await header.click();
      await expect(header).toHaveClass(/active/);
      await expect(page.locator('.date-picker-wrapper .date-text')).toHaveText(
        target,
      );
      await page.getByRole('button', { name: '新增', exact: true }).click();
      await expect.poll(() => recommendedDates).toEqual([target]);
      await page.getByLabel('卡片视图', { exact: true }).click();
      await expect(page.locator('.card-day-date')).toHaveText(today);
      await expect(page.locator('.time-card')).toHaveCount(1);
    } else {
      await page.getByRole('button', { name: '编辑活动：原始活动' }).click();
      const title = page.locator('.event-record-editor input').first();
      await expect(title).toHaveValue(record.title);
      await title.fill('保留草稿');
      await expect.poll(() => dictReads).toBe(2);
      const cover = page.locator('.event-record-cover .ant-upload-list-item');
      await cover.hover();
      await cover.locator('button').click();
      await expect(cover).toHaveCount(0);
      release();
      await expect(
        page.locator('.event-record-editor').getByText('已加载类型'),
      ).toBeVisible();
      await expect(title).toHaveValue('保留草稿');
      await expect(cover).toHaveCount(0);
      await page.locator('[role="dialog"] [data-modal-confirm]').click();
      await expect
        .poll(() => saved)
        .toEqual({ id: record.id, title: '保留草稿', fileIds: [] });
    }
    expect(unexpected).toEqual([]);
    console.log(path, 'OK');
    await page.close();
  }
} finally {
  await browser.close();
}
