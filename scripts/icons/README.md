# 图标本地化

## 应用图标

[pwa-source.svg](../../apps/web-antd/public/pwa-source.svg) 是 Web、移动端和 Chrome 插件的应用图标原稿。登录页、产品介绍和导航直接引用它。修改后在 Web 仓库根目录运行以下命令。

```bash
pnpm --filter @vben/web-antd run pwa-assets               # 只生成 Web 图标和 favicon
pnpm --filter @vben/web-antd run pwa-assets --all         # 同步到同级的移动端和 Chrome 插件仓库
pnpm --filter @vben/web-antd run pwa-assets --all --check # 只比对三端资源
```

Android、H5、微信小程序内的登录图和插件保留原稿圆角。iOS、Apple Touch 和可裁切的 PWA 图标用不透明黑底。微信小程序的账号头像不在代码包内。

## 业务图标

配置入口为 `scripts/icons/local-icons.config.json`。

- `collections`：整集本地化，分别打包，首次打开选择器或展示该集合未预置的图标时按需加载。集合自动加入各业务页面的选择器。
- `icons`：需要首屏直接可用的图标名称，生成精简基础包，包含别名依赖。初始清单来自 2026-09-26 的数据库只读盘点，共 70 个外部图标。
- 自定义 `svg:*` 继续由现有 SVG 注册逻辑处理。其他集合仍允许在线选择，不保证之后新增的在线图标离线可用。

## 纪念日图标

`anniversary` 指向 `apps/web-antd/src/constants/anniversary-icons.json`。`base` 收录原有 32 项，标记 `quick` 的 10 项用于快捷选择。`base` 与 `groups` 合计 192 个常用图标，再合并 `library` 组成 1,512 个 Phosphor 双色图标。每项的 `icon` 是最长 20 字符的存储值，已有值不能随图形名称或排序变更。原有 32 项保持 Emoji 值，其余按清单使用固定标识。

原有 32 个图形随基础包提供，其他图形在打开图库或展示对应记录时按需加载。这个子集不加入通用图标选择器。更新清单后执行 `pnpm icons:generate` 和 `pnpm icons:check`，再在移动端执行 `npm run icons:sync` 和 `npm run icons:check`。筛选逻辑由 `anniversary-picker.ts` 同步到移动端。

## 新增单个图标或集合

1. 在 `icons` 添加完整名称（如 `mdi:run`），或在 `collections` 添加集合前缀（如 `tabler`）。集合必须存在于固定版本的 `@iconify/json` 中。
2. 执行 `pnpm icons:generate`。脚本校验名称、递归保留别名依赖、去重、保留来源许可信息，并打印原始和 gzip 体积。名称校验失败时不会覆写已有资源。
3. 执行 `pnpm icons:check`，确认生成资源与配置和依赖版本一致。提交配置与 `packages/@core/base/icons/src/local-icons/generated/`，构建发布后生效。根目录 `pnpm build` 自动执行此检查。

请勿手工编辑生成目录。只有构建后的本地资源被部署，浏览器才获得新增图标；数据库写入一个图标名称不会自动修改静态资源。`@iconify/json` 仅用于构建工具，不在运行时请求 npm 或第三方目录。

## 只读检查数据库覆盖

```bash
# Python 3.9+，首次使用安装依赖（可在虚拟环境中运行）
python3 -m pip install 'psycopg[binary]'
pnpm icons:check-db
# 自定义配置文件；现有环境变量仍优先
pnpm icons:check-db --env-file /path/to/.env
```

默认读取前端仓库上一级 `.env`，使用 `AIO_LIFE_DB_URL`（host:port）、`AIO_LIFE_DB_PASSWORD`，可选 `AIO_LIFE_DB_USERNAME`（默认 aio_life）、`AIO_LIFE_DB_NAME`（默认 aio_life）、`AIO_LIFE_DB_SSLMODE`（默认 prefer）。脚本不输出密码或连接地址。

检查使用数据库只读事务，覆盖所有名称含 `icon` 的字段，以及 `sys_menu.meta.icon`，排除逻辑删除记录；按实际生成资源核对名称，识别本地 SVG，跳过 Emoji、衣柜内部标识等非 Iconify 值。不扫描任意业务文本中的潜在图标，也不修改数据库或配置。

退出码：0 表示已全部覆盖；1 表示存在遗漏（输出名称及来源字段）；2 表示执行失败。将遗漏图标加入清单后重新生成即可。该检查需要显式执行，不会在普通构建中连接数据库。
