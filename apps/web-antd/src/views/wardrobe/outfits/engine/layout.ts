import type { Classify, Field, Frame, Layout, Piece } from './model';

const mainSlots = [
  { group: '上衣', y: 21.5, w: 38, h: 38 },
  { group: '下装', y: 62, w: 26, h: 40 },
  { group: '鞋', y: 90.5, w: 23, h: 14 },
];

export function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(value, max));
}
function extent(p: Layout) {
  const angle = (p.r * Math.PI) / 180;
  const c = Math.abs(Math.cos(angle));
  const s = Math.abs(Math.sin(angle));
  return { w: (c * p.w + s * p.h) / 2, h: (s * p.w + c * p.h) / 2 };
}
// 按旋转后的外接矩形收进画布，位置和尺寸均相对画布边长。
export function fit(p: Layout) {
  const box = extent(p);
  const factor = Math.min(1, 49 / Math.max(box.w, box.h));
  p.w *= factor;
  p.h *= factor;
  p.x = clamp(p.x, box.w * factor, 100 - box.w * factor);
  p.y = clamp(p.y, box.h * factor, 100 - box.h * factor);
  return p;
}
export function scale(p: Layout, factor: number) {
  const ratio = clamp(
    factor,
    Math.min(1, 12 / Math.min(p.w, p.h)),
    90 / Math.max(p.w, p.h),
  );
  p.w *= ratio;
  p.h *= ratio;
  return fit(p);
}
export function crop(zoom: number, x = 0, y = 0): Frame {
  zoom = clamp(zoom, 1, 4);
  const limit = (zoom - 1) / 2;
  return { zoom, x: clamp(x, -limit, limit), y: clamp(y, -limit, limit) };
}

function separate(pieces: Piece[], classify: Classify) {
  const main = new Map<string, Piece>();
  const side: Piece[] = [];
  for (const p of pieces) {
    const { group } = classify(p.item);
    if (mainSlots.some((slot) => slot.group === group) && !main.has(group))
      main.set(group, p);
    else side.push(p);
  }
  side.sort((a, b) => classify(a.item).level - classify(b.item).level);
  return { main, side };
}
export function vacant(pieces: Piece[], classify: Classify) {
  if (pieces.some((p) => p.wearLayout.manual)) return [];
  const { main, side } = separate(pieces, classify);
  if (main.size === 0 && side.length > 1) return [];
  return mainSlots
    .filter((slot) => !main.has(slot.group))
    .map((slot) => ({
      group: slot.group,
      style: {
        left: `${(side.length > 0 ? 33 : 50) - slot.w / 2}%`,
        top: `${slot.y - slot.h / 2}%`,
        width: `${slot.w}%`,
        height: `${slot.h}%`,
      },
    }));
}

// 中心坐标和边长均为画布百分比。按选入顺序构图，同类、多件或无分类共用。
type Tile = [x: number, y: number, size: number, angle: number];
const flatLays: Partial<Record<number, Tile[]>> = {
  1: [[50, 50, 78, 0]],
  2: [
    [26, 40, 43, -4],
    [74, 60, 43, 4],
  ],
  3: [
    [26, 28, 40, -5],
    [74, 50, 41, 4],
    [30, 74, 38, 3],
  ],
  4: [
    [28, 28, 44, -4],
    [76, 33, 34, 5],
    [72, 75, 39, -3],
    [28, 74, 34, 4],
  ],
  5: [
    [28, 28, 44, -4],
    [76, 29, 37, 4],
    [75, 74, 39, -3],
    [17.5, 77, 26, 4],
    [43, 68, 18, -5],
  ],
  6: [
    [29, 33, 46, -4],
    [73, 19, 28, 4],
    [79, 51, 26, -3],
    [19, 79, 28, 3],
    [51, 80, 26, -4],
    [83, 83, 22, 5],
  ],
  7: [
    [29, 33, 46, -4],
    [73, 20, 30, 4],
    [76, 55, 28, -3],
    [17, 78, 24, 4],
    [43, 82, 21, -3],
    [66, 84, 19, 5],
    [87, 82, 17, -4],
  ],
  8: [
    [28, 32, 44, -4],
    [19, 78, 28, 3],
    [51, 76, 26, -4],
    [65, 19, 20, 3],
    [86, 24, 17, -4],
    [64, 44, 17, -4],
    [82, 79, 25, 3],
    [86, 48, 19, 4],
  ],
};

