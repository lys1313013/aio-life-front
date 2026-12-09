type DayStep = -1 | 0 | 1;

interface SwipeOptions {
  canChange: (step: number) => boolean;
  enabled: () => boolean;
  onDrag: (offset: number) => void;
  onRelease: (step: DayStep) => void;
  width: () => number;
}

const WHEEL_IDLE = 200;
const FLICK_WINDOW = 90;

/** 横向手势锁定后跟手移动。松手时按距离或最近速度吸附到相邻日期。 */
export function createTimeCardSwipe(
  options: SwipeOptions,
  now = () => performance.now(),
) {
  let pointer: null | {
    axis?: 'horizontal' | 'vertical';
    id: number;
    lastAt: number;
    lastX: number;
    speed: number;
    width: number;
    x: number;
    y: number;
  } = null;
  let wheelAt = -Infinity;
  let wheelX = 0;
  let wheelY = 0;
  let wheelHandled = false;
  let wheelTimer: ReturnType<typeof setTimeout> | undefined;
  let suppressUntil = 0;

  function drag(dx: number, width: number) {
    const distance = Math.abs(dx);
    const step = dx < 0 ? 1 : -1;
    // 今天之后没有日期页，越往外拉阻力越明显。
    const offset = options.canChange(step)
      ? Math.min(width, distance)
      : distance / (2.5 + (8 * distance) / width);
    options.onDrag(Math.sign(dx) * offset);
  }

  function cancel() {
    pointer = null;
    clearTimeout(wheelTimer);
    wheelTimer = undefined;
    wheelAt = -Infinity;
  }

  function pointerStart(event: PointerEvent) {
    if (
      !event.isPrimary ||
      event.button !== 0 ||
      pointer ||
      wheelTimer ||
      !options.enabled()
    )
      return;
    const width = options.width();
    if (!width) return;
    pointer = {
      id: event.pointerId,
      lastAt: now(),
      lastX: event.clientX,
      speed: 0,
      width,
      x: event.clientX,
      y: event.clientY,
    };
    suppressUntil = 0;
  }

  function pointerMove(event: PointerEvent) {
    if (!pointer || event.pointerId !== pointer.id) return;
    if (
      !options.enabled() ||
      (event.pointerType === 'mouse' && event.buttons !== 1)
    ) {
      pointerCancel(event);
      return;
    }
    const dx = event.clientX - pointer.x;
    const dy = event.clientY - pointer.y;
    if (!pointer.axis && Math.max(Math.abs(dx), Math.abs(dy)) > 8) {
      pointer.axis =
        Math.abs(dx) > Math.abs(dy) * 1.5 ? 'horizontal' : 'vertical';
    }
    if (pointer.axis) suppressUntil = now() + 400;
    if (pointer.axis !== 'horizontal') return;

    const stamp = now();
    pointer.speed =
      (event.clientX - pointer.lastX) / Math.max(1, stamp - pointer.lastAt);
    pointer.lastAt = stamp;
    pointer.lastX = event.clientX;
    drag(dx, pointer.width);
  }

  function pointerEnd(event: PointerEvent) {
    if (!pointer || event.pointerId !== pointer.id) return;
    const gesture = pointer;
    pointer = null;
    if (gesture.axis) suppressUntil = now() + 400;
    if (gesture.axis !== 'horizontal') return;

    const dx = event.clientX - gesture.x;
    const speed = now() - gesture.lastAt <= FLICK_WINDOW ? gesture.speed : 0;
    const flick =
      Math.abs(dx) >= 18 &&
      Math.sign(speed) === Math.sign(dx) &&
      Math.abs(speed) >= 0.45;
    const step = dx < 0 ? 1 : -1;
    const turn =
      options.enabled() &&
      options.canChange(step) &&
      (Math.abs(dx) >= gesture.width / 3 || flick);
    options.onRelease(turn ? step : 0);
  }

  function pointerCancel(event: PointerEvent) {
    if (!pointer || event.pointerId !== pointer.id) return;
    const horizontal = pointer.axis === 'horizontal';
    pointer = null;
    if (horizontal) options.onRelease(0);
  }

  function wheel(event: WheelEvent) {
    if (event.ctrlKey || pointer) return false;
    const stamp = now();
    // 同一串触控板惯性只翻一天。
    if (stamp - wheelAt > WHEEL_IDLE) {
      wheelX = wheelY = 0;
      wheelHandled = false;
    }
    wheelAt = stamp;
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 100 : 1;
    wheelX += event.deltaX * unit;
    wheelY += event.deltaY * unit;
    if (Math.abs(wheelX) <= Math.abs(wheelY) * 1.5) return false;

    event.preventDefault();
    if (wheelHandled) return true;
    if (!options.enabled()) {
      wheelHandled = true;
      return true;
    }
    const width = options.width();
    if (!width) return true;

    suppressUntil = stamp + 400;
    const step = wheelX > 0 ? 1 : -1;
    clearTimeout(wheelTimer);
    wheelTimer = undefined;
    if (Math.abs(wheelX) >= 50 && options.canChange(step)) {
      wheelHandled = true;
      options.onRelease(step);
    } else {
      drag(-wheelX, width);
      wheelTimer = setTimeout(() => {
        wheelTimer = undefined;
        options.onRelease(0);
      }, WHEEL_IDLE);
    }
    return true;
  }

  return {
    cancel,
    ignoreClick: () => now() < suppressUntil,
    pointerCancel,
    pointerEnd,
    pointerMove,
    pointerStart,
    wheel,
  };
}
