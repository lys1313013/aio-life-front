import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { mkdir } from 'node:fs/promises';

import { chromium, expect } from '@playwright/test';

const origin = process.env.WARDROBE_WEB_ORIGIN || 'http://127.0.0.1:5666';
const output = 'node_modules/.cache/wardrobe-photo';
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  channel: process.env.CI ? undefined : 'chrome',
});
const page = await browser.newPage({ viewport: { width: 1440, height: 940 } });
const preferences = `/@fs${
  new URL('../../packages/@core/preferences/src/index.ts', import.meta.url)
    .pathname
}`;
const button = (ctx, name) => ctx.getByRole('button', { name, exact: true });
const attachmentKey = (i) =>
  `b3863ef5-d24e-4120-964e-${String(i).padStart(12, '0')}`;

const item = {
  id: '9223372036854775701',
  name: '蓝色外套',
  fileId: attachmentKey(0),
  status: '1',
  rating: 0,
  isPinned: 0,
  season: [],
};

const mocks = {
  '/auth/login': { accessToken: 'wardrobe-test' },
  '/user/info': {
    id: '1',
    userId: '1',
    username: 'fixture',
    realName: '模拟用户',
    roles: ['admin'],
    homePath: '/wardrobe',
  },
  '/auth/codes': ['admin'],
  '/menu/all': [
    {
      name: 'Goods',
      path: '/goods',
      component: 'BasicLayout',
      meta: { title: '物品' },
      children: [
        {
          name: 'Wardrobe',
          path: '/wardrobe',
          component: '/wardrobe/index',
          meta: { title: '衣橱' },
        },
      ],
    },
  ],
  '/auth/secondary-lock/menus': [],
  '/menu/visuals': { menus: [], cards: {} },
  '/menu/preferences': { menus: [], hiddenMenuIds: [] },
  '/auth/wechat/web/capabilities': { enabled: false },
  '/message/unread-count': { count: 0 },
  '/message/list': [],
  '/message/page': { items: [], total: 0 },
  '/wardrobe/categories': [],
  '/wardrobe/items': {
    items: [item],
    total: 1,
    seasonCount: { 春: 0, 夏: 0, 秋: 0, 冬: 0 },
    totalValue: 0,
    usedCategoryIds: [],
  },
};
const errors = [];

const deletes = [];
const uploads = [];
const writes = [];
let failSave = true;
let failUpload = true;
let releaseUpload;
let delayUpload = false;
page.on('pageerror', (e) => errors.push(e.message));
await page.route(`${origin}/api/**`, async (route) => {
  const req = route.request();
  const url = new URL(req.url());
  const path = url.pathname.slice(4);

  const ok = (data) =>
    route.fulfill({ json: { code: 0, message: null, data } });
  const fail = (message) =>
    route.fulfill({ json: { code: 1, message, data: null } });
  if (path === '/file/upload') {
    const form = await new Response(req.postDataBuffer(), {
      headers: { 'Content-Type': req.headers()['content-type'] },
    }).formData();
    const file = form.get('file');
    const id = attachmentKey(uploads.length + 1);
    uploads.push({
      id,
      type: form.get('bizType'),
      bytes: Buffer.from(await file.arrayBuffer()),
    });
    if (delayUpload)
      await new Promise((resolve) => {
        releaseUpload = resolve;
      });
    if (failUpload) return fail('上传失败');
    return ok({ id });
  }
  if (path.startsWith('/wardrobe/draft-photos/') && req.method() === 'DELETE') {
    if (req.headers().authorization !== 'Bearer wardrobe-test')
      errors.push('草稿清理缺少鉴权');
    deletes.push(path.split('/').at(-1));
    return ok(null);
  }
  if (path.startsWith('/file/preview/')) {
    return route.fulfill({ contentType: 'image/png', body: png });
  }
  if (
    path === `/wardrobe/items/${item.id}` ||
    (path === '/wardrobe/items' && req.method() === 'POST')
  ) {
    if (req.method() === 'GET') return ok(item);
    writes.push(req.postDataJSON());
    if (failSave) return fail('模拟保存失败');
    return ok(null);
  }
  if (Object.hasOwn(mocks, path)) return ok(mocks[path]);
  errors.push(`${req.method()} ${path}`);
  return fail('未声明的模拟接口');
});