// 多件时将较少的单品放在前排，按每排的件数分配高度，末排不留孤立单品。
function flatTiles(count: number): Tile[] {
  if (count === 0) return [];
  const preset = flatLays[count];
  if (preset) return preset;
  const rows = Math.round(Math.sqrt(count));
  const lengths = Array.from({ length: rows }, (_, i) =>
    Math.floor((count + i) / rows),
  );
  if (count % rows === 0) {
    lengths[0] = count / rows - 1;
    lengths[rows - 1] = count / rows + 1;
  }
  const unit = 96 / lengths.reduce((sum, n) => sum + 1 / n, 0);
  const tiles: Tile[] = [];
  let top = 2;
  for (const [row, length] of lengths.entries()) {
    const height = unit / length;
    const pitch = Math.min(96 / length, height * 1.12);
    const side = Math.min(height, pitch);
    for (let col = 0; col < length; col++) {
      const sign = (row + col) % 2 === 0 ? -1 : 1;
      const x = 50 + (col - (length - 1) / 2) * pitch;
      const y = top + height / 2 + sign * side * 0.025;
      tiles.push([
        x,
        y,
        side * (sign > 0 ? 0.82 : 0.86),
        sign * (2 + (col % 3)),
      ]);
    }
    top += height;
  }
  return tiles;
}

// 打开已保存的搭配时保留原图，用户可主动应用当前构图。
export function canRestoreLayout(pieces: Piece[], key: Field) {
  if (pieces.some((p) => p[key].manual)) return true;
  if (key !== 'flatLayout') return false;
  const tiles = flatTiles(pieces.length);
  return pieces.some(({ flatLayout: p }, i) => {
    const [x, y, size, angle] = tiles[i]!;
    return (
      Math.max(
        Math.abs(p.x - x),
        Math.abs(p.y - y),
        Math.abs(p.w - size),
        Math.abs(p.h - size),
        Math.abs(p.r - angle),
      ) > 0.001 || p.z !== i + 1
    );
  });
}

