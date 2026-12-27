import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { argv } from 'node:process';
import { fileURLToPath } from 'node:url';

import { createSharp, generateFavicon } from '@vite-pwa/assets-generator/api';

const web = fileURLToPath(new URL('../public/', import.meta.url));
const source = await readFile(resolve(web, 'pwa-source.svg'));
const check = argv.includes('--check');

async function output(file, data) {
  if (check) {
    if (!data.equals(await readFile(file))) {
      throw new Error(`图标与原稿不一致：${file}`);
    }
    return;
  }
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, data);
}

async function png(file, size, opaque = false) {
  // 系统会裁切 iOS、Apple Touch 和 maskable 图标，黑底铺满四角。
  const image = await createSharp(
    'none',
    source,
    size,
    opaque ? '#000' : 'transparent',
  );
  if (opaque) image.removeAlpha();
  await output(file, await image.png({ compressionLevel: 9 }).toBuffer());
}

for (const size of [64, 192, 512]) {
  await png(resolve(web, `pwa-${size}x${size}.png`), size);
}
await png(resolve(web, 'apple-touch-icon-180x180.png'), 180, true);
await png(resolve(web, 'maskable-icon-512x512.png'), 512, true);
const favicon = await createSharp('none', source, 48, 'transparent');
await output(
  resolve(web, 'favicon.ico'),
  await generateFavicon('png', await favicon.png().toBuffer()),
);

// 默认只更新 Web。显式传入 --all 时从同一份 SVG 同步相邻仓库。
if (argv.includes('--all')) {
  const mobile = resolve(web, '../../../../aio-life-mobile/src');
  const plugin = resolve(web, '../../../../aio-life-chrome-plugin');
  const readJson = async (root) =>
    JSON.parse(await readFile(resolve(root, 'manifest.json'), 'utf8'));
  const manifest = await readJson(mobile);
  const android = manifest['app-android'].distribute.icons;
  const { action, icons } = await readJson(plugin);

  await png(resolve(mobile, 'static/logo.png'), 64);
  await png(resolve(mobile, 'static/login-logo.png'), 128);
  await png(resolve(mobile, 'app-resources/icons/ios/AppIcon.png'), 1024, true);
  const sizes = { hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };
  for (const [density, size] of Object.entries(sizes)) {
    await png(resolve(mobile, android[density]), size);
  }
  const paths = new Map();
  for (const table of [icons, action.default_icon]) {
    for (const [size, file] of Object.entries(table)) {
      paths.set(file, Number(size));
    }
  }
  for (const [file, size] of paths) {
    await png(resolve(plugin, file), size);
  }
}
