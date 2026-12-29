import type { InjectionKey, Ref } from 'vue';

import type { MenuRecordRaw } from '@vben/types';

export const menuSearchKey: InjectionKey<{
  keywords: Ref<Map<string, string[]> | null>;
  refresh: () => Promise<void>;
}> = Symbol('menu-search');

function normalize(value: string) {
  return value.normalize('NFKC').trim().toLowerCase().replace(/\s+/g, ' ');
}

// 保留原全局搜索的按字顺序匹配，排在连续匹配之后。
function subsequence(title: string, word: string) {
  let offset = 0;
  for (const char of word) {
    const index = title.indexOf(char, offset);
    if (index < 0) return false;
    offset = index + char.length;
  }
  return true;
}

export function searchMenus(
  menus: MenuRecordRaw[],
  query: string,
  keywords: Map<string, string[]> | null,
  translate: (title: string) => string,
) {
  const key = normalize(query);
  const words = key.split(' ');
  const matches: { item: MenuRecordRaw; rank: number }[] = [];
  function visit(nodes: MenuRecordRaw[], parents: string[]) {
    for (const item of nodes) {
      if (item.menuId && keywords && !keywords.has(item.menuId)) continue;
      const name = translate(item.name);
      const title = normalize(name);
      const aliases = (
        (item.menuId && keywords?.get(item.menuId)) ||
        item.searchKeywords ||
        []
      ).map(normalize);
      const score = (word: string) => {
        if (title === word) return 5;
        if (aliases.includes(word)) return 4;
        if (title.includes(word)) return 3;
        if (aliases.some((alias) => alias.includes(word))) return 2;
        if (parents.some((parent) => parent.includes(word))) return 1;
        return subsequence(title, word) ? 0.5 : 0;
      };
      const rank =
        words.length === 1
          ? score(key)
          : Math.max(score(key), Math.min(...words.map(score)));
      if (rank) matches.push({ item: { ...item, name }, rank });
      if (item.children) visit(item.children, [...parents, title, ...aliases]);
    }
  }
  visit(menus, []);
  return matches.sort((a, b) => b.rank - a.rank).map(({ item }) => item);
}
