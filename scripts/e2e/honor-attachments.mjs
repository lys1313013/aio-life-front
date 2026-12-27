import assert from 'node:assert/strict';

import { chromium, expect } from '@playwright/test';

const origin = process.env.HONOR_WEB_ORIGIN || 'http://127.0.0.1:5666';
const browser = await chromium.launch();
const page = await browser.newPage();
const homePath = '/my-hub/honor';
const fileId = '00000000-0000-4000-8000-000000000001';
const records = [
  {
    id: '1',
    title: '模拟荣誉甲',
    honorDate: '2026-01-12',
    files: [{ id: fileId }],
  },
  { id: '2', title: '模拟荣誉乙', honorDate: '2026-01-13', files: [] },
];
const fixtures = {
  '/auth/login': { accessToken: 'fixture-honor' },
  '/user/info': {
    userId: '7',
    id: '7',
    roles: ['admin'],
    username: 'fixture',
    realName: '模拟用户',
    homePath,
  },
  '/auth/codes': ['admin'],
  '/auth/secondary-lock/menus': [],
  '/auth/wechat/web/capabilities': { enabled: false },
  '/menu/all': [
    {
      name: 'Hub',
      path: '/my-hub',
      component: 'BasicLayout',
      meta: { title: '记录' },
      children: [
        {
          name: 'Honor',
          path: homePath,
          component: 'my-hub/honor/index',
          meta: { title: '荣誉', menuId: '1' },
        },
      ],
    },
  ],
  '/message/unread-count': { count: 0 },
  '/message/page': { items: [], total: 0 },
  '/menu/visuals': { menus: [], cards: {} },
  '/menu/preferences': { menus: [], hiddenMenuIds: [] },
  '/honorCategories': [],
  '/honorRecords': records,
};
const writes = [];
let previews = 0;
await page.route(origin + '/api/**', (route) => {
  const req = route.request();
  const path = new URL(req.url()).pathname.slice(4);
  if (path === '/file/preview/' + fileId) {
    previews++;
    return route.fulfill({ status: 404 });
  }
  if (path === '/honorRecords' && req.method() === 'PUT') {
    writes.push(req.postDataJSON());
    Object.assign(records[0], writes.at(-1));
  }
  if (!Object.hasOwn(fixtures, path)) return route.fulfill({ status: 404 });
  return route.fulfill({
    json: { code: 0, message: null, data: fixtures[path] },
  });
});

try {
  await page.goto(origin + '/auth/login');
  await page.locator('input:not([type="password"])').first().fill('fixture');
  await page.locator('input[type=password]').fill('fixture-password');
  await page
    .locator('button')
    .filter({ hasText: /^登录$/ })
    .click();
  await page.waitForURL('**' + homePath);
  const second = page.getByText('模拟荣誉乙', { exact: true });
  await expect(second).toBeVisible();
  assert.equal(previews, 0);
  await page.getByText('模拟荣誉甲', { exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect.poll(() => previews).toBe(1);
  await expect(dialog.locator('.ant-upload-list-item')).toHaveCount(1);
  await dialog.getByPlaceholder('标题', { exact: true }).fill('模拟荣誉甲修改');
  await dialog.locator('[data-modal-confirm]').click();
  await expect(page.getByText('模拟荣誉甲修改', { exact: true })).toBeVisible();
  await expect(second).toBeVisible();
  assert.deepEqual(writes, [{ id: '1', title: '模拟荣誉甲修改' }]);
  assert.equal(previews, 1);
  console.log('荣誉列表不预取图片，预览 404 后可正常编辑并保留原附件。');
} finally {
  await browser.close();
}
