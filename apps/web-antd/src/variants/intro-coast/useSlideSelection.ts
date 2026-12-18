import type { Ref } from 'vue';

import { ref } from 'vue';

import { useSwipe } from '@vueuse/core';

export function useSlideSelection(
  swipeArea: Ref<HTMLElement | undefined>,
  count: number,
  initial = 0,
  onSwipe?: () => void,
) {
  const selected = ref(initial);

  useSwipe(swipeArea, {
    onSwipeEnd(_, direction) {
      if (direction !== 'left' && direction !== 'right') return;
      onSwipe?.();
      const step = direction === 'left' ? 1 : -1;
      selected.value = (selected.value + step + count) % count;
    },
  });

  return selected;
}
