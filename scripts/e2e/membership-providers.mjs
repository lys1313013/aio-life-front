import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';

import { chromium, expect } from '@playwright/test';
// Real Web components with scoped API fixtures; never writes live user data.
const origin = process.env.MEMBERSHIP_WEB_ORIGIN || 'http://127.0.0.1:5666';
const output = 'node_modules/.cache/membership-provider';
const preferencesModule = `/@fs${new URL('../../packages/@core/preferences/src/index.ts', import.meta.url).pathname}`;
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  channel: process.env.CI ? undefined : 'chrome',
});
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
const tools = [
  ['195049', 'typora', 'Typora'],
  ['195050', 'dida365', '滴答清单'],
  ['195051', 'obsidian', 'Obsidian'],
  ['195052', 'notion', 'Notion'],
].map(([id, code, name], index) => ({
  id,
  name,
  code,
  category: 'tool',
  iconKey: code,
  sortOrder: 186 + index,
  isEnabled: 1,
}));
const providers = [
  {
    id: '900719925474099401',
    name: '腾讯视频',
    code: 'tencent_video',
    category: 'video',
    iconKey: 'tencent_video',
    sortOrder: 0,
    isEnabled: 1,
  },
  {
    id: '900719925474099402',
    name: '网易云音乐',
    code: 'netease_music',
    category: 'music',
    iconKey: 'netease_music',
    sortOrder: 1,
    isEnabled: 1,
  },
  {
    id: '900719925474099403',
    name: '家庭共享学习平台',
    code: 'family_study',
    category: 'study',
    iconKey: null,
    sortOrder: 2,
    isEnabled: 0,
  },
  {
    id: '900719925474099404',
    name: 'Claude',
    code: 'claude',
    category: 'AI',
    iconKey: null,
    sortOrder: 3,
    isEnabled: 1,
  },
  ...tools,
];
const record = {
  id: '900719925474099410',
  name: '腾讯视频年度VIP',
  providerId: providers[0].id,
  providerName: '腾讯视频',
  providerIconKey: 'tencent_video',
  provider: '腾讯视频',
  category: 'video',
  expiryDate: '2027-10-05',
  startDate: '2026-10-05',
  price: 198,
  billingCycle: 'year',
  monthlyAmount: 16.5,
  status: 'active',
  remainingDays: '365',
  isPinned: 0,
  autoRenew: 0,
};
const fixtures = {
  '/auth/login': { accessToken: 'membership-fixture' },
  '/user/info': {
    id: '1',
    userId: '1',
    username: 'fixture',
    realName: '测试用户',
    roles: ['admin'],
    homePath: '/profile?tab=admin-categories',
  },
  '/auth/codes': ['admin'],
  '/userDictType/dictTypeEnum': [
    { value: 'exercise_type', label: '运动类型', maxLevel: 2 },
  ],
  '/userDictData/admin/query': { items: [], total: 0 },
  '/menu/all': [
    {
      name: 'System',
      path: '/system',
      component: 'BasicLayout',
      meta: { title: '系统管理', menuId: '1900' },
      children: [
        {
          name: 'UserCenter',
          path: '/system/user',
          component: 'system/user/index',
          meta: { title: '用户中心', menuId: '1901' },
        },
      ],
    },
    {
      name: 'FixtureLayout',
      path: '/fixture',
      component: 'BasicLayout',
      meta: { title: '生活' },
      children: [
        {
          name: 'Membership',
          path: '/membership',
          component: '/membership/index',
          meta: { title: '会员' },
        },
      ],
    },
  ],
  '/auth/secondary-lock/menus': [],
  '/message/unread-count': { count: 0 },
  '/message/list': [],
  '/message/page': { items: [], total: 0 },
  '/menu/visuals': { menus: [], cards: {} },
  '/menu/preferences': { menus: [], hiddenMenuIds: [] },
  '/auth/wechat/web/capabilities': { enabled: false },
  '/membership/list': [
    record,
    {
      ...record,
      id: '900719925474099411',
      name: '模拟自动续费',
      autoRenew: 1,
      status: 'renewing',
      expiryDate: '2026-10-09',
      remainingDays: '4',
    },
    {
      ...record,
      id: '900719925474099412',
      name: '模拟手动续费',
      status: 'expiring',
      expiryDate: '2026-10-10',
      remainingDays: '5',
    },
  ],
  '/membership/stats': {
    activeCount: 1,
    expiringCount: 1,
    renewingCount: 1,
    expiredCount: 0,
    expiringThisMonthCount: 1,
    renewingThisMonthCount: 1,
    monthlyAmount: 49.5,
  },
  '/membership/providers': providers.filter((p) => p.isEnabled === 1),
  '/membership/provider-icons': [
    {
      key: 'tencent_video',
      name: '腾讯视频',
      url: '/api/membership/provider-icons/tencent_video',
    },
    {
      key: 'netease_music',
      name: '网易云音乐',
      url: '/api/membership/provider-icons/netease_music',
    },
  ],
};
await page.route('**/api/**', (route) => {
  const pathname = new URL(route.request().url()).pathname;
  if (!pathname.startsWith('/api/')) return route.fallback();
  errors.push(`未声明模拟接口 ${pathname}`);
  return route.fulfill({ status: 400, json: { code: 1, message: '未声明模拟接口' } });
});
for (const [path, data] of Object.entries(fixtures))
  for (const suffix of ['', '?*'])
    await page.route(`**/api${path}${suffix}`, (r) =>
      r.fulfill({ json: { code: 0, data } }),
    );
