# 产品介绍页 · 海岸版

本目录完整保留了海岸版的页面、组件、文案和图片。当前 `/intro` 使用[原版](../../views/intro/index.vue)。海岸版放在 `views` 目录外，避免被动态菜单的页面扫描收录。

## 切换版本

在 [core.ts](../../router/routes/core.ts) 找到 `ProductIntro`，只替换 `component` 的导入路径，保留 `/intro` 和原有访问权限。

| 版本         | 组件路径                           |
| ------------ | ---------------------------------- |
| 原版（当前） | `#/views/intro/index.vue`          |
| 海岸版       | `#/variants/intro-coast/index.vue` |

启用海岸版后，打开 `/intro` 可以看到「把时间，留给喜欢的事。」和四个时间点。用「查看时迹」检查示例界面。发布前在 Web 仓库根目录执行 `pnpm run build:antd`。

海岸版中的产品截图来自实际页面，使用示例数据。四张生活场景图用于介绍页展示。
