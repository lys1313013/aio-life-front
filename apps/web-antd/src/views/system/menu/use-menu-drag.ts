import { onBeforeUnmount, onDeactivated, ref } from 'vue';

const HOLD_DELAY = 300;
const MOVE_TOLERANCE = 5;
const SCROLL_EDGE = 28;

function findMenuRow(element: Element | null | undefined) {
  const row =
    element?.closest<HTMLElement>('.ant-tree-treenode') ??
    element?.closest<HTMLElement>('[data-menu-id]');
  const id =
    row?.dataset.menuId ??
    row?.querySelector<HTMLElement>('[data-menu-id]')?.dataset.menuId;
  if (row && id) return { row, id };
}

function findScrollContainer(region: HTMLElement) {
  for (let node: HTMLElement | null = region; node; node = node.parentElement) {
    if (
      node.scrollHeight > node.clientHeight &&
      ['auto', 'scroll'].includes(window.getComputedStyle(node).overflowY)
    )
      return node;
  }
  return document.scrollingElement;
}

export function useMenuDrag(options: {
  canDrop: (sourceId: string, targetId: string) => boolean;
  canStart: (id: string) => boolean;
  drop: (sourceId: string, targetId: string, after: boolean) => void;
}) {
  const source = ref<{ id: string; region: HTMLElement }>();
  const target = ref<{ after: boolean; id: string }>();
  let cancelPress: (() => void) | undefined;
  let handleTouchMove: ((event: TouchEvent) => void) | undefined;
  let suppressClick = false;

  function cancel() {
    cancelPress?.();
  }

  function start(event: MouseEvent | TouchEvent) {
    cancel();
    if (!(event.currentTarget instanceof HTMLElement)) return;
    const region = event.currentTarget;
    const isTouch = 'touches' in event;
    const point = isTouch ? event.touches[0] : event;
    if ((isTouch ? event.touches.length !== 1 : event.button !== 0) || !point)
      return;
    const touchId = 'identifier' in point ? point.identifier : undefined;
    const item = findMenuRow(
      (event.target as Element | null)?.closest('[data-menu-drag-handle]'),
    );
    if (!item || !options.canStart(item.id)) return;
    const { id } = item;

    const listeners = new AbortController();
    const { signal } = listeners;
    let x = point.clientX;
    let y = point.clientY;
    let frame = 0;
    let scroll: Element | null = null;
    const timer = window.setTimeout(() => {
      if (!region.contains(item.row) || !options.canStart(id)) {
        cancel();
        return;
      }
      scroll = findScrollContainer(region);
      source.value = { id, region };
    }, HOLD_DELAY);
    cancelPress = () => {
      if (source.value) suppressClick = true;
      listeners.abort();
      window.clearTimeout(timer);
      window.cancelAnimationFrame(frame);
      source.value = undefined;
      target.value = undefined;
      handleTouchMove = undefined;
      cancelPress = undefined;
    };

    function findTarget() {
      const candidate = findMenuRow(document.elementFromPoint(x, y));
      if (
        !candidate ||
        !region.contains(candidate.row) ||
        !options.canDrop(id, candidate.id)
      )
        return undefined;
      const { top, height } = candidate.row.getBoundingClientRect();
      return { id: candidate.id, after: y >= top + height / 2 };
    }

    function scrollNearEdge() {
      if (!scroll) return;
      const { left, right } = region.getBoundingClientRect();
      const viewport = scroll === document.scrollingElement;
      const bounds = scroll.getBoundingClientRect();
      const top = viewport ? 0 : Math.max(0, bounds.top);
      const bottom = viewport
        ? window.innerHeight
        : Math.min(window.innerHeight, bounds.bottom);
      if (x >= left && x <= right && y >= top && y <= bottom) {
        const edge = Math.min(SCROLL_EDGE, (bottom - top) / 4);
        const delta = y < top + edge ? -6 : y > bottom - edge ? 6 : 0;
        const before = scroll.scrollTop;
        if (delta) scroll.scrollTop += delta;
        if (scroll.scrollTop !== before) target.value = findTarget();
      }
      frame = window.requestAnimationFrame(scrollNearEdge);
    }

    function findPoint(input: MouseEvent | TouchEvent) {
      return 'changedTouches' in input
        ? Array.from(input.changedTouches).find(
            (touch) => touch.identifier === touchId,
          )
        : input;
    }

    function move(input: MouseEvent | TouchEvent) {
      if ('buttons' in input && (input.buttons & 1) === 0) {
        cancel();
        return;
      }
      const current = findPoint(input);
      if (!current) return;
      if (!source.value) {
        if (
          Math.hypot(current.clientX - x, current.clientY - y) > MOVE_TOLERANCE
        )
          cancel();
        return;
      }
      // A browser-managed scroll can no longer be turned into a drag.
      if ('changedTouches' in input && !input.cancelable) {
        cancel();
        return;
      }
      if (input.cancelable) input.preventDefault();
      x = current.clientX;
      y = current.clientY;
      target.value = findTarget();
      if (!frame) frame = window.requestAnimationFrame(scrollNearEdge);
    }

    function finish(input: MouseEvent | TouchEvent) {
      const current = findPoint(input);
      if (!current) return;
      x = current.clientX;
      y = current.clientY;
      const destination = source.value && frame ? findTarget() : undefined;
      cancel();
      if (destination) options.drop(id, destination.id, destination.after);
    }

    if (isTouch) {
      handleTouchMove = move;
      window.addEventListener('touchend', finish, { signal });
      window.addEventListener('touchcancel', cancel, { signal });
    } else {
      window.addEventListener('mousemove', move, { signal });
      window.addEventListener('mouseup', finish, { signal });
    }
    window.addEventListener('blur', cancel, { signal });
    window.addEventListener(
      'keydown',
      (input) => {
        if (input.key === 'Escape') cancel();
      },
      { signal },
    );
  }

  function guardClick(event: MouseEvent) {
    if (!suppressClick || event.detail === 0) return;
    event.preventDefault();
    event.stopPropagation();
    suppressClick = false;
  }

  function guardContextMenu(event: MouseEvent) {
    if (cancelPress && (source.value || event.button === 0))
      event.preventDefault();
  }

  function resetClick() {
    suppressClick = false;
  }

  function moveTouch(event: TouchEvent) {
    // Keep this listener on the region from the start so an armed hold can stop scrolling.
    handleTouchMove?.(event);
  }

  function rowClass(id: string, region: HTMLElement | undefined) {
    if (!source.value || source.value.region !== region) return '';
    if (source.value.id === id) return 'menu-drag-grabbed';
    if (target.value?.id === id) {
      return target.value.after ? 'menu-drag-after' : 'menu-drag-before';
    }
    return '';
  }

  onBeforeUnmount(cancel);
  onDeactivated(cancel);

  return {
    guardClick,
    guardContextMenu,
    moveTouch,
    resetClick,
    rowClass,
    start,
  };
}
