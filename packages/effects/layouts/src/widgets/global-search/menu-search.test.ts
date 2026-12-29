import { describe, expect, it } from 'vitest';

import { searchMenus } from './menu-search';

describe('功能搜索', () => {
  const menus = [
    {
      name: '财务',
      path: '/finance',
      children: [
        {
          name: '支出',
          path: '/expense',
          menuId: '9007199254740993',
          searchKeywords: ['记账', '记一笔'],
        },
        {
          name: '收入',
          path: '/income',
          menuId: '2',
          searchKeywords: ['记账'],
        },
        {
          name: '账单导入',
          path: '/import',
          menuId: '3',
          searchKeywords: ['记账'],
        },
      ],
    },
    { name: '记账本', path: '/book' },
    { name: '记账', path: '/account' },
  ];
  const names = (
    query: string,
    keywords: Map<string, string[]> | null = null,
  ) =>
    searchMenus(menus, query, keywords, (title) => title).map(
      (item) => item.name,
    );

  it('精确名称优先，别名同级保留顺序，支持跨字段多词和原有按字搜索', () => {
    expect(names('记账')).toEqual([
      '记账',
      '支出',
      '收入',
      '账单导入',
      '记账本',
    ]);
    expect(names(' 财务  记一笔 ')).toEqual(['支出']);
    expect(names('账入')).toEqual(['账单导入']);
  });

  it('以当前授权版本覆盖旧词，不补充目录外菜单', () => {
    const words = new Map([
      ['9007199254740993', ['vip']],
      ['4', ['vip']],
    ]);
    expect(names('记一笔', words)).toEqual([]);
    expect(names('ＶＩＰ', words)).toEqual(['支出']);
    expect(names('收入', words)).toEqual([]);
  });
});