const png = Buffer.from(
  await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 900;
    canvas.height = 600;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#bf5d50';
    ctx.fillRect(0, 0, 450, 600);
    ctx.fillStyle = '#184990';
    ctx.fillRect(450, 0, 450, 600);
    ctx.fillStyle = '#91bcff';
    ctx.fill(
      new Path2D(
        'M620 118 Q675 200 730 118 L855 196 805 283 778 254 778 484 572 484 572 254 545 283 495 196Z',
      ),
    );
    return canvas.toDataURL().split(',')[1];
  }),
  'base64',
);
const crop = page.getByRole('dialog', { name: '裁剪衣物照片' });
const form = page.locator('.ant-modal:visible').first();
const choose = async (name) => {
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    button(form, name).click(),
  ]);
  await chooser.setFiles({
    name: 'shirt.png',
    mimeType: 'image/png',
    buffer: png,
  });
  await expect(button(crop, '确认裁剪')).toBeEnabled();
};
const cancel = (ctx) =>
  ctx.locator('.app-modal-actions-primary button').first().click();
const save = form.locator('[data-modal-confirm]');
async function viewport(width, height, mode, name) {
  await page.setViewportSize({ width, height });
  await page.evaluate(
    async ({ mode, preferences }) => {
      const { updatePreferences } = await import(preferences);
      updatePreferences({ theme: { mode } });
    },
    { mode, preferences },
  );
  await page.waitForFunction(
    (dark) => document.documentElement.classList.contains('dark') === dark,
    mode === 'dark',
  );
  await expect
    .poll(() =>
      page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    )
    .toBe(true);
  await page.screenshot({
    path: `${output}/${name}.png`,
    animations: 'disabled',
  });
}
try {
  page.setDefaultTimeout(15_000);
  await page.goto(`${origin}/auth/login`);
  await page.locator('input:not([type="password"])').first().fill('fixture');
  await page.locator('input[type="password"]').fill('fixture-password');
  await page
    .locator('button')
    .filter({ hasText: /^登录$/ })
    .click();
  await page.waitForURL('**/wardrobe', { timeout: 60_000 });
  await page
    .getByText('登录成功', { exact: true })
    .waitFor({ state: 'hidden' });
  await page.locator('.global-floating-btn').click();
  await form.locator('input').first().fill('蓝色短袖');
  await viewport(1440, 940, 'light', 'new');
  await choose('上传衣物照片');
  const frame = crop.locator('.crop-frame');
  await viewport(1440, 940, 'light', 'center');
  await frame.hover();
  await page.mouse.wheel(0, -120);
  await expect(crop.getByText('110%')).toBeVisible();
  await crop.getByText('重置').click();
  await expect(crop.getByText('100%')).toBeVisible();
  const box = await frame.boundingBox();
  const touch = await page.context().newCDPSession(page);
  const gesture = (type, ...offsets) =>
    touch.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: offsets.map((dx, id) => ({
        x: box.x + box.width / 2 + dx,
        y: box.y + box.height / 2,
        id,
      })),
    });
  await gesture('touchStart', -40, 40);
  await gesture('touchMove', -80, 80);
  await gesture('touchEnd');
  await touch.detach();
  await expect(crop.getByText('200%')).toBeVisible();
  await crop.getByRole('slider').press('End');
  await expect(crop.getByText('400%')).toBeVisible();
  await crop.getByText('重置').click();
  await page.mouse.move(box.x + box.width * 0.9, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + 10, box.y + box.height / 2, { steps: 8 });
  await page.mouse.up();
  await viewport(768, 920, 'dark', 'drag');
  await viewport(390, 844, 'light', 'phone');
  assert.equal(uploads.length, 0);
  await button(crop, '确认裁剪').click();
  await expect(button(form, '重试上传衣物照片')).toBeVisible();
  await expect(save).toBeDisabled();
  await viewport(390, 844, 'dark', 'failed');
  failUpload = false;
  await button(form, '重试上传衣物照片').click();
  await expect(save).toBeEnabled();
  assert.equal(uploads[1].type, 'wardrobe_item_cover');
  assert.deepEqual(uploads[1].bytes, uploads[0].bytes);
  const [width, height, red, , blue] = await page.evaluate(async (base64) => {
    const photo = new Image();
    photo.src = `data:image/jpeg;base64,${base64}`;
    await photo.decode();
    const ctx = document.createElement('canvas').getContext('2d');
    ctx.drawImage(photo, 0, 0, 30, 40);
    return [photo.width, photo.height, ...ctx.getImageData(2, 2, 1, 1).data];
  }, uploads[1].bytes.toString('base64'));
  assert.deepEqual([width, height], [1200, 1600]);
  assert.ok(blue > red);
  await viewport(1440, 940, 'light', 'result');
  await button(form, '预览衣物照片').press('Enter');
  await expect(page.locator('.ant-image-preview:visible')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(page.locator('.ant-image-preview:visible')).toHaveCount(0);
  await button(form, '裁剪衣物照片').click();
  await expect(button(crop, '确认裁剪')).toBeEnabled();
  await cancel(crop);
  await expect(crop).toHaveCount(0);
  assert.equal(uploads.length, 2);
  await choose('更换照片');
  await button(crop, '用原图').click();
  await expect(save).toBeEnabled();
  await expect.poll(() => deletes).toEqual([attachmentKey(2)]);
  assert.deepEqual(uploads[2].bytes, png);
  await save.click();
  await expect.poll(() => writes.length).toBe(1);
  await expect(save).toBeEnabled();
  failSave = false;
  await save.click();
  await expect(form).toHaveCount(0);
  assert.equal(writes[0].fileId, attachmentKey(3));
  assert.deepEqual(writes[0], writes[1]);
  await button(page, '编辑衣物：蓝色外套').click();
  await button(form, '裁剪衣物照片').click();
  await button(crop, '确认裁剪').click();
  await expect(save).toBeEnabled();
  await button(form, '移除衣物照片').click();
  await expect
    .poll(() => deletes)
    .toEqual([attachmentKey(2), attachmentKey(4)]);
  await save.click();
  await expect(form).toHaveCount(0);
  assert.deepEqual(writes[2], { fileId: null });
  await button(page, '编辑衣物：蓝色外套').click();
  delayUpload = true;
  await choose('更换照片');
  await button(crop, '用原图').click();
  await expect.poll(() => !!releaseUpload).toBe(true);
  await expect(save).toBeDisabled();
  await cancel(form);
  await expect(form).toHaveCount(0);
  releaseUpload();
  await expect
    .poll(() => deletes)
    .toEqual([attachmentKey(2), attachmentKey(4), attachmentKey(5)]);
  delayUpload = false;
  await page.locator('.global-floating-btn').click();
  await expect(button(form, '上传衣物照片')).toBeVisible();
  await page.evaluate(
    (bytes) => {
      const clipboardData = new DataTransfer();
      clipboardData.items.add(
        new File([new Uint8Array(bytes)], 'clipboard.png', {
          type: 'image/png',
        }),
      );
      document.dispatchEvent(
        new ClipboardEvent('paste', { clipboardData, cancelable: true }),
      );
    },
    [...png],
  );
  await button(crop, '用原图').click();
  await expect(save).toBeEnabled();
  await page.reload();
  await expect
    .poll(() => deletes)
    .toEqual([2, 4, 5, 6].map((id) => attachmentKey(id)));
  assert.deepEqual(errors, []);
  console.log('衣物照片裁剪、上传重试、保存及草稿清理通过');
} catch (error) {
  await page.screenshot({ path: `${output}/error.png` });
  console.error(errors, error);
  throw error;
} finally {
  await browser.close();
}
