import dayjs from 'dayjs';
import { expect, it } from 'vitest';

import {
  compareCategories,
  groupSlotsByDate,
  summarizeSlots,
} from './tracker-summary';
import { useTrackerCalendar } from './useTrackerCalendar';

it('按日索引不漏记录，父子同选按闭区间去重，日均保留其他分类活跃日', () => {
  const categories = [
    { id: 'work', name: '工作', color: 'red', isTrackTime: true },
    {
      id: 'coding',
      name: '编程',
      color: 'green',
      parentId: 'work',
      isTrackTime: true,
    },
    {
      id: 'rest',
      name: '休息',
      color: 'blue',
      isTrackTime: true,
      isHidden: true,
    },
  ];
  const slots = [
    {
      id: '9007199254740999',
      date: '2026-12-30',
      startMinute: 0,
      endMinute: 0,
      categoryId: 'work',
    },
    {
      id: '2',
      date: '2026-12-30',
      startMinute: 1,
      endMinute: 119,
      categoryId: 'coding',
    },
    {
      id: '3',
      date: '2026-12-31',
      startMinute: 1439,
      endMinute: 1439,
      categoryId: 'rest',
    },
  ];
  expect(groupSlotsByDate(slots).get('2026-12-30')).toEqual(slots.slice(0, 2));
  const stats = summarizeSlots(slots, ['work', 'coding'], categories);
  expect(stats.totalDuration).toBe(120);
  expect(stats.averageDuration).toBe(60);
  expect(
    compareCategories(categories, stats.totals, new Map([['work', 140]])),
  ).toEqual([
    { id: 'work', name: '工作', currentDuration: 120, diff: -20, absDiff: 20 },
    {
      id: 'coding',
      name: '工作 / 编程',
      currentDuration: 119,
      diff: 119,
      absDiff: 119,
    },
  ]);
});
it('月末切到短月选中有效日，跨年周起点为周一', () => {
  const calendar = useTrackerCalendar(dayjs('2024-01-31'));
  calendar.statMode.value = 'month';
  calendar.shiftPeriod(1);
  expect(calendar.monthDays.value).toHaveLength(29);
  expect(calendar.currentDayInfo.value.date).toBe('2024-02-29');
  calendar.selectDay('2027-01-01');
  expect(calendar.weekDays.value[0]).toEqual({
    date: '2026-12-28',
    weekday: '一',
  });
  expect(calendar.weekDays.value[6]?.date).toBe('2027-01-03');
});
