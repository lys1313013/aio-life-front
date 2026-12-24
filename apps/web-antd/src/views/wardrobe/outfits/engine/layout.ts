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

export function arrange(pieces: Piece[], key: Field, classify: Classify) {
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
  function matrix(
    rows: Piece[],
    left = 2.5,
    top = 2.5,
    width = 95,
    height = 95,
    columns = Math.ceil(Math.sqrt(rows.length)),
    limit = 78,
  ) {
    if (rows.length === 0) return;
    const n = Math.ceil(rows.length / columns);
    const gap = Math.min(2.4, width / columns / 6, height / n / 6);
    const size = Math.min(
      limit,
      (width - gap * (columns - 1)) / columns,
      (height - gap * (n - 1)) / n,
    );
    const pitch = size + gap;
    rows.forEach((p, i) => {
      const j = Math.floor(i / columns);
      const count = Math.min(columns, rows.length - j * columns);
      put(
        p,
        left + width / 2 + ((i % columns) - (count - 1) / 2) * pitch,
        top + height / 2 + (j - (n - 1) / 2) * pitch,
        size,
      );
    });
  }
  const bottom = main.get('下装');
  const shoes = main.get('鞋');
  const top = main.get('上衣');
  if (key === 'wearLayout') {
    if (main.size === 0 && side.length > 1) return matrix(side);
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
    return;
  }
  if (top && bottom && shoes && side.length <= 2) {
    put(top, 28, 28, 47, 47, -3);
    put(bottom, 76.5, 34, 36.5, 59, 2);
    if (side.length > 0) {
      put(shoes, 74, 81.5, 39, 24, -2);
      const bag = side.findIndex((p) => classify(p.item).group === '包袋');
      if (bag > 0) side.reverse();
      const size = side.length === 1 ? 34 : 27;
      put(side[0]!, side.length === 1 ? 25 : 17, 76, size, size, 3);
      if (side[1]) put(side[1], 43, 66, 19, 19, -3);
    } else put(shoes, 30, 75, 44, 27, 1);
  } else if (top && bottom && shoes && side.length <= 5) {
    const k = side.length === 3 ? 0.93 : 1;
    put(top, 27, 2.75 + k * 20, 40 * k, 40 * k, -2);
    put(bottom, 73, 2.75 + k * 33, 41 * k, 66 * k, 1.5);
    put(shoes, 27, 2.75 + k * 54.8, 39 * k, 23.7 * k, -2);
    const start = 5 + k * 66;
    matrix(side, 3, start, 94, 97 - start, side.length, 30);
  } else if (pieces.length === 2) {
    put(pieces[0]!, 26, 40, 43, 43, -4);
    put(pieces[1]!, 74, 60, 43, 43, 4);
  } else matrix([...main.values(), ...side]);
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
