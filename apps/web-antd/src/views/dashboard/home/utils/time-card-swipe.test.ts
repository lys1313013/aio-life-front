import { describe, expect, it, vi } from 'vitest';

import { createTimeCardSwipe } from './time-card-swipe';

function fixture() {
  let date = 0;
  let now = 1000;
  const release = vi.fn((step: number) => {
    date += step;
  });
  const drag = vi.fn();
  const swipe = createTimeCardSwipe(
    {
      canChange: (step) => date + step <= 0,
      enabled: () => true,
      onDrag: drag,
      onRelease: release,
      width: () => 360,
    },
    () => now,
  );
  return {
    swipe,
    release,
    drag,
    advance: (ms: number) => {
      now += ms;
    },
  };
}
const point = (x: number, y = 50) =>
  new PointerEvent('pointermove', {
    button: 0,
    clientX: x,
    clientY: y,
    isPrimary: true,
    pointerId: 1,
  });
const wheel = (x: number, y = 0) =>
  ({
    deltaX: x,
    deltaY: y,
    deltaMode: 0,
    ctrlKey: false,
    preventDefault: vi.fn(),
  }) as unknown as WheelEvent;

describe('首页时迹横滑', () => {
  it('今天边界逐渐增加阻力并回弹', () => {
    const f = fixture();
    f.swipe.pointerStart(point(240));
    f.swipe.pointerMove(point(160));
    const first = f.drag.mock.lastCall![0];
    f.swipe.pointerMove(point(80));
    const second = f.drag.mock.lastCall![0];
    expect(second).toBeLessThan(first);
    expect(second).toBeGreaterThan(first * 2);
    f.swipe.pointerEnd(point(80));
    expect(f.release).toHaveBeenCalledExactlyOnceWith(0);
    expect(f.swipe.ignoreClick()).toBe(true);
  });

  it('正常跟手，慢速短拖回弹，快速轻甩或长拖翻日', () => {
    const f = fixture();
    f.swipe.pointerStart(point(140));
    f.advance(180);
    f.swipe.pointerMove(point(180));
    expect(f.drag).toHaveBeenLastCalledWith(40);
    f.swipe.pointerEnd(point(180));
    expect(f.release).toHaveBeenLastCalledWith(0);

    f.swipe.pointerStart(point(140));
    f.advance(40);
    f.swipe.pointerMove(point(180));
    f.swipe.pointerEnd(point(180));
    expect(f.release).toHaveBeenLastCalledWith(-1);

    f.swipe.pointerStart(point(220));
    f.advance(400);
    f.swipe.pointerMove(point(80));
    f.swipe.pointerEnd(point(80));
    expect(f.release).toHaveBeenLastCalledWith(1);
  });

  it('最近的快速位移停顿后不再翻日', () => {
    const f = fixture();
    f.swipe.pointerStart(point(140));
    f.advance(30);
    f.swipe.pointerMove(point(190));
    f.advance(120);
    f.swipe.pointerEnd(point(190));
    expect(f.release).toHaveBeenCalledExactlyOnceWith(0);
  });

  it('触控板先跟手，再吸附，同一串惯性只翻一次', () => {
    const f = fixture();
    f.swipe.wheel(wheel(-30));
    expect(f.drag).toHaveBeenLastCalledWith(30);
    expect(f.release).not.toHaveBeenCalled();
    f.swipe.wheel(wheel(-30));
    f.swipe.wheel(wheel(-150));
    expect(f.release).toHaveBeenCalledExactlyOnceWith(-1);
    f.advance(250);
    f.swipe.wheel(wheel(100));
    expect(f.release).toHaveBeenLastCalledWith(1);
  });

  it('保留纵向滚动与缩放，指针取消时回弹', () => {
    const f = fixture();
    const vertical = wheel(3, 100);
    expect(f.swipe.wheel(vertical)).toBe(false);
    expect(vertical.preventDefault).not.toHaveBeenCalled();
    expect(f.swipe.wheel({ ...wheel(100), ctrlKey: true } as WheelEvent)).toBe(
      false,
    );

    f.swipe.pointerStart(point(140));
    f.swipe.pointerMove(point(141, 90));
    f.swipe.pointerEnd(point(280, 90));
    expect(f.release).not.toHaveBeenCalled();

    f.swipe.pointerStart(point(140));
    f.swipe.pointerMove(point(280));
    f.swipe.pointerCancel(point(280));
    f.swipe.pointerEnd(point(280));
    expect(f.release).toHaveBeenCalledExactlyOnceWith(0);
  });
});
