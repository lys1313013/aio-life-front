import type { McpToolInfo } from '#/api/core/mcp';

export const toolGroups = [
  { value: 'all', label: '全部' },
  { value: 'time', label: '时迹闪念' },
  { value: 'plan', label: '目标待办' },
  { value: 'learn', label: '书影音' },
  { value: 'life', label: '生活' },
  { value: 'api', label: '接口' },
  { value: 'other', label: '其他' },
] as const;

type ToolInfo = {
  group: Exclude<(typeof toolGroups)[number]['value'], 'all'>;
  title: string;
  example: string;
  cardKey?: string;
  icon?: string;
  write?: boolean;
};

// 只整理服务端实际返回的工具。常用查询排在录入和通用接口之前。
const catalog: Record<string, ToolInfo> = {
  time_record_queryByDateRange: {
    group: 'time',
    title: '时间分配',
    cardKey: 'section.time',
    example: '汇总今天各类活动的时长。',
  },
  task_list: {
    group: 'plan',
    title: '待办清单',
    cardKey: 'section.watched',
    example: '按优先级列出未完成的任务。',
  },
  goal_query: {
    group: 'plan',
    title: '目标进度',
    cardKey: 'section.goal',
    example: '展示本月各项目标的完成进度。',
  },
  dashboard_pending_reminders: {
    group: 'life',
    title: '今日提醒',
    icon: 'lucide:bell',
    example: '列出今天未完成的提醒事项。',
  },
  anniversary_query: {
    group: 'life',
    title: '纪念日与倒数日',
    cardKey: 'section.anniversary',
    example: '列出未来 30 天的重要日子。',
  },
  read_record_query: {
    group: 'learn',
    title: '阅读进度',
    cardKey: 'section.reading',
    example: '展示每本在读书籍的阅读进度。',
  },
  movie_query: {
    group: 'learn',
    title: '观影记录',
    cardKey: 'section.movie',
    example: '整理我的待看电影和剧集。',
  },
  b_video_query: {
    group: 'learn',
    title: '学习视频',
    cardKey: 'section.video',
    example: '列出还没看完的 B 站课程。',
  },
  b_video_statistics: {
    group: 'learn',
    title: '学习统计',
    cardKey: 'section.video',
    example: '汇总 B 站课程的已学和剩余时长。',
  },
  dashboard_cards: {
    group: 'life',
    title: '生活概览',
    icon: 'lucide:layout-dashboard',
    example: '用三句话总结我的首页概览。',
  },
  task_project_list: {
    group: 'plan',
    title: '任务项目',
    cardKey: 'section.watched',
    example: '汇总各个项目的完成进度。',
  },
  time_tracker_category_list: {
    group: 'time',
    title: '时迹分类',
    cardKey: 'section.time',
    example: '列出可用的时迹分类。',
  },
  thought_save: {
    group: 'time',
    title: '记录闪念',
    cardKey: 'section.thoughts',
    write: true,
    example: '我想记一条闪念，先问我内容。',
  },
  time_record_save: {
    group: 'time',
    title: '新增时迹',
    cardKey: 'section.time',
    write: true,
    example: '我想补记时迹，先问我时段和分类。',
  },
  time_record_update: {
    group: 'time',
    title: '修改时迹',
    cardKey: 'section.time',
    write: true,
    example: '列出今天的时迹，让我选一条修改。',
  },
  task_save: {
    group: 'plan',
    title: '添加任务',
    cardKey: 'section.watched',
    write: true,
    example: '帮我加条待办，先问我内容。',
  },
  task_update: {
    group: 'plan',
    title: '更新任务',
    cardKey: 'section.watched',
    write: true,
    example: '让我选一项待办标为完成。',
  },
  goal_progress_update: {
    group: 'plan',
    title: '更新目标进度',
    cardKey: 'section.goal',
    write: true,
    example: '让我选一个目标更新进度。',
  },
  douban_wishlist_add: {
    group: 'learn',
    title: '添加想看或想读',
    icon: 'lucide:link',
    write: true,
    example: '用我提供的豆瓣链接收藏书或电影。',
  },
  aio_life_skill: {
    group: 'api',
    title: '使用指南',
    icon: 'lucide:book-open',
    example: '概括使用指南中的主要功能。',
  },
  api_search: {
    group: 'api',
    title: '搜索接口',
    icon: 'lucide:search',
    example: '查找能查询支出明细的接口。',
  },
  api_describe: {
    group: 'api',
    title: '接口说明',
    icon: 'lucide:file-text',
    example: '列出查询支出明细所需的参数。',
  },
  api_query: {
    group: 'api',
    title: '查询数据',
    icon: 'lucide:code-xml',
    example: '按分类汇总我本月的支出。',
  },
  api_write: {
    group: 'api',
    title: '写入数据',
    icon: 'lucide:square-pen',
    write: true,
    example: '帮我记笔支出，先问金额和分类。',
  },
};

export type PresentedTool = McpToolInfo & ToolInfo;

export function presentTools(tools: McpToolInfo[]): PresentedTool[] {
  const remaining = new Map(tools.map((tool) => [tool.name, tool]));
  const rows: PresentedTool[] = [];
  for (const [name, info] of Object.entries(catalog)) {
    const tool = remaining.get(name);
    if (!tool) continue;
    rows.push({ ...tool, ...info });
    remaining.delete(name);
  }
  for (const tool of remaining.values()) {
    rows.push({
      ...tool,
      group: 'other',
      title: tool.name,
      icon: 'lucide:code-xml',
      example: '介绍工具用途并提供调用示例。',
    });
  }
  return rows;
}

// 提示词只引用公开工具名和示例，不拼接表单、返回结果或会话数据。
export function toolPrompt(tool: PresentedTool) {
  if (tool.group === 'other')
    return `请介绍 AIO Life MCP 的 ${tool.name} 工具，说明必填参数并举例，无需执行。`;
  const confirm = tool.write ? '写入前列出具体内容，等我确认后再提交。' : '';
  return `请使用 AIO Life MCP 的 ${tool.name} 工具。\n${tool.example}${confirm}`;
}

// 通用接入示例仅使用密钥占位符。客户端地址由各端按当前环境提供。
export function connectionDetails(serviceAddress: string) {
  const authorization = 'Bearer <your-api-key>';
  const connectionPrompt = [
    '请帮我在当前客户端接入 AIO Life，MCP 服务名为 aio-life，使用 Streamable HTTP。',
    '服务地址：' + serviceAddress,
    '请求头：Authorization: ' + authorization,
    '配置后列出可用工具以验证连接。',
  ].join('\n');
  const clientConfig = JSON.stringify(
    {
      mcpServers: {
        'aio-life': {
          type: 'streamable-http',
          url: serviceAddress,
          headers: { Authorization: authorization },
        },
      },
    },
    null,
    2,
  );
  const snippets = [
    {
      id: 'address',
      label: '服务地址',
      action: '复制地址',
      content: serviceAddress,
      hint: 'Streamable HTTP · Bearer 认证',
    },
    {
      id: 'connect',
      label: '接入提示词',
      action: '复制提示词',
      content: connectionPrompt,
      hint: '',
    },
    {
      id: 'config',
      label: 'JSON 配置',
      action: '复制 JSON',
      content: clientConfig,
      hint: '在客户端用 API Key 替换 <your-api-key>。',
    },
  ] as const;
  return { connectionPrompt, snippets };
}
