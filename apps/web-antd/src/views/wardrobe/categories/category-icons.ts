// 与移动端 category-art.ts 保持一致。数据库只保存完整图标编号。
export const wardrobeIcons = ([
  ['lucide-lab:shirt-t', 'T恤', '上衣短袖'],
  ['lucide-lab:shirt-folded-buttons', '衬衫', '上衣衬衣'],
  ['lucide-lab:shirt-long-sleeve', '长袖', '上衣打底衫'],
  ['icon-park-outline:clothes-hoodie', '卫衣', '上衣连帽衫'],
  ['lucide-lab:sweater', '毛衣', '上衣针织衫'],
  ['icon-park-outline:clothes-cardigan', '开衫', '上衣家居服睡衣'],
  ['lucide-lab:vest', '背心', '上衣马甲'],
  ['lucide-lab:jacket', '夹克', '外套'],
  ['icon-park-outline:women-coat', '大衣', '外套风衣'],
  ['icon-park-outline:clothes-suit', '西装', '外套正装套装'],
  ['lucide-lab:jacket-sports', '运动服', '外套运动套装'],
  ['lucide-lab:trousers', '长裤', '下装裤子牛仔裤休闲裤'],
  ['icon-park-outline:clothes-pants-sweat', '运动裤', '下装裤子休闲裤卫裤'],
  ['lucide-lab:shorts', '短裤', '下装裤子运动裤'],
  ['lucide-lab:skirt', '半身裙', '下装裙子短裙'],
  ['lucide-lab:dress', '连衣裙', '裙子长裙礼服'],
  ['lucide-lab:shorts-boxer', '内裤', '内衣家居服'],
  ['lucide-lab:sneaker', '运动鞋', '鞋子跑鞋球鞋'],
  ['mdi:shoe-formal', '皮鞋', '鞋子正装'],
  ['lucide-lab:high-heel', '高跟鞋', '鞋子'],
  ['icon-park-outline:boots', '靴子', '鞋子长靴短靴'],
  ['icon-park-outline:sandals', '凉鞋', '鞋子'],
  ['icon-park-outline:slippers', '拖鞋', '鞋子居家'],
  ['lucide-lab:socks', '袜子', '鞋袜'],
  ['lucide-lab:coat-hanger', '衣架', '衣服衣物衣橱'],
  ['lucide-lab:hat-baseball', '棒球帽', '帽子鸭舌帽配饰'],
  ['lucide-lab:hat-beanie', '毛线帽', '帽子针织帽配饰'],
  ['lucide-lab:scarf', '围巾', '围脖丝巾配饰'],
  ['icon-park-outline:clothes-gloves', '手套', '配饰'],
  ['lucide-lab:belt', '腰带', '皮带配饰'],
  ['lucide-lab:bag-hand', '手提包', '包袋手袋挎包'],
  ['icon-park-outline:backpack', '双肩包', '包袋背包书包'],
  ['lucide-lab:glasses-sun', '墨镜', '眼镜太阳镜配饰'],
  ['lucide-lab:watch-square', '手表', '腕表配饰'],
  ['lucide-lab:tie', '领带', '正装配饰'],
] as const).map(([value, label, keywords]) => ({
  value, label, keywords: `${label}${keywords} ${value}`.toLowerCase(),
}));

const presetIcons = new Map([
  ['shirt', 'lucide-lab:shirt-t'],
  ['pants', 'lucide-lab:trousers'],
  ['shoe', 'lucide-lab:sneaker'],
  ['accessory', 'lucide-lab:glasses-sun'],
  ['jacket', 'lucide-lab:jacket'],
  ['skirt', 'lucide-lab:skirt'],
  ['hat', 'lucide-lab:hat-baseball'],
  ['scarf', 'lucide-lab:scarf'],
  ['watch', 'lucide-lab:watch-square'],
  ['coat', 'icon-park-outline:women-coat'],
  ['down', 'icon-park-outline:women-coat'],
]);

export function categoryIcon(icon: null | string) {
  if (icon?.includes(':')) return icon;
  return presetIcons.get(icon ?? '') ?? 'lucide-lab:coat-hanger';
}
