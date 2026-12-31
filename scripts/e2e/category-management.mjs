import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium, expect } from '@playwright/test';

// 运行当前 Web 页面并拦截全部业务接口；仅使用模拟账号与分类。
const origin = process.env.CATEGORY_WEB_ORIGIN || 'http://127.0.0.1:5673';
const output = 'node_modules/.cache/category-management';
await mkdir(output, { recursive: true });
const preferencesModule = `/@fs${new URL('../../packages/@core/preferences/src/index.ts', import.meta.url).pathname}`;
const dictionaries = [
  ['exercise_type', '运动分类', '运动类型'], ['exp_type', '支出分类', '支出类型'],
  ['income_type', '收入分类', '收入类型'], ['pay_type', '支付方式', '支付类型'],
  ['device_type', '设备分类', '设备类型'], ['household_type', '生活用品分类', '生活用品类型'],
];
const generalPath = '/my-hub/exercise/category-config';
const personalPath = '/time/my-categories';
const adminPath = '/time/category-admin';
const browser = await chromium.launch({ channel: process.env.CI ? undefined : 'chrome' });
const unhandled = new Set(), errors = [];
let page;
async function settleMotion() {
  await page.evaluate(async () => {
    await Promise.all(document.getAnimations()
      .filter(animation => animation.effect?.getTiming().iterations !== Infinity)
      .map(animation => animation.finished.catch(() => {})));
  });
}
try {
  page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  page.setDefaultTimeout(15000);
  page.on('pageerror', error => errors.push(error.message));
  const fixtures = {
    '/auth/login': { accessToken: 'synthetic-category-token' },
    '/user/info': { id: '7', userId: '7', username: 'fixture', realName: '模拟分类管理员', roles: ['admin'], homePath: '/profile?tab=categories' },
    '/auth/codes': ['admin'],
    '/auth/secondary-lock/menus': [],
    '/auth/secondary-lock/unlocks': {},
    '/auth/wechat/web/capabilities': { enabled: false },
    '/message/unread-count': { count: 0 },
    '/message/page': { items: [], total: 0 },
    '/menu/visuals': { menus: [], cards: {} },
    '/menu/preferences': { menus: [], hiddenMenuIds: [] },
    '/menu/all': [
      { name: 'Profile', path: '/profile', component: '_core/profile/index', meta: { title: '个人中心', hideInMenu: true, menuId: '2200' } },
      { name: 'ProfileCategoryManagement', path: '/profile/category-management', component: 'BasicLayout', meta: { title: '分类管理', hideInMenu: true, menuId: '2201' }, children: [
        { name: 'exerciseCategoryConfig', path: generalPath, component: 'my-hub/exercise/category-config/index', meta: { title: '通用分类', menuId: '1508' } },
        { name: 'CategoryConfig', path: personalPath, component: 'time/time-tracker/category-config/index', meta: { title: '时迹分类', menuId: '1303' } },
      ] },
      { name: 'TimeManagement', path: '/time', component: 'BasicLayout', meta: { title: '时间', menuId: '1300' }, children: [
        { name: 'TimeTracker', path: '/time/time-tracker', component: 'time/time-tracker/index', meta: { title: '时迹', menuId: '1301' } },
      ] },
      { name: 'System', path: '/system', component: 'BasicLayout', meta: { title: '系统管理', menuId: '1900' }, children: [
        { name: 'UserCenter', path: '/system/user', component: 'system/user/index', meta: { title: '用户中心', menuId: '1901' } },
        { name: 'WardrobeCategoryAdmin', path: '/system/wardrobe-categories', component: 'system/wardrobe-categories/index', meta: { title: '衣橱分类', authority: ['admin'], hideInMenu: true, menuId: '1913' } },
        { name: 'TimeTrackerCategoryAdmin', path: adminPath, component: 'time/time-tracker/admin/index', meta: { title: '时迹分类', authority: ['admin'], hideInMenu: true, menuId: '1304' } },
      ] },
    ],
    '/userDictType/dictTypeEnum': dictionaries.map(([value, , label]) => ({ value, label, maxLevel: ['household_type','exercise_type'].includes(value) ? 2 : 1 })),
    '/timeTrackerCategory/list': [{ id: '9223372036854775806', parentId: null, userId: '7', name: '模拟个人时迹分类', color: '#52c41a', isEnabled: 1, isTrackTime: 1, sortOrder: 10 }],
    '/timeTrackerCategory/hidden': [],
    '/system/membership-providers': [{ id: '41', name: '模拟会员平台', code: 'mock_video', category: 'video', iconKey: null, iconColor: null, isEnabled: 1, sortOrder: 0 }],
    '/system/wardrobe-categories': [{ id: '12', name: '模拟公共衣橱分类', parentId: null, sortOrder: 0 }],
    '/timeTrackerCategory/admin/list': [{ id: '9223372036854775805', parentId: null, userId: '0', name: '模拟公共时迹分类', color: '#1890ff', isEnabled: 1, isTrackTime: 1, sortOrder: 10 }],
  };
  const root = {id:'9223372036854775701', preset:true,dictType:'exercise_type',dictLabel:'走跑与户外',color:'#65b52a',isEnabled:1,sortOrder:10};
  const run = { parentId: root.id, id: '9223372036854775702', preset: true, dictType: 'exercise_type', dictLabel: '跑步', color: '#65b52a', icon: 'mdi:run', isReadonly: 1, isEnabled: 1, sortOrder: 10, extraData: '{"keep":7}' };
  const presets = [run];
  const adminWrites = [];
  const moves = [];
  const second = { ...run, id: '9223372036854775799', isReadonly: 0, dictLabel: '模拟第二项' };
  let exerciseExtra = '{"keep":7}';
  await page.route('**/api/**', async route => {
    const pathname = new URL(route.request().url()).pathname;
    if (!pathname.startsWith('/api/')) return route.fallback();
    const path = pathname.replace(/^\/api/, '');
    if (path === '/userDictData/admin/query') {
      const dictType = new URL(route.request().url()).searchParams.get('dictType');
      const items = dictType === 'exercise_type' ? (new URL(route.request().url()).searchParams.get('parentId') === root.id ? presets : [root]) : [{ ...root, dictType, dictLabel: '公共' + dictType }];
      return route.fulfill({ json: { code: 0, message: null, data: { items, total: items.length } } });
    }
    if (path === '/userDictData/admin/' + run.id && route.request().method() === 'PUT') {
      const patch = route.request().postDataJSON();
      adminWrites.push(patch);
      Object.assign(run, patch);
      return route.fulfill({ json: { code: 0, message: null, data: true } });
    }
    if (path === '/userDictData/admin' && route.request().method() === 'POST') {
      const data = route.request().postDataJSON();
      adminWrites.push(data);
      presets.push({ ...data, id: '9223372036854775703', preset: true });
      return route.fulfill({ json: { code: 0, message: null, data: true } });
    }
    if (path === '/userDictData/reSort' && route.request().method() === 'POST') {
      moves.push(route.request().postDataJSON());
      return route.fulfill({ json: { code: 0, data: [{ id: second.id, sortOrder: 0 }, { id: '9223372036854775807', sortOrder: 10 }] } });
    }
    if (path === '/userDictData/query' && route.request().method() === 'GET') {
      const dictType = new URL(route.request().url()).searchParams.get('dictType');
      const parentId = new URL(route.request().url()).searchParams.get('parentId');
      const items = dictType === 'exercise_type' && parentId !== root.id ? [root] : [{ parentId, extraData: exerciseExtra, id: '9223372036854775807', dictType, dictLabel: '模拟' + dictType, color: '#1890ff', isEnabled: 1, sortOrder: 0 }];
      if (dictType === 'exercise_type' && parentId === root.id) {
        items[0].sortOrder = moves.length ? 10 : 0;
        items.push({ ...second, sortOrder: moves.length ? 0 : 10 });
      }
      return route.fulfill({ json: { code: 0, message: null, data: { items, total: items.length } } });
    }
    if (path === '/userDictData' && route.request().method() === 'PUT') {
      const patch = route.request().postDataJSON();
      assert.deepEqual(Object.keys(patch).sort(), ['extraData', 'id']);
      assert.equal(patch.id, '9223372036854775807');
      exerciseExtra = patch.extraData;
      return route.fulfill({ json: { code: 0, message: null, data: true } });
    }
    if (!Object.hasOwn(fixtures, path)) {
      unhandled.add(`${route.request().method()} ${path}`);
      return route.fulfill({ status: 400, json: { code: 1, message: '未声明模拟接口' } });
    }
    return route.fulfill({ json: { code: 0, message: null, data: fixtures[path] } });
  });
  await page.goto(`${origin}/auth/login`);
  await page.locator('input:not([type="password"])').first().fill('fixture');
  await page.locator('input[type="password"]').fill('fixture-password');
  await page.locator('button').filter({ hasText: /^登录$/ }).click();
  await page.waitForURL('**/profile?tab=categories');
  await expect(page.getByRole('tab', { name: '分类管理', exact: true })).toHaveAttribute('data-state', 'active');
  await expect(page.locator('.ant-notification-notice')).toHaveCount(0);
  for (const width of [390, 768, 1440]) for (const theme of ['light', 'dark']) {
    await page.setViewportSize({ width, height: 1000 });
    await page.evaluate(async ({ url, theme }) => { const { updatePreferences } = await import(url); updatePreferences({ theme: { mode: theme } }); }, { url: preferencesModule, theme });
    if (theme === 'dark') await expect(page.locator('html')).toHaveClass(/dark/);
    else await expect(page.locator('html')).not.toHaveClass(/dark/);
    const nav = page.getByRole('navigation', { name: '分类管理', exact: true });
    await expect(nav.getByRole('heading')).toHaveText(['日常记录', '财务', '物品']);
    await expect(nav.getByRole('button')).toHaveText(['时迹分类', ...dictionaries.map(([, name]) => name)]);
    for (const [type, name] of [...dictionaries].reverse()) {
      const entry = nav.getByRole('button', { name, exact: true });
      await entry.click();
      await expect(entry).toHaveAttribute('aria-pressed', 'true');
      const content = page.getByRole('region', { name, exact: true });
      if (type === 'exercise_type') {
        await content.getByRole('button',{name:'编辑走跑与户外',exact:true}).click();
        const rootEditor = page.getByRole('dialog');
        await expect(rootEditor.getByRole('switch',{name:'按分钟计量'})).toHaveCount(0);
        await rootEditor.getByRole('button',{name:/^取\s*消$/}).click();
        await content.getByRole('button',{name:'管理走跑与户外子分类'}).click();
      }
      await expect(content.getByText('模拟' + type, { exact: true })).toBeVisible();
      await expect(content.getByRole('tab')).toHaveCount(0);
    }
    await page.screenshot({ path: `${output}/${width}-${theme}-directory.png` });
    if (width === 1440 && theme === 'light') {
      const region = page.getByRole('region', { name: '运动分类', exact: true });
      const rows = region.locator('tr[data-row-key]');
      await expect(rows).toHaveCount(2);
      await settleMotion();
      const handle = rows.nth(1).locator('.drag-handle');
      await handle.scrollIntoViewIfNeeded();
      const start = await handle.boundingBox();
      const target = await rows.first().boundingBox();
      await page.mouse.move(start.x + 4, start.y + 4);
      await page.mouse.down();
      await page.mouse.move(start.x + 4, target.y + 5, { steps: 16 });
      await page.mouse.up();
      await expect.poll(() => moves.length).toBe(1);
      assert.deepEqual(moves[0], { dictType: 'exercise_type', dragId: second.id, targetId: '9223372036854775807', position: 'before' });
      await expect(rows.first()).toContainText('模拟第二项');
    }
    await page.getByRole('button', { name: '编辑模拟exercise_type', exact: true }).click();
    const dialog = page.getByRole('dialog');
    const minutes = dialog.getByRole('switch', { name: '按分钟计量', exact: true });
    await expect(minutes).toBeChecked({ checked: theme === 'dark' });
    await minutes.click();
    await dialog.getByRole('button', { name: /^保\s*存$/ }).click();
    await expect(dialog).toHaveCount(0);
    assert.deepEqual(JSON.parse(exerciseExtra), { keep: 7, measureInMinutes: theme === 'light' });
    await page.getByRole('button', { name: /添加/ }).filter({ visible: true }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(minutes).not.toBeChecked();
    await settleMotion();
    await page.screenshot({ path: `${output}/${width}-${theme}-general-editor.png` });
    await page.getByRole('dialog').getByRole('button', { name: /^取\s*消$/ }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    const timeTab = nav.getByRole('button', { name: '时迹分类', exact: true });
    await timeTab.click();
    await expect(timeTab).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByText('模拟个人时迹分类', { exact: true })).toBeVisible();
    await settleMotion();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    await page.screenshot({ path: `${output}/${width}-${theme}-time.png` });
  }
  const adminTab = page.getByRole('tab', { name: '分类管理（管理员）', exact: true });
  await adminTab.click();
  await expect(page).toHaveURL(`${origin}/profile?tab=admin-categories`);
  const adminNav = page.getByRole('navigation', { name: '分类管理（管理员）' });
  await expect(adminNav.getByRole('button')).toHaveText(['时迹分类', ...dictionaries.map(([, name]) => name), '衣橱分类', '会员平台']);
  await expect(page.getByText('模拟公共时迹分类', { exact: true })).toBeVisible();
  await settleMotion();
  await page.screenshot({ path: `${output}/admin-time.png` });
  await adminNav.getByRole('button', { name: '会员平台', exact: true }).click();
  await expect(page.getByRole('button', { name: '编辑模拟会员平台' })).toBeVisible();
  await expect(page).toHaveURL(`${origin}/profile?tab=admin-categories`);
  await adminNav.getByRole('button', { name: '衣橱分类' }).click();
  await expect(page.getByText('模拟公共衣橱分类', { exact: true })).toBeVisible();
  for (const [type, name] of [...dictionaries].reverse()) {
    await adminNav.getByRole('button', { name, exact: true }).click();
    const content = page.getByRole('region', { name, exact: true });
    if (type === 'exercise_type') {
      await content.getByRole('button',{name:'编辑走跑与户外',exact:true}).first().click();
      const rootEditor = page.getByRole('dialog');
      await expect(rootEditor.getByRole('switch',{name:'按分钟计量'})).toHaveCount(0);
      await rootEditor.getByRole('button',{name:/^取\s*消$/}).click();
      await content.getByRole('button',{name:'管理走跑与户外子分类'}).first().click();
    }
    await expect(content.getByText(type === 'exercise_type' ? '跑步' : '公共' + type, { exact: true }).first()).toBeVisible();
    await expect(content.getByRole('tab')).toHaveCount(0);
  }
  await settleMotion();
  await page.screenshot({ path: `${output}/admin-exercise.png` });
  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    await settleMotion();
    await expect(adminTab).toBeVisible();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    await page.screenshot({ path: `${output}/${width}-admin-exercise.png`, fullPage: true });
  }
  const edit = page.getByRole('button', { name: '编辑跑步', exact: true }).first();
  const modal = page.getByRole('dialog');
  const measure = modal.getByRole('switch', { name: '按分钟计量', exact: true });
  const save = modal.getByRole('button', { name: /^保\s*存$/ });
  await edit.click();
  await expect(measure).not.toBeChecked();
  await measure.click();
  await expect(measure).toBeChecked();
  await settleMotion();
  await modal.screenshot({ path: `${output}/exercise-minutes.png` });
  await save.click();
  await expect(modal).toHaveCount(0);
  assert.deepEqual(adminWrites, [{ extraData: '{"keep":7,"measureInMinutes":true}' }]);
  await edit.click();
  await expect(measure).toBeChecked();
  await measure.click();
  await save.click();
  await expect(modal).toHaveCount(0);
  assert.deepEqual(adminWrites[1], { extraData: '{"keep":7,"measureInMinutes":false}' });
  await page.getByRole('button', { name: '新增', exact: true }).click();
  await expect(measure).not.toBeChecked();
  await modal.getByRole('textbox', { name: '名称', exact: true }).fill('瑜伽');
  await measure.click();
  await save.click();
  await expect(modal).toHaveCount(0);
  assert.equal(adminWrites[2].parentId, root.id);
  assert.equal(adminWrites[2].extraData, '{"measureInMinutes":true}');
  await expect(page.getByRole('button', { name: '编辑瑜伽', exact: true }).first()).toBeVisible();
  await page.goto(`${origin}/system/user-dict`);
  await expect(page).toHaveURL(`${origin}/profile?tab=admin-categories`);
  await expect(adminNav.getByRole('button')).toHaveText(['时迹分类', ...dictionaries.map(([, name]) => name), '衣橱分类', '会员平台']);
  await expect(page.getByText('模拟公共时迹分类', { exact: true })).toBeVisible();
  await page.goto(`${origin}${adminPath}`);
  await expect(page.getByText('模拟公共时迹分类', { exact: true })).toBeVisible();
  await expect(page.getByText('系统管理', { exact: true }).filter({ visible: true })).toBeVisible();
  fixtures['/auth/secondary-lock/menus'] = ['1900'];
  await page.goto(`${origin}/profile?tab=admin-categories`);
  await adminNav.getByRole('button', { name: '会员平台', exact: true }).click();
  await expect(page.getByRole('button', { name: '解锁会员平台' })).toBeVisible();
  await expect(page.getByRole('button', { name: '编辑模拟会员平台' })).toHaveCount(0);
  fixtures['/auth/secondary-lock/menus'] = [];
  fixtures['/user/info'].roles = ['user'];
  fixtures['/menu/all'] = fixtures['/menu/all'].filter(item => item.path !== '/system');
  await page.goto(`${origin}/profile?tab=admin-categories`);
  await expect(page.getByRole('tab', { name: '基本设置' })).toHaveAttribute('data-state', 'active');
  await expect(adminTab).toHaveCount(0);
  await expect(adminNav).toHaveCount(0);
  assert.deepEqual([...unhandled], []);
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({ result: 'passed', viewports: [390, 768, 1440], themes: ['light', 'dark'], screenshots: output }));
} catch (error) {
  console.error(JSON.stringify({ unhandled: [...unhandled], errors, url: page?.url(), body: await page?.locator('body').innerText().catch(() => '') }));
  await page?.screenshot({ path: `${output}/failure.png`, fullPage: true });
  throw error;
} finally { await browser.close(); }