const writes = [];
await page.route('**/api/system/membership-providers', async (r) => {
  if (r.request().method() === 'GET')
    return r.fulfill({ json: { code: 0, data: providers } });
  const data = r.request().postDataJSON();
  const saved = { ...data, code: 'custom_fixture', id: '900719925474099420' };
  providers.push(saved);
  writes.push({ method: 'POST', data });
  return r.fulfill({ json: { code: 0, data: saved } });
});
await page.route('**/api/system/membership-providers/*', async (r) => {
  const id = new URL(r.request().url()).pathname.split('/').at(-1);
  const idx = providers.findIndex((p) => p.id === id);
  const method = r.request().method();
  if (method === 'DELETE') {
    providers.splice(idx, 1);
    writes.push({ method, id });
    return r.fulfill({ json: { code: 0, data: null } });
  }
  const data = r.request().postDataJSON();
  const saved = { ...data, code: providers[idx].code, id };
  providers[idx] = saved;
  writes.push({ method, id, data });
  return r.fulfill({ json: { code: 0, data: saved } });
});
await page.route('**/api/membership', (r) => {
  const data = r.request().postDataJSON();
  writes.push({ method: 'MEMBERSHIP', data });
  const selected = providers.find((p) => p.id === data.providerId);
  Object.assign(record, data, {
    providerName: selected?.name,
    providerIconKey: selected?.iconKey,
  });
  return r.fulfill({ json: { code: 0, data: record } });
});
await page.route('**/api/membership/provider-icons/*', async (r) => {
  const key = new URL(r.request().url()).pathname.split('/').at(-1);
  try {
    const body = await readFile(
      new URL(
        `../../../aio-life-server/src/main/resources/static/membership-icons/${key}.png`,
        import.meta.url,
      ),
    );
    return r.fulfill({ contentType: 'image/png', body });
  } catch {
    errors.push(`Missing logo fixture: ${key}`);
    return r.fulfill({ status: 404 });
  }
});
try {
  await page.goto(`${origin}/auth/login`);
  await page.locator('input:not([type="password"])').first().fill('fixture');
  await page.locator('input[type="password"]').fill('fixture-password');
  await page
    .locator('button')
    .filter({ hasText: /^登录$/ })
    .click();
  const directory = page.getByRole('navigation', { name: '分类管理（管理员）' });
  await directory.getByRole('button', { name: '会员平台', exact: true }).click();
  await expect(page).toHaveURL(`${origin}/profile?tab=admin-categories`);
  const tabs = page.getByRole('navigation', { name: '会员平台分类' });
  const tab = (name) => tabs.getByRole('button', { name: new RegExp('^' + name) });
  await expect(tab('全部')).toHaveAttribute('aria-pressed', 'true');
  await expect(tab('全部').locator('sup')).toHaveText('8');
  await expect(tab('学习').locator('sup')).toHaveText('1');
  await tab('工具').click();
  await expect(page.getByRole('button', { name: '编辑腾讯视频' })).toHaveCount(0);
  const search = page.getByPlaceholder('搜索平台');
  await search.fill('TENCENT');
  await expect(tab('视频').locator('sup')).toHaveText('1');
  await expect(tab('工具').locator('sup')).toHaveText('0');
  await expect(page.getByText('没有匹配的会员平台')).toBeVisible();
  await tab('视频').click();
  await expect(page.getByRole('button', { name: '编辑腾讯视频' })).toBeVisible();
  await search.clear();
  await page
    .getByText('登录成功', { exact: true })
    .waitFor({ state: 'hidden' });
  await page.getByRole('button', { name: '编辑腾讯视频', exact: true }).click();
  const modal = page.locator('.ant-modal:visible');

  assert.equal(await modal.locator('#form_item_code').count(), 0);
  await modal.locator('input').first().fill('腾讯视频测试');
  await modal.locator('[data-modal-confirm]').click();
  await page
    .getByRole('button', { name: '编辑腾讯视频测试', exact: true })
    .waitFor();
  assert.equal(writes.at(-1).id, '900719925474099401');
  assert.equal('code' in writes.at(-1).data, false);
  assert.equal(providers[0].code, 'tencent_video');
  await page.getByRole('switch', { name: '停用腾讯视频测试' }).click();
  await page.getByRole('switch', { name: '启用腾讯视频测试' }).waitFor();
  assert.equal(writes.at(-1).data.isEnabled, 0);
  await page.getByRole('button', { name: '新增会员平台', exact: true }).click();
  await expect(modal.locator('.ant-select-selection-item').first()).toHaveText('视频');
  await modal.locator('#form_item_name').fill('自建平台');
  assert.equal(await modal.locator('#form_item_code').count(), 0);
  await modal.locator('[data-modal-confirm]').click();
  await page
    .getByRole('button', { name: '编辑自建平台', exact: true })
    .waitFor();
  assert.equal(writes.at(-1).method, 'POST');
  assert.equal(writes.at(-1).data.category, 'video');
  await expect(tab('视频').locator('sup')).toHaveText('2');
  assert.equal('code' in writes.at(-1).data, false);
  assert.equal(writes.at(-1).data.iconKey, null);
  await page.getByRole('button', { name: '删除自建平台', exact: true }).click();
  await page
    .locator('.ant-popconfirm')
    .getByRole('button', { name: /确\s*定/ })
    .click();
  await page
    .getByRole('button', { name: '编辑自建平台', exact: true })
    .waitFor({ state: 'hidden' });
  assert.equal(writes.at(-1).method, 'DELETE');
  await expect(tab('视频').locator('sup')).toHaveText('1');
  await tab('全部').click();

  for (const width of [390, 820, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    for (const dark of [false, true]) {
      await page.evaluate(
        async ({ dark, module }) => {
          const { updatePreferences } = await import(module);
          updatePreferences({ theme: { mode: dark ? 'dark' : 'light' } });
        },
        { dark, module: preferencesModule },
      );
      await page.waitForTimeout(150);
      await page.screenshot({
        path: `${output}/admin-${width}-${dark ? 'dark' : 'light'}.png`,
        fullPage: true,
      });
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        ),
        false,
      );
      await page
        .getByRole('button', { name: '新增会员平台', exact: true })
        .click();
      await modal.locator('input').first().waitFor();
      await page.waitForTimeout(350);
      await page.screenshot({
        path: `${output}/editor-${width}-${dark ? 'dark' : 'light'}.png`,
        fullPage: true,
      });
      const box = await modal.boundingBox();
      assert.ok(box.x >= 0 && box.x + box.width <= width + 1);
      await modal.getByRole('button', { name: /取\s*消/ }).click();
    }
  }
  await page.setViewportSize({ width: 820, height: 1000 });
  await page.goto(`${origin}/membership`);
  const overview = page.getByLabel('订阅概览');
  await page.getByText('4 天后续费', { exact: true }).waitFor();
  await overview.getByText('1 / 1', { exact: true }).waitFor();
  assert.deepEqual(await overview.locator('dd').allInnerTexts(), [
    '1',
    '1 / 1',
    '1',
    '1',
  ]);
  await page.getByText('2026-10-09 预计续费', { exact: true }).waitFor();
  assert.equal(await page.getByText('自动续费', { exact: true }).count(), 0);
  assert.equal(await page.getByText('即将续费', { exact: true }).count(), 2);
  assert.equal(await page.getByText('即将到期', { exact: true }).count(), 2);
  const renewing = overview.getByRole('button', { name: '即将续费 1' });
  const expiring = overview.getByRole('button', { name: '即将到期 1' });
  // 点击统计数字，确认整个状态区域都可操作。
  const renewalCount = await overview.locator('dd').nth(3).boundingBox();
  await page.mouse.click(
    renewalCount.x + renewalCount.width / 2,
    renewalCount.y + renewalCount.height / 2,
  );
  await page
    .getByText('模拟手动续费', { exact: true })
    .waitFor({ state: 'hidden' });
  await page.getByText('模拟自动续费', { exact: true }).waitFor();
  assert.equal(await renewing.getAttribute('aria-pressed'), 'true');
  await page.screenshot({ path: `${output}/selected-status.png` });
  await expiring.press('Enter');
  await page.getByText('模拟手动续费', { exact: true }).waitFor();
  assert.equal(await renewing.getAttribute('aria-pressed'), 'false');
  await overview.getByRole('button', { name: '生效中 1' }).click();
  await page.getByText(record.name, { exact: true }).waitFor();
  assert.equal(
    await page.getByText('模拟手动续费', { exact: true }).count(),
    0,
  );
  await overview.getByRole('button', { name: '生效中 1' }).click();
  await page.getByText('模拟自动续费', { exact: true }).waitFor();
  assert.equal(
    await overview.getByRole('button', { pressed: true }).count(),
    0,
  );
  await page.getByText(record.name, { exact: true }).click();
  await modal.locator('.ant-select').first().click();
  const categoryTool = page
    .locator('.ant-select-dropdown:visible .ant-select-item-option')
    .filter({ hasText: '工具' });
  await categoryTool.click();
  await categoryTool.waitFor({ state: 'hidden' });
  await modal.locator('.ant-select').nth(1).click();
  const toolOptions = page.locator(
    '.ant-select-dropdown:visible .ant-select-item-option',
  );
  await toolOptions.filter({ hasText: 'Notion' }).waitFor();
  const toolLabels = await toolOptions.allTextContents();
  assert.deepEqual(
    toolLabels.map((text) => text.trim()),
    tools.map(({ name }) => name),
  );
  for (const { name } of tools) {
    await toolOptions
      .filter({ hasText: name })
      .locator('img')
      .evaluate((image) => image.decode());
  }
  await page.screenshot({
    path: `${output}/category-tool.png`,
    animations: 'disabled',
  });
  const typora = toolOptions.filter({ hasText: 'Typora' });
  await typora.click();
  await typora.waitFor({ state: 'hidden' });
  assert.match(await modal.locator('.ant-select').nth(1).innerText(), /Typora/);
  await modal.locator('.ant-select').first().click();
  await categoryTool.hover();
  await page.mouse.wheel(0, -600);
  await page
    .locator('.ant-select-dropdown:visible .ant-select-item-option')
    .filter({ hasText: /\bAI\b/ })
    .click();
  for (const width of [390, 820, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    for (const dark of [false, true]) {
      await page.evaluate(
        async ({ dark, module }) => {
          const { updatePreferences } = await import(module);
          updatePreferences({ theme: { mode: dark ? 'dark' : 'light' } });
        },
        { dark, module: preferencesModule },
      );
      await modal.locator('.ant-select').nth(1).click();
      const options = page
        .locator('.ant-select-dropdown:visible')
        .last()
        .locator('.ant-select-item-option');
      await options.filter({ hasText: 'Claude' }).waitFor();
      const optionLabels = await options
        .locator('.ant-select-item-option-content')
        .allTextContents();
      assert.deepEqual(
        optionLabels.map((text) => text.trim()),
        ['Claude'],
      );
      await page.screenshot({
        path: `${output}/category-AI-${width}-${dark ? 'dark' : 'light'}.png`,
        fullPage: true,
      });
      await modal.locator('#form_item_name').click();
      await options.waitFor({ state: 'hidden' });
    }
  }
  await modal.locator('.ant-select').first().click();
  await page
    .locator('.ant-select-dropdown:visible .ant-select-item-option')
    .filter({ hasText: '音乐' })
    .click();
  await modal.locator('.ant-select').nth(1).click();
  assert.equal(
    await page
      .locator('.ant-select-dropdown:visible .ant-select-item-option')
      .filter({ hasText: '腾讯视频' })
      .count(),
    0,
  );
  await page
    .locator('.ant-select-item-option')
    .filter({ hasText: '网易云音乐' })
    .click();
  const selectedCategory = await modal
    .locator('.ant-select')
    .first()
    .innerText();
  assert.ok(selectedCategory.includes('音乐'));
  await modal.getByRole('switch', { name: '固定到首页' }).click();
  await modal.locator('[data-modal-confirm]').click();
  await page.waitForTimeout(300);
  assert.equal(writes.at(-1).data.providerId, providers[1].id);
  assert.equal(writes.at(-1).data.category, 'music');
  assert.equal(writes.at(-1).data.isPinned, 1);
  await page.getByLabel('已固定到首页').waitFor();
  for (const width of [390, 820, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    for (const dark of [false, true]) {
      await page.evaluate(
        async ({ dark, module }) => {
          const { updatePreferences } = await import(module);
          updatePreferences({ theme: { mode: dark ? 'dark' : 'light' } });
        },
        { dark, module: preferencesModule },
      );
      await page.waitForTimeout(150);
      await page.screenshot({
        path: `${output}/records-${width}-${dark ? 'dark' : 'light'}.png`,
        fullPage: true,
      });
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        ),
        false,
      );
    }
  }
  assert.deepEqual(errors, []);
  console.log(
    JSON.stringify({ screenshots: 26, writes: writes.length, errors }, null, 2),
  );
} catch (error) {
  await page.screenshot({ path: `${output}/failure.png`, fullPage: true });
  console.error(JSON.stringify({ url: page.url(), errors }));
  throw error;
} finally {
  await browser.close();
}
