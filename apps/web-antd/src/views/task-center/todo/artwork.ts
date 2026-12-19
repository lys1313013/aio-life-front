import {
  BookOpen,
  Camera,
  HeartPulse,
  House,
  Palette,
  PanelsTopLeft,
  Plane,
  TentTree,
} from '@vben/icons';

import { covers } from './cover-catalog';

export function image(key?: null | string) {
  return covers.find((c) => c.key === key)?.src;
}

export const glyphs = [
  { key: 'panels-top-left', label: '工作', icon: PanelsTopLeft },
  { key: 'tent-tree', label: '户外', icon: TentTree },
  { key: 'book-open', label: '阅读', icon: BookOpen },
  { key: 'heart-pulse', label: '健康', icon: HeartPulse },
  { key: 'plane', label: '旅行', icon: Plane },
  { key: 'house', label: '家庭', icon: House },
  { key: 'camera', label: '摄影', icon: Camera },
  { key: 'palette', label: '创作', icon: Palette },
];
export const glyph = (key: string) =>
  glyphs.find((g) => g.key === key)?.icon ?? PanelsTopLeft;
export const colors = [
  ['#8162d4', '紫罗兰'],
  ['#2c9274', '松绿'],
  ['#d87838', '橘黄'],
  ['#4c82cd', '湖蓝'],
  ['#c85b7b', '玫红'],
  ['#24899a', '青蓝'],
  ['#968035', '麦金'],
  ['#626b82', '石板灰'],
] as const;
