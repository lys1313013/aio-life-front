# AIO Life Web

本仓库是 Vue Vben Admin 的 Ant Design Vue 应用，使用 pnpm workspace 和 Turborepo。业务代码在 [apps/web-antd/src](apps/web-antd/src)，下文 `#` 指向该目录。共享框架在 `packages/`，工具配置在 `internal/`，命令和依赖版本见 [package.json](package.json)。

## 工作范围与验证

- 遵守[主仓库规范](../AGENTS.md)，独立克隆时查阅[在线规范](https://github.com/lys1313013/aio-life/blob/main/AGENTS.md)和[文档目录](https://github.com/lys1313013/aio-life/tree/main/docs)。默认中文回复，保留未提交工作。
- 只支持当前结构和契约，不保留旧数据、客户端、参数或缓存兼容分支。结构变更须新增 Flyway `V` 迁移并同步实体与两端调用方，已执行脚本不改。完整 `B` 基线由用户择时生成，保留已有库所需增量。
- 遵循主仓库[测试时机](../AGENTS.md#测试时机)。用户明确指定时按其要求执行。纯文档只检查差异和引用。范围小、风险低且结果明确的改动，默认只审阅相关代码与差异。
- 改动范围较大、涉及复杂交互、核心业务逻辑或跨模块联动，或对实现结果没有把握时，必须在交付或提交前主动进行针对性测试，必要时实际验收。按风险选择相关单元测试或 E2E。交互、布局无法通过单元测试确认时，在浏览器验证受影响的页面和状态。
- 常规类型检查、关键路径测试和构建交给推送后的 [GitHub Actions](.github/workflows/docker.yml)。保留现有 pre-push hook。报告实际执行结果、未验证范围及风险。
- 多仓库推送按[统一入口与联合检查](../docs/API参数规范.md#本地统一推送与联合检查)执行，不分别手推。

下列[开发与验证命令](README.md#开发与验证)按需在本仓库执行，遵循现有 ESLint 等配置。主应用与整个工作区的命令有区别。

| 范围 | 命令 |
| --- | --- |
| 主应用开发、构建 | `pnpm run dev:antd`、`pnpm run build:antd` |
| 应用类型、工作区类型 | `pnpm --filter @vben/web-antd typecheck`、`pnpm run check:type` |
| 代码与样式检查 | `pnpm run lint` |
| 循环依赖、依赖、类型和拼写检查 | `pnpm run check`，不包含 lint、测试或构建 |
| 单个测试 | `pnpm exec vitest run path/to/test.test.ts --dom --reporter=verbose`，持续监听时去掉 `run` |
| 单元、关键路径 | `pnpm run test:unit`、`pnpm run test:critical` |

端到端验证按场景选用 [scripts/e2e](scripts/e2e) 下的 Playwright 脚本，先确认目标服务和模拟数据配置。根命令 `pnpm run test:e2e` 只调度 Turbo，当前主应用未声明对应任务。核对实际执行的用例和断言，不能仅凭退出码报告通过。

## API 与数据

### 请求客户端

- 业务 JSON 接口使用 [`#/api/request`](apps/web-antd/src/api/request.ts) 的 `requestClient`。成功响应为 `{ code: 0, message: null, data: ... }`，成功码是整数 `0`。`responseReturn: 'data'` 已解包，直接使用返回值，不再取 `.data`。
- 文件预览和下载（含导出文件）成功时按接口处理二进制流，保留鉴权及错误处理，不对文件内容做 JSON 解包。参考[私有图片读取](apps/web-antd/src/utils/file.ts)和[导出下载](apps/web-antd/src/api/core/data-export.ts)。
- `requestClient` 和 `queryRequestClient` 自动携带 `Authorization: Bearer <token>` 和 `Accept-Language`。登录过期按配置刷新 token，失败时重新认证或退出，不在页面重复处理。
- 独立 Query 的 [REST 接口](apps/web-antd/src/api/core/data-query.ts)使用 `queryRequestClient`，成功码为 `rscode === '0'`，错误信息取 `result`。直接请求 [`/graphql`](../aio-life-query/README.md#graphql-http) 时按 `data`、`errors`、`extensions` 处理响应，不能套用 REST 的 `rscode` 解包逻辑。
- 业务后端仅需原始响应时使用 `baseRequestClient`，它没有上述业务拦截器和 GET 重试。

### 错误提示与重试

- `requestClient` 和 `queryRequestClient` 通过 `errorMessageResponseInterceptor` 统一提示业务错误和 HTTP 错误。对已提示的异常，页面只做回滚、重置或恢复，禁止再次 `message.error`。
- 独立 `fetch` 和 `baseRequestClient` 不经过该拦截器，调用方按场景提供失败反馈。混用多种请求时区分错误来源，例如[导出页面](apps/web-antd/src/views/_core/profile/data-export/index.vue)只为独立文件传输失败补充提示。
- 保留 `/dashboard/card`、`/message/unread-count` 及微信 Web 取码相关的静默例外，具体匹配见 `request.ts`。业务码 `2001` 由二级锁弹窗处理。不能用重复提示替代解锁或重试入口。
- 校验、加解密、剪贴板和 URL 解析等本地错误可自行提示。将本地逻辑和 API 的 `try/catch` 分开，避免共用错误提示。
- [传输层重试](packages/effects/request/src/request-client/get-retry.ts)仅适用于 GET 的网络错误、无响应超时或 HTTP 5xx，间隔 300、600、1200 ms，最多重试 3 次（共 4 次尝试）。
- 非 GET、4xx、业务错误和取消不做故障重试。重试结束只解包和处理错误一次，业务层不再叠加通用重试。

### 请求字段与响应模型

- API 默认在 `#/api/core/` 按业务领域拆分文件，已有独立目录的模块沿用原位置。使用具名 async 导出。查询用 GET，创建用 POST，更新用 PUT，删除按接口用 DELETE 或 POST。具体路径及方法以 Controller 为准。
- 请求 DTO、GET 参数或 Controller 返回 VO 变化时，从主仓库按[契约生成与验证](../docs/API参数规范.md#契约生成与验证)同步检查两端。禁止手改 [payload.ts](apps/web-antd/src/api/payload.ts)。
- 有生成模型的请求按 `ApiRequests` 声明入参，使用对应的 `pickPayload` 白名单。列表及查询按契约使用 `pickPayloadList`、`pickQuery`。参考 [honor.ts](apps/web-antd/src/api/core/honor.ts) 中的 `ApiRequests['HonorRecordCreateReq']` 和发送逻辑。动态 JSON 保留专有校验。
- 新模块分开持久化 Entity、请求 DTO 和响应 VO。Entity 只映射表字段，不塞入临时关联字段，不把整条 Entity 或表单状态当作请求发送。
- 创建只发业务入参，不带 `id`、`createTime` 等系统字段。更新按契约携带 ID。响应 VO 按实际 JSON 描述关联文件、用户名等，详情可扩展列表 VO 增加嵌套数据。
- 路径 ID 必填，使用字符串原值。分页按[接口契约](../docs/API参数规范.md#分页与筛选)选择参数，完整列表逐页读取，失败时保留已有结果并重试失败页。

### 页码、游标与独立 Query

- 页码分页使用 `page/pageSize`，从第 1 页开始，遵守 200 或更小的业务上限。总数明确时按总数判断结束。总数未知时默认读到空页，只有接口保证短页即末页时才按短页停止。
- [fetchAllPages](apps/web-antd/src/api/pagination.ts) 固定请求 200 条，返回不足 200 条就会停止。仅用于支持该页大小、短页即末页的页码接口。上限更小的接口按自身上限逐页取数，不要在回调中缩小页大小后继续沿用该工具的停止条件。
- 游标接口使用 `pageSize` 和业务游标，不能改传页码。[对象存储](apps/web-antd/src/api/system/storage.ts)将 `nextCursor` 作为下次的 `cursor`，为空时停止。[运动汇总](apps/web-antd/src/api/core/exerciseRecord.ts)在 `hasMore` 为真时传返回的 `lastDate` 续页。
- [消息历史](apps/web-antd/src/views/message/index.vue)只返回消息数组。满页时在去重和反转前取末条消息的 `id` 作为下一页的 `beforeId`，空页或短页停止。
- 独立 Query 明细使用 `limit/offset`，遵循 [Query 数据集与分页规则](../aio-life-query/README.md#当前数据集)，不套用业务页码或游标工具。

### Long 响应与数值判断

| 数据 | JSON 和 TypeScript 约定 |
| --- | --- |
| ID、`fileSize` 等无字段覆盖的 `Long/long` | 后端 `JsonConfig` 使用 `ToStringSerializer`，输出字符串，包括 `"0"` |
| `Integer/int` | 数字，包括卡面 `usageCount`、会员和衣橱数量、消息未读数 |
| `PageResp.total` | `CountSerializer` 覆盖为 `number`，未提供总数时为 `null` |

- ID 在接口、路由、表单、组件 key、比较和提交中一直用字符串，禁止 `Number()`、`parseInt()` 或一元 `+` 转换。
- 原始类型按实际 JSON 标注可空性，不用 `string | number` 兼容旧响应。`requestClient.get<T>()` 和类型断言不做运行时转换。需要数值时在 API 边界解析，区分原始与解析后的类型。
- 数量用 `> 0` 或 `=== 0` 显式判断。禁止直接用真假值、`v-if="count"` 或 `Boolean(count)` 判断数量，不对原始字符串做加法、数值排序或与数字严格比较。
- 字符串计数先检查非负整数格式，转换后验证非负且 `Number.isSafeInteger()`。禁止 `Number(value) || 0` 吞掉异常。仅在契约明确时将空值或缺失视为零。
- 超出安全整数范围时保留字符串，精确计算使用校验后的 `BigInt` 或大整数工具，不能把 `BigInt` 直接放进 JSON。
- 公共卡面的银行、类型修改和删除限制取决于实际使用次数。零次允许操作，正数才限制，后端按实时引用关系复核。

相关测试必须使用真实响应形态。

- `Integer` 与分页使用数字 fixture，覆盖零、正数、空值语义、操作限制和末页停止。
- 字符串计数或操作限制覆盖 `"0"`、`"1"` 和其他正数字符串。解析测试覆盖非法值、可空语义和安全整数边界。ID 使用超过 JavaScript 安全整数的字符串。

### 文件与附件

- 从 [common.ts](apps/web-antd/src/api/core/common.ts) 复用 `uploadFile`、`ATTACHMENT_BIZ_TYPE`、`AttachmentBizType` 和 `AttachmentVO`。按业务选择常量，例如荣誉附件使用 `uploadFile(file, ATTACHMENT_BIZ_TYPE.HONOR_RECORD)`。
- 上传走 `POST /file/upload`（基址含 `/api`），multipart 字段为 `file` 和 `bizType`。服务端按业务校验权限、格式、大小与绑定，禁止另设业务上传入口或借用其他类型绕过检查。
- 上传写入 `attachment`，绑定前 `biz_id` 可为空。`AttachmentVO.id`、`fileId`、`avatarFileId`、`coverFileId`、`fileIds` 均用 `file_key` 的 UUIDv4 字符串，不暴露或兼容内部数字主键。
- 创建和更新提交 `fileIds: string[]`，区分未提交与空数组，语义以 DTO 为准。后端校验归属并绑定，查询使用 VO 的 `files: AttachmentVO[]`。
- 表单复用 `ImageUpload`，绑定 `v-model:file-ids`，`uploadFn` 签名为 `(file: File) => Promise<AttachmentVO>`。
- 私有图片通过 [fetchAuthImageUrl](apps/web-antd/src/utils/file.ts)、`useAuthImageUrl` 或 `AuthImage` 获取，不把私有预览地址直接赋给 `img.src`。见[图片鉴权](docs/image-auth-401-fix.md)。

## 页面实现

### 路由、权限与公共组件

- [路由](apps/web-antd/src/router/routes/modules)按模块拆分，组件用 `() => import('#/views/...')` 懒加载。认证和业务状态由 Pinia 管理。
- 主应用在 [router/access.ts](apps/web-antd/src/router/access.ts) 使用 `backend` 模式，从 [`/menu/all`](apps/web-antd/src/api/core/menu.ts) 生成可访问的菜单和路由。新增或调整入口时核对后端菜单、角色、客户端可见性及[账号绑定条件](../docs/API参数规范.md#菜单账号绑定条件)，不能只改本地路由声明。
- `meta.authority` 在[前端路由模式](packages/utils/src/helpers/generate-routes-frontend.ts)按角色匹配。`accessCodes` 用于[权限码判断](packages/effects/access/src/use-access.ts)。菜单可见性、权限码、业务接口鉴权和二级锁分别验证，不能相互替代。
- `order` 控制菜单顺序，`icon` 使用 MDI 或 Iconify 格式。`keepAlive` 保留页面，`maxIdleTime` 按秒限制闲置时间。
- Ant Design Vue 组件逐个具名导入，表单校验用 `ant-design-vue/es/form` 的 `Rule`，时间处理使用 `dayjs`。浮动新增复用 `GlobalFloatBtn`，参考[荣誉页面](apps/web-antd/src/views/my-hub/honor/index.vue)的组件用法。
- 以用户本次要求、共同契约、运行页面和源码为依据。清理未采纳或已被替代的原型入口，保留资料标注对应实现与范围，不按旧 HTML、生成效果图或历史测试截图恢复布局。

### 界面表达与弹窗

- 遵守[共同 UI 规范](../AGENTS.md#web-与移动端共同-ui-规范)及[图标与颜色规则](../docs/图标与颜色统一规则.md)。明确操作只用图标，不重复平台名或状态文字。保留账号、金额、日期等业务数据。
- 纯图标按钮提供 `aria-label`、足够的点击区域、键盘焦点及必要的加载反馈。同类图标统一语义、尺寸与风格，品牌形状和配色在小尺寸及深浅主题下均应可辨认。
- 说明按需用问号提示，支持悬停、键盘聚焦和点击，触屏可点开。避免重复副标题、状态、引导语和 Tooltip。输入错误、操作后果等需立即看到的信息直接显示。
- 优先用间距、对齐和轻量背景区分内容，减少多余表格、嵌套卡片、边框和分隔线。确认弹窗靠近按钮并写明动作与对象。编辑弹窗上下居中，可无标题，需要跟随触发位置时除外。
- 普通编辑表单由 `AppModal` 或应用层 `useVbenModal` 统一处理回车保存，复用确认流程，保存中不重复提交。弹窗内部不得另绑回车提交。
- 笔记、导入等例外用 `:submit-on-enter="false"` 或 `submitOnEnter: false`。多行编辑、输入法选词、选择器和按钮保留原键盘行为，独立处理回车的字段容器标记 `data-enter-submit="ignore"`。

### 首页与局部更新

- 首页遵循[首页功能说明](../docs/首页功能说明.md)和[今日时迹卡片设计](../docs/今日时迹卡片设计.md)。差异见[核查清单](../docs/mobile-migration/home-card-audit.md)。长按排序、概览点击或内容卡片顶部空白刷新、标题跳转和新增互不误触。周期刷新、返回时效和本地时钟分别核验。
- 写入只限制同一记录上冲突的操作，其他行、筛选、分类和新增保持可用。同一记录重复写入去重或串行，旧查询不能覆盖新状态。
- 可回退开关立即切换并更新筛选，不另加 spinner 或遮罩。后台保存成功静默，失败只回退该条、提示原因并可重试。名称、业务图标及其他按钮保持原有颜色和透明度。
- 等待反馈按按钮、行、批量或排序影响的行集合、卡片或容器分别管理。并发时按操作、记录 ID 集合或请求计数控制，不用单个页面布尔值。全局或整表 loading 仅用于首屏、路由初始化或整体确实不可用时。
- 局部新增、修改、删除或排序成功后，优先使用接口返回的最新数据更新局部状态。禁止为了同步展示无条件重查整表或刷新整页。确需补查时只查受影响范围。
- 失败时优先回滚，无法可靠回滚时重查受影响范围，确实无法缩小时才整表刷新。spinner 或按钮能表达进度时省略提示，否则用“加载中”“处理中”“保存中”等短语。

### Loading 高度与布局稳定（必须遵守）

- 执行[共同动态验收](../AGENTS.md#loading-高度与布局稳定)。首次按业务结构预留空间，不统一套用骨架行数或固定大高度。已有内容或空态刷新时保留原布局，局部反馈不占文档流，按钮尺寸稳定。
- 首页可在启动主应用后执行 [`node scripts/e2e/home-loading-height.mjs`](scripts/e2e/home-loading-height.mjs)，用 `HOME_CARDS_WEB_ORIGIN` 指定实际开发地址。脚本未覆盖的状态仍需补验。
- 动态验收时，用延迟模拟响应实际观察业务区域和公共卡片、Skeleton、Spin。比较加载到有内容或空态、失败重试、已有内容刷新时区域高度与后续内容位置。
- 完整验收覆盖空、单条、多条和长文本换行，检查手机、平板、桌面的深浅主题。不得用留白、裁切、静态截图或接口成功代替动态检查。

### 暗色模式与响应式适配

- 使用 Tailwind 语义颜色，如 `bg-card`、`text-card-foreground`、`text-muted-foreground`、`border-border`，背景和文字不得硬编码纯黑或纯白。
- 所有页面适配三类视口和深浅主题，完整视觉验收时逐项查看，特别留意平板宽度下的抽屉、弹窗、表单和内容区。网格按断点调整，筛选区允许换行，弹窗限制视口宽度，长内容内部滚动，不能只依赖组件默认适配。
