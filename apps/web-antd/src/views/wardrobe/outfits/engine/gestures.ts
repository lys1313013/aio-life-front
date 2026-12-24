import type { Editor, Point } from './editor';
import type { Garment, Layout, Piece } from './model';

import { reactive } from 'vue';

import { copyPieces } from './editor';
import { fit, nextLayer, scale } from './layout';

export interface BoardRect {
  left: number;
  top: number;
  width: number;
  height: number;
}
function inside(box: BoardRect, pt: Point) {
  return (
    pt.x >= box.left &&
    pt.x <= box.left + box.width &&
    pt.y >= box.top &&
    pt.y <= box.top + box.height
  );
}
function center(points: Point[]) {
  const first = points[0]!;
  const second = points[1];
  if (!second) return { ...first, span: 0, angle: 0 };
  const dx = second.x - first.x;
  const dy = second.y - first.y;
  return {
    x: (first.x + second.x) / 2,
    y: (first.y + second.y) / 2,
    span: Math.max(2, Math.hypot(dx, dy)),
    angle: (Math.atan2(dy, dx) * 180) / Math.PI,
  };
}
function hit(p: Layout, pt: Point) {
  const t = (p.r * Math.PI) / 180;
  const x = pt.x - p.x;
  const y = pt.y - p.y;
  return (
    Math.abs(x * Math.cos(t) + y * Math.sin(t)) <= p.w / 2 &&
    Math.abs(y * Math.cos(t) - x * Math.sin(t)) <= p.h / 2
  );
}
interface Drag {
  rect: BoardRect;
  id: string;
  before: Piece[];
  base: ReturnType<typeof center>;
  from: Layout;
  multi: boolean;
  moved: boolean;
}
interface Lift {
  item: Garment;
  origin: Point;
  rect: BoardRect;
  started: boolean;
  touch: boolean;
}

// 浏览器指针与原生触摸均传视口坐标。第二指加入后整次手势禁止删除。
export function useGestures(editor: Editor) {
  const state = reactive({
    moving: '',
    away: false,
    over: '',
    ghost: null as Garment | null,
    x: 0,
    y: 0,
  });
  let drag: Drag | null = null;
  let lift: Lift | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let skipUntil = 0;
  let skipBoardUntil = 0;
  function ghost(item: Garment, pt: Point) {
    state.ghost = item;
    state.x = pt.x;
    state.y = pt.y;
  }
  function clear() {
    clearTimeout(timer);
    state.ghost = null;
    state.away = false;
    state.over = '';
    state.moving = '';
    drag = null;
    lift = null;
  }
  function cancel() {
    if (drag) editor.look.pieces = drag.before;
    if (drag) skipBoardUntil = Date.now() + 350;
    if (lift?.started) skipUntil = Date.now() + 350;
    clear();
  }
  function piece(id: string) {
    return editor.pieces.find((p) => p.item.id === id);
  }
  function begin(id: string, points: Point[], rect: BoardRect) {
    if (lift || points.length === 0 || !rect.width || !rect.height) return;
    if (drag) {
      rebase(points);
      return;
    }
    const p = piece(id);
    if (!p) return;
    drag = {
      id,
      rect,
      before: copyPieces(editor.pieces),
      base: center(points),
      from: { ...p[editor.key] },
      multi: points.length > 1,
      moved: false,
    };
  }
  function rebase(points: Point[]) {
    if (!drag || points.length === 0) return;
    const p = piece(drag.id);
    if (!p) return cancel();
    drag.multi = drag.multi || points.length > 1;
    drag.base = center(points);
    drag.from = { ...p[editor.key] };
    state.ghost = null;
    state.away = false;
  }
  function move(points: Point[]) {
    const g = drag;
    if (!g || points.length === 0) return;
    if ((points.length > 1) !== !!g.base.span) return rebase(points);
    const p = piece(g.id);
    if (!p) return cancel();
    const pos = center(points);
    const dx = pos.x - g.base.x;
    const dy = pos.y - g.base.y;
    // 跨过 ±180° 时按最短角差判断抖动，纯旋转也能启动手势。
    const turn = ((pos.angle - g.base.angle + 540) % 360) - 180;
    if (
      !g.moved &&
      Math.hypot(dx, dy) < 5 &&
      Math.abs(pos.span - g.base.span) < 3 &&
      Math.abs(turn) < 3
    )
      return;
    g.moved = true;
    state.moving = g.id;
    state.away = !g.multi && !inside(g.rect, pos);
    if (state.away) {
      ghost(p.item, pos);
      return;
    }
    state.ghost = null;
    const layout = {
      ...g.from,
      r: (g.from.r + turn) % 360,
      x: g.from.x + (100 * dx) / g.rect.width,
      y: g.from.y + (100 * dy) / g.rect.height,
    };
    p[editor.key] = g.base.span
      ? scale(layout, pos.span / g.base.span)
      : fit(layout);
  }
  function end(pt: Point, remaining: Point[] = []) {
    const g = drag;
    if (!g) return;
    if (remaining.length > 0) return rebase(remaining);
    if (!g.multi) move([pt]);
    const p = piece(g.id);
    clear();
    skipBoardUntil = Date.now() + 350;
    if (!p) return;
    if (g.moved && !g.multi && !inside(g.rect, pt)) {
      editor.remove(g.id, g.before);
      return;
    }
    if (g.moved) {
      editor.checkpoint(g.before);
      p[editor.key].manual = true;
      p[editor.key].z = nextLayer(editor.pieces, editor.key);
    }
    editor.select(g.id, g.multi || g.moved);
  }
  function drop(g: Lift, pt: Point) {
    if (!inside(g.rect, pt)) return null;
    const pos = {
      x: (100 * (pt.x - g.rect.left)) / g.rect.width,
      y: (100 * (pt.y - g.rect.top)) / g.rect.height,
    };
    const kind = editor.classify(g.item).kind;
    const target = editor.pieces
      .filter(
        (p) => editor.classify(p.item).kind === kind && hit(p[editor.key], pos),
      )
      .sort((a, b) => b[editor.key].z - a[editor.key].z)[0];
    return { target: target?.item.id || '', pos };
  }
  function grab(item: Garment, pt: Point, rect: BoardRect, touch: boolean) {
    skipUntil = 0;
    if (drag || !rect.width || editor.selectedIds.includes(item.id)) return;
    clear();
    lift = { item, origin: pt, rect, started: false, touch };
    if (touch)
      timer = setTimeout(() => {
        if (!lift) return;
        lift.started = true;
        ghost(item, pt);
      }, 260);
  }
  function carry(pt: Point) {
    if (!lift) return false;
    const distance = Math.hypot(pt.x - lift.origin.x, pt.y - lift.origin.y);
    if (!lift.started) {
      if (lift.touch) {
        if (distance > 8) clear();
        return false;
      }
      if (distance < 5) return false;
      lift.started = true;
    }
    ghost(lift.item, pt);
    const target = drop(lift, pt);
    state.over = target ? target.target || 'board' : '';
    return true;
  }
  function release(pt: Point) {
    const g = lift;
    if (!g) return;
    clear();
    if (!g.started) return;
    skipUntil = Date.now() + 350;
    const dest = drop(g, pt);
    if (dest) editor.choose(g.item, dest.target, dest.pos);
  }
  function clickAllowed(board = false) {
    return Date.now() >= (board ? skipBoardUntil : skipUntil);
  }
  return {
    state,
    begin,
    rebase,
    move,
    end,
    grab,
    carry,
    release,
    cancel,
    clickAllowed,
  };
}
