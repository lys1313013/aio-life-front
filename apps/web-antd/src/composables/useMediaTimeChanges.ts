import { useEventBus } from '@vueuse/core';

/** 时迹改绑时原卡片和新卡片都要重排，同类只通知一次。 */
export function useMediaTimeChanges() {
  const bus = useEventBus<'movie' | 'reading'>('media-time-changed');
  function notify(previous?: null | number, current?: null | number) {
    if (previous === 1 || current === 1) bus.emit('reading');
    if (previous === 2 || current === 2) bus.emit('movie');
  }
  return { notify, on: bus.on };
}
