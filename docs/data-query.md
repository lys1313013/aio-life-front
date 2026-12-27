# 查询工作台与数据模型

Web 菜单位于「AI 接入」分组，由业务后端 `/menu/all` 下发：

| 页面 | 路径 | 功能 |
| --- | --- | --- |
| 查询工作台 | `/query/workbench` | 时迹和月收入支持表单查询。GraphQL 模式支持字段选择、编辑、验证、执行和表格 / JSON 结果 |
| 数据模型 | `/query/models` | 关系图 / 列表、字段搜索、字段类型与语义、可空性、筛选 / 排序 / 汇总能力、关联、范围限制和 SDL |
| 数据库关系图谱 | `/query/schema` | 管理员浏览业务表和字段，查看 2D / 3D 全景并管理逻辑关系 |
| 统计视图 | `/query/views` | 管理员配置主表、关联、日期、开放字段、聚合方式及固定条件，预览后发布给目标使用 |

统计视图通过业务后端 `/api/statistics` 管理和查询。管理员入口由 V20261223_04 注册，仅 Web 展示。普通账号可在一次性目标和周期目标中选择已发布的数据源。详见[周期目标与统计视图](../../docs/周期目标与统计视图.md)。

时迹和月收入默认进入表单查询。可选择显示列和排序，按包含首尾的日期或月份范围、关联分类或类型的完整名称筛选，并填写时长或税前金额上下限。关联名称以普通列显示。表格每页显示 20 条，翻页由服务端查询，遵循 Query 的偏移上限。

模型详情通过 `dataset`、`detail=1` 参数定位。模型与工作台可相互跳转，字段详情可带字段进入新查询。两页使用 `fullPathKey=false`，模型切换不新建标签页，离开后不缓存业务结果。GraphQL 模式的字段勾选用于单个明细查询，复杂查询和汇总可直接编辑。该模式的表格分页浏览本次已返回结果，查询的 `limit` / `offset` 在编辑器中调整。

## 接入与菜单

1. 工作台和数据模型已在后端[系统菜单种子](../../aio-life-server/sql/migrations/V20261110_02_006__menus.sql)中注册。按[统一 Flyway 流程](../../aio-life-server/docs/数据库初始化与验证.md)核对结构和菜单，部署后重新登录或刷新导航。
2. 同步部署含结构化模型元数据的 Query 网关。模型页从 `GET /api/v1/model-overview` 一次读取获准模型的总览；关系图、字段名和中文名搜索、列表及侧栏均使用这次响应。打开详情或通过链接直达时只取目标数据集描述。工作台继续使用轻量目录接口。
3. Vite 默认将 `/query-api` 代理到本机 `127.0.0.1:45680`。`VITE_GLOB_QUERY_URL` 是构建时配置，默认 `/query-api`。
4. [统一编排](../../README.md#镜像编排)由[入口网关](../../nginx/gateway.conf)把 `/query-api/api/v1/` 改写为 `/api/v1/`，直接转发给在线 Query 实例。单独部署 [Web 镜像](../scripts/deploy/nginx.conf)时，需保证 Web 可通过 Docker DNS 访问 `aio-life-query:45680`，或提供等价的同源 REST 代理。不要公开内部鉴权接口。

请求使用当前登录 Bearer，Query 的 `rscode: "0"` 与业务后端 `code: 0` 分别解包。沿用现有 Token 刷新。查询工作台和数据模型页面可分别设置展示锁。Query API 及独立 Query MCP 核验 Bearer 凭据和账号归属，向当前账号提供已发布模型。

字段类型以实际 SDL 为准，例如日期和 ID 的 GraphQL 类型为 `String`，不虚构 `Date` / `ID` 标量；字段可空性和单位来自服务端模型。数据模型的关联只展示对外公开的 GraphQL 字段。查询结果中的 ID、金额和汇总字符串保持原值，不转为 JavaScript 数字。

## 数据库关系图谱

页面和业务后端 `/api/query/schema` 接口均要求 `admin` 角色。表名、注释、字段类型、可空性和主键来自 PostgreSQL，逻辑关系保存在 `query_schema_relation`。初始关系见[图谱种子](../../aio-life-server/sql/migrations/V20261118_12__query_schema_relation.sql)，后续以版本迁移和管理员维护结果为准。

- **总览**显示业务表、字段和逻辑关系统计。按已配置的关系自动分组，选择分组可打开相应的业务表目录。
- **全景图**默认进入单层环形视图，沿用原型的圆区和带方向的曲线，支持拖动、缩放和按表定位。可用 `/query/schema?view=ring&table=movie` 直接定位影视表。星系视图支持 2D、带独立深度坐标的 3D、拖动旋转和连线流光。“user_id 降权”将 `user_id` 归属边的布局权重降至 0.15，“所有关系等权”将全部边设为 1。颜色由图的连接关系计算；两种模式都保留全部有效关系。
- **业务表**可按关系分组、物理名、注释或字段查找。图谱显示优先采用表注释，详情保留物理表名和完整注释。
- **局部关系**按中心表展示传入、传出和自关联，可显示用户归属，并查看字段映射、匹配条件和业务说明。可从业务表或全景图的所选表详情进入。
- **关系配置**支持同时匹配多组字段、加上等值或空值条件，并以说明记录复杂的业务规则。表或字段改名后，刷新可在关系配置中检查并修正无效关系。

关系配置供图谱展示。GraphQL 的可查询字段、关联和访问范围仍由 Query 网关的发布模型管理。

## 本地验证

```bash
pnpm --filter @vben/web-antd typecheck
pnpm exec vitest run apps/web-antd/src/views/data-query/query-document.test.ts --dom
pnpm --filter @vben/web-antd build

# 先在独立终端启动开发服务器；无真实业务读写。
pnpm --filter @vben/web-antd exec vite --mode development --host 127.0.0.1 --port 5671 --strictPort
QUERY_WEB_ORIGIN=http://127.0.0.1:5671 node scripts/e2e/data-query.mjs
```

浏览器脚本需要已安装的 Playwright Chromium，使用公开模型快照和虚构数据，覆盖手机 / 平板 / 桌面、深浅主题、变量错误、查询验证、执行、空结果、单条、多条、失败重试、长文本和刷新布局稳定；截图保存在 `node_modules/.cache/data-query/`。快照仅供测试，不作为页面元数据来源，也不代表真实账号联调通过。
