// 与移动端共享。icon 是记录的固定存储值，不能由选项的数组位置推算。
export interface AnniversaryOption {
  category?: string;
  color: string;
  icon: string;
  keywords?: string;
  label: string;
  name: string;
  quick?: boolean;
}

interface IconGroup {
  items: AnniversaryOption[];
  keywords?: string;
  label: string;
}

function normalize(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/^ph[:.]/, '')
    .replaceAll('\uFE0E', '')
    .replaceAll('\uFE0F', '')
    .replaceAll(/[\s_-]+/g, ' ')
    .trim();
}

export function createAnniversaryPicker(data: {
  base: AnniversaryOption[];
  groups: IconGroup[];
  library: IconGroup[];
}) {
  const common = [...data.base, ...data.groups.flatMap((group) => group.items)];
  const all = [...common, ...data.library.flatMap((group) => group.items)];
  const byValue = new Map(all.map((option) => [option.icon, option]));
  const groups = new Map<string, AnniversaryOption[]>();
  const index = new Map<string, string>();
  const exact = new Map<string, AnniversaryOption>();
  for (const group of [...data.groups, ...data.library]) {
    const items =
      groups.get(group.label) ??
      data.base.filter((item) => item.category === group.label);
    items.push(...group.items);
    groups.set(group.label, items);
  }

  function addTerms(option: AnniversaryOption, keywords = '') {
    exact.set(normalize(option.name), option);
    if (!option.icon.startsWith('ph.'))
      exact.set(normalize(option.icon), option);
    const text = [
      option.name,
      option.label,
      option.icon,
      option.keywords,
      keywords,
    ].join(' ');
    index.set(option.icon, normalize(text));
  }

  function search(tab: string, input: string) {
    const query = normalize(input);
    if (!query) return tab === '全部' ? all : (groups.get(tab) ?? common);
    // 搜索始终覆盖全库。首次输入时才准备检索词，不占首页启动时间。
    if (index.size === 0) {
      for (const option of common) addTerms(option);
      for (const group of data.library) {
        for (const option of group.items) addTerms(option, group.keywords);
      }
    }
    const hit = byValue.get(input.trim()) ?? exact.get(query);
    if (hit) return [hit];
    const words = query.split(' ');
    const score = (item: AnniversaryOption) => {
      const label = normalize(item.label);
      if (label === query) return 0;
      return label.includes(query) ? 1 : 2;
    };
    return all
      .filter((option) => {
        const text = index.get(option.icon)!;
        return words.every((word) => text.includes(word));
      })
      .sort((a, b) => score(a) - score(b));
  }

  return {
    byValue,
    common,
    search,
    tabs: ['常用', '全部', ...groups.keys()],
    total: all.length,
  };
}