export function arrange(pieces: Piece[], key: Field, classify: Classify) {
  if (key === 'flatLayout') {
    const tiles = flatTiles(pieces.length);
    pieces.forEach((piece, index) => {
      const [x, y, size, r] = tiles[index]!;
      piece.flatLayout = {
        x,
        y,
        w: size,
        h: size,
        r,
        z: index + 1,
        manual: false,
        frame: piece.flatLayout.frame ?? null,
      };
    });
    return;
  }
  const { main, side } = separate(pieces, classify);
  let z = 0;
  function put(p: Piece, x: number, y: number, w: number, h = w, r = 0) {
    p[key] = fit({
      x,
      y,
      w,
      h,
      r,
      z: ++z,
      manual: false,
      frame: p[key].frame ?? null,
    });
  }
  if (main.size === 0 && side.length > 1) {
    const columns = Math.ceil(Math.sqrt(side.length));
    const rows = Math.ceil(side.length / columns);
    const gap = Math.min(2.4, 95 / columns / 6);
    const size = (95 - gap * (columns - 1)) / columns;
    const pitch = size + gap;
    side.forEach((p, i) => {
      const row = Math.floor(i / columns);
      const count = Math.min(columns, side.length - row * columns);
      put(
        p,
        50 + ((i % columns) - (count - 1) / 2) * pitch,
        50 + (row - (rows - 1) / 2) * pitch,
        size,
      );
    });
    return;
  }
  for (const slot of mainSlots) {
    const p = main.get(slot.group);
    if (p) put(p, side.length > 0 ? 33 : 50, slot.y, slot.w, slot.h);
  }
  if (side.length === 0) return;
  if (side.length > 4) {
    const last = side[side.length - 1]!;
    const bag =
      side.length % 2 === 1 &&
      side.length <= 9 &&
      classify(last.item).group === '包袋';
    const small = bag ? side.slice(0, -1) : side;
    const columns =
      small.length <= 10
        ? 2
        : Math.max(3, Math.ceil(Math.sqrt(small.length * 0.4)));
    const height = bag ? 60 : 94;
    const rows = Math.ceil(small.length / columns);
    const gap = Math.min(2.4, 38 / columns / 6, height / rows / 6);
    const size = Math.min(
      (38 - (columns - 1) * gap) / columns,
      (height - (rows - 1) * gap) / rows,
    );
    const pitch = Math.min(
      (height - size) / Math.max(1, rows - 1),
      size * 1.48,
    );
    small.forEach((p, i) => {
      const j = Math.floor(i / columns);
      const count = Math.min(columns, small.length - j * columns);
      put(
        p,
        78 + ((i % columns) - (count - 1) / 2) * (size + gap),
        3 + height / 2 + (j - (rows - 1) / 2) * pitch,
        size,
      );
    });
    if (bag) put(last, 78, 81, 30);
    return;
  }
  // 按佩戴部位从上到下放置，先向下避让，再从底部向上收紧。
  const gap = 2.4;
  const sizes = side.map((p) => {
    const role = classify(p.item);
    if (role.group === '首饰') return 24;
    return role.group === '配饰' ? 26 : 30;
  });
  const k = Math.min(
    1,
    (94 - gap * (side.length - 1)) / sizes.reduce<number>((a, b) => a + b, 0),
  );
  let high = 97;
  let low = 3;
  const centers = side.map((p, i) => {
    const half = (sizes[i]! * k) / 2;
    const y = Math.max(low + half, classify(p.item).level);
    low = y + half + gap;
    return y;
  });
  for (let i = side.length - 1; i >= 0; i--) {
    const size = sizes[i]! * k;
    const y = Math.min(centers[i]!, high - size / 2);
    put(side[i]!, 79, y, size);
    high = y - size / 2 - gap;
  }
}

export function nextLayer(pieces: Piece[], key: Field) {
  return pieces.reduce((z, p) => Math.max(p[key].z, z), 0) + 1;
}
// 已有手调时保留原位。用空白面积、距离与大小选择新增衣物的位置。
export function placeAdded(pieces: Piece[], key: Field, classify: Classify) {
  const last = pieces[pieces.length - 1]!;
  const earlier = pieces.slice(0, -1);
  if (!earlier.some((p) => p[key].manual))
    return arrange(pieces, key, classify);
  const temp = pieces.map((p) => ({ ...p }));
  arrange(temp, key, classify);
  const target = temp[temp.length - 1]![key];
  const boxes = earlier.map((p) => ({
    ...extent(p[key]),
    x: p[key].x,
    y: p[key].y,
  }));
  const prefer = Math.max(target.w, target.h);
  const ratio = target.w / target.h;
  let score = Infinity;
  const z = nextLayer(earlier, key);
  for (const size of [prefer, 30, 24, 20, 16, 13, 10, 7, 5]) {
    if (size > prefer || prefer - size >= score) continue;
    const h = size * Math.min(1, 1 / ratio);
    const w = size * Math.min(1, ratio);
    for (let x = w / 2 + 1; x <= 99 - w / 2; x += 2) {
      for (let y = h / 2 + 1; y <= 99 - h / 2; y += 2) {
        let cost =
          Math.hypot(x - target.x, y - target.y) * 0.22 + prefer - size;
        for (const b of boxes) {
          if (cost >= score) break;
          const dx = Math.max(
            0,
            Math.min(w, 2 * b.w, w / 2 + b.w + 1 - Math.abs(x - b.x)),
          );
          const dy = Math.max(
            0,
            Math.min(h, 2 * b.h, h / 2 + b.h + 1 - Math.abs(y - b.y)),
          );
          cost += (dx * dy * 250) / (w * h);
        }
        if (cost < score) {
          last[key] = { x, y, w, h, r: 0, z, manual: false, frame: null };
          score = cost;
        }
      }
    }
  }
}
