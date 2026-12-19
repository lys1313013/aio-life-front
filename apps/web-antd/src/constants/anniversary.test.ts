import { describe, expect, it } from 'vitest';

import {
  anniversaryIconPresets,
  anniversaryOption,
  anniversaryPicker,
} from './anniversary';

describe('纪念日图库', () => {
  it('快捷项、常用项、完整图库按固定顺序分层，全部存储值均可回显', () => {
    const { common, search, tabs, total } = anniversaryPicker;
    expect(tabs.slice(0, 2)).toEqual(['常用', '全部']);
    expect(anniversaryIconPresets).toHaveLength(10);
    expect(common.slice(0, 10)).toEqual(anniversaryIconPresets);
    expect(common).toHaveLength(192);
    expect(total).toBe(1512);
    const all = search('全部', '');
    expect(all).toHaveLength(total);
    expect(all.slice(0, 192)).toEqual(common);
    expect(new Set(all.map((item) => item.name)).size).toBe(total);
    expect(new Set(all.map((item) => item.label)).size).toBe(total);
    const byCategory = tabs.slice(2).flatMap((tab) => search(tab, ''));
    expect(byCategory).toHaveLength(total);
    expect(new Set(byCategory).size).toBe(total);
    expect(search('旅行与探索', '')).toContain(anniversaryOption('✈️'));
    expect(
      all.every(
        (item) =>
          item.icon.length <= 20 && anniversaryOption(item.icon) === item,
      ),
    ).toBe(true);
    expect(anniversaryOption()?.icon).toBe('🎁');
    expect(anniversaryOption('🦊')).toBeUndefined();
  });

  it('全库匹配中文、同义词、Emoji 和英文，分类同时包含常用和扩展项', () => {
    const { search } = anniversaryPicker;
    const values = (input: string) =>
      search('常用', input).map((item) => item.icon);
    expect(values('  结婚 ')).toContain('💍');
    expect(values('✈')).toContain('✈️');
    expect(values('通讯录')[0]).toBe('ph.address-book');
    expect(values('工作 通讯录')).toContain('ph.address-book');
    expect(values('蛋糕 生日')[0]).toBe('🎂');
    expect(values('行李箱')).toHaveLength(2);
    expect(values('微信')).toContain('ph.wechat-logo');
    expect(values('PH:address_book-duotone')).toEqual(['ph.address-book']);
    expect(values('完全不存在的内容')).toEqual([]);
    expect(search('爱情与纪念', '')).toContain(anniversaryOption('💟'));
    expect(search('爱情与纪念', '')).toHaveLength(
      new Set(search('爱情与纪念', '')).size,
    );
  });
});
