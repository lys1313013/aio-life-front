import type {
  OutfitCreateReq,
  OutfitFrameReq,
  OutfitLayoutReq,
  OutfitUpdateReq,
  WardrobeOutfitPageVO,
  WardrobeOutfitVO,
} from '#/api/payload';

export type Layout = OutfitLayoutReq;
export type Frame = OutfitFrameReq;
export type Mode = 'FLAT' | 'WEAR';
export type Field = 'flatLayout' | 'wearLayout';
export interface Garment {
  id: string;
  name: string;
  categoryId?: null | string;
  categoryName?: null | string;
  fileId?: null | string;
  brand?: null | string;
  color?: null | string;
}
export interface Piece {
  item: Garment;
  flatLayout: Layout;
  wearLayout: Layout;
}
export interface Look {
  id: string;
  version: number;
  name: string;
  season: string[];
  scene: string;
  rating: number;
  remark: string;
  displayMode: Mode;
  pieces: Piece[];
}
export interface Filters {
  keyword?: string;
  scene?: string;
  season?: string[];
  sort?: 'RATING_ASC' | 'RATING_DESC';
  itemId?: string;
}
export interface OutfitApi {
  page: (
    params: Filters & { page: number; pageSize: number },
  ) => Promise<WardrobeOutfitPageVO>;
  detail: (id: string) => Promise<WardrobeOutfitVO>;
  create: (payload: OutfitCreateReq) => Promise<WardrobeOutfitVO>;
  update: (id: string, payload: OutfitUpdateReq) => Promise<WardrobeOutfitVO>;
  remove: (id: string, version: number) => Promise<unknown>;
}
export const modes: { label: string; value: Mode }[] = [
  { value: 'FLAT', label: '自由平铺' },
  { value: 'WEAR', label: '穿着排列' },
];
export const seasonNames = ['春', '夏', '秋', '冬'];
export const suggestions = ['休闲', '通勤', '旅行', '运动', '正式'];
export const groups = ['全部', '上衣', '下装', '鞋', '首饰', '配饰', '包袋'];
export const fields: Field[] = ['flatLayout', 'wearLayout'];
export function active(look: Look): Field {
  return look.displayMode === 'FLAT' ? 'flatLayout' : 'wearLayout';
}
export function blank(): Look {
  return {
    id: '',
    name: '',
    version: 0,
    displayMode: 'WEAR',
    season: [],
    scene: '',
    rating: 0,
    remark: '',
    pieces: [],
  };
}
export function checkedId(value: null | string | undefined) {
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value))
    throw new Error('衣橱 ID 异常');
  return value;
}
export function readLook(row: WardrobeOutfitVO, copy = false): Look {
  if (
    !row.items?.length ||
    !row.version ||
    !row.name ||
    (row.displayMode !== 'WEAR' && row.displayMode !== 'FLAT')
  ) {
    throw new Error('搭配数据异常');
  }
  const pieces = row.items.map(({ item, flatLayout, wearLayout }) => {
    if (!item?.name || !flatLayout || !wearLayout)
      throw new Error('搭配明细异常');
    return {
      item: {
        id: checkedId(item.id),
        name: item.name,
        categoryId: item.categoryId,
        categoryName: item.categoryName,
        fileId: item.fileId,
        color: item.color,
        brand: item.brand,
      },
      flatLayout,
      wearLayout,
    };
  });
  return {
    id: copy ? '' : checkedId(row.id),
    name: copy ? `${row.name.slice(0, 97)} 副本` : row.name,
    scene: row.scene ?? '',
    season: row.season ?? [],
    rating: row.rating,
    remark: row.remark ?? '',
    displayMode: row.displayMode,
    version: copy ? 0 : row.version,
    pieces,
  };
}
export function payload(look: Look): OutfitCreateReq {
  return {
    name: look.name.trim() || '未命名搭配',
    scene: look.scene.trim() || null,
    season: look.season.slice(),
    rating: look.rating,
    remark: look.remark.trim() || null,
    displayMode: look.displayMode,
    items: look.pieces.map((p) => ({
      itemId: checkedId(p.item.id),
      flatLayout: { ...p.flatLayout },
      wearLayout: { ...p.wearLayout },
    })),
  };
}
export function changes(look: Look, initial: OutfitCreateReq): OutfitUpdateReq {
  const now = payload(look);
  const patch: OutfitUpdateReq = { version: look.version };
  for (const key of Object.keys(now) as (keyof OutfitCreateReq)[]) {
    if (JSON.stringify(now[key]) !== JSON.stringify(initial[key]))
      Object.assign(patch, { [key]: now[key] });
  }
  return patch;
}
export function summary(look: Look) {
  return [`${look.pieces.length} 件`, look.scene, look.season.join('')]
    .filter(Boolean)
    .join(' · ');
}
export function toggle(values: string[], value: string) {
  return values.includes(value)
    ? values.filter((s) => s !== value)
    : [...values, value];
}

// 服务端预设编号在各端相同，个人分类继承根分类。未识别的物品也可自由移动。
export interface Category {
  id: string;
  name: string;
  parentId?: null | string;
  children?: Category[] | null;
}
const groupByRoot: Record<string, string> = {
  '1': '上衣',
  '2': '下装',
  '3': '鞋',
  '4': '配饰',
  '5': '上衣',
  '6': '上衣',
  '7': '上衣',
  '8': '上衣',
  '261219040000001100': '包袋',
  '261219040000001200': '首饰',
};
const heights: Record<string, number> = {
  '401': 12,
  '402': 33,
  '403': 54,
  '261219040000000404': 48,
  '261219040000000410': 16,
  '261219040000000411': 16,
  '261219040000000412': 12,
  '261219040000001201': 32,
  '261219040000001202': 19,
  '261219040000001203': 19,
  '261219040000001204': 56,
  '261219040000001205': 56,
  '261219040000001206': 66,
  '261219040000001207': 34,
  '261219040000001208': 40,
  '261219040000001209': 90,
};
const levels: Record<string, number> = { 上衣: 33, 下装: 54, 鞋: 87, 包袋: 78 };
export function classifier(categories: Category[]) {
  const paths = new Map<string, { label: string; root: string }>();
  function visit(rows: Category[], root = '') {
    for (const row of rows) {
      const parent = root || row.parentId || row.id;
      paths.set(row.id, { root: parent, label: row.name });
      if (row.children?.length) visit(row.children, parent);
    }
  }
  visit(categories);
  return (item: Garment) => {
    const id = item.categoryId || '';
    const path = paths.get(id);
    const group = groupByRoot[path?.root ?? id] ?? '配饰';
    const kind = group === '首饰' || group === '配饰' ? id || group : group;
    return {
      group,
      kind,
      label: path?.label || item.categoryName || group,
      level: heights[id] ?? levels[group] ?? 50,
    };
  };
}
export type Classify = ReturnType<typeof classifier>;
export function pictureStyle(frame?: Frame | null) {
  const zoom = frame?.zoom ?? 1;
  return {
    width: `${zoom * 100}%`,
    height: `${zoom * 100}%`,
    left: `${(0.5 + (frame?.x ?? 0) - zoom / 2) * 100}%`,
    top: `${(0.5 + (frame?.y ?? 0) - zoom / 2) * 100}%`,
  };
}
export function pieceStyle(p: Layout) {
  return {
    left: `${p.x - p.w / 2}%`,
    top: `${p.y - p.h / 2}%`,
    width: `${p.w}%`,
    height: `${p.h}%`,
    zIndex: p.z,
    transform: `rotate(${p.r}deg)`,
  };
}
