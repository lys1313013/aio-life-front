import type { McpToolInfo } from '#/api/core/mcp';

import { describe, expect, it } from 'vitest';

import { connectionDetails, presentTools, toolPrompt } from './presentation';

function tool(name: string): McpToolInfo {
  return {
    name,
    description: '模拟工具说明',
    inputSchema: { type: 'object', properties: {} },
  };
}

describe('MCP 工具提示词', () => {
  it('仅展示服务端返回的工具，时迹说明和复制文本都使用陈述句', () => {
    const rows = presentTools([
      tool('api_search'),
      tool('time_tracker_category_list'),
      tool('time_record_queryByDateRange'),
    ]);
    expect(rows.map((row) => row.example)).toEqual([
      '汇总今天各类活动的时长。',
      '列出可用的时迹分类。',
      '查找能查询支出明细的接口。',
    ]);
    for (const row of rows) {
      const prompt = toolPrompt(row);
      expect(prompt).toContain(row.name);
      expect(prompt).toContain(row.example);
      expect(prompt).not.toMatch(/[？?]/);
    }
  });

  it('写入前要求确认，未知工具只介绍用法', () => {
    const prompts = presentTools([tool('fixture_tool'), tool('task_save')]).map(
      toolPrompt,
    );
    expect(prompts[0]).toContain('等我确认后再提交');
    expect(prompts[1]).toContain('无需执行');
  });

  it('接入提示词只包含服务描述、地址、请求头和验证要求', () => {
    const address = 'https://example.test/api/mcp';
    const { connectionPrompt, snippets } = connectionDetails(address);
    expect(connectionPrompt).toBe(
      [
        '请帮我在当前客户端接入 AIO Life，MCP 服务名为 aio-life，使用 Streamable HTTP。',
        '服务地址：' + address,
        '请求头：Authorization: Bearer <your-api-key>',
        '配置后列出可用工具以验证连接。',
      ].join('\n'),
    );
    expect(snippets.map(({ label, action }) => [label, action])).toEqual([
      ['服务地址', '复制地址'],
      ['接入提示词', '复制提示词'],
      ['JSON 配置', '复制 JSON'],
    ]);
    expect(snippets[0].content).toBe(address);
    expect(snippets[1].content).toBe(connectionPrompt);
    expect(JSON.parse(snippets[2].content).mcpServers['aio-life']).toEqual({
      type: 'streamable-http',
      url: address,
      headers: { Authorization: 'Bearer <your-api-key>' },
    });
  });
});
