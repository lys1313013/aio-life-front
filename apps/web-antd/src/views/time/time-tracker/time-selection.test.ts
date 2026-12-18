import { describe, expect, it } from 'vitest';

import {
  endBounds,
  freeMinutesBefore,
  freeTimeRanges,
  linkedEndMinute,
  nearestTime,
} from './time-selection';

const record = {
  id: '9223372036854775807',
  date: '2026-10-04',
  startMinute: 600,
  endMinute: 659,
};
const existing = [
  record,
  { startMinute: 540, endMinute: 599 },
  { startMinute: 680, endMinute: 700 },
];

describe('时迹时间禁选范围', () => {
  it('累计已过去的空档，合并重叠记录，不扣除未来分钟', () => {
    const ranges = freeTimeRanges({}, [
      { startMinute: 800, endMinute: 820 },
      { startMinute: 760, endMinute: 790 },
      { startMinute: 60, endMinute: 90 },
      { startMinute: 80, endMinute: 119 },
    ]);
    expect(freeMinutesBefore(ranges, 0)).toBe(0);
    expect(freeMinutesBefore(ranges, 780)).toBe(700);
    expect(freeMinutesBefore([], 780)).toBe(0);
  });

  it('排除自身与其他日期，合并乱序重叠记录，允许选择所有空档', () => {
    const ranges = freeTimeRanges(record, [
      ...[...existing].reverse(),
      { startMinute: 681, endMinute: 690 },
      { date: '2026-10-03', startMinute: 0, endMinute: 1439 },
    ]);
    expect(ranges).toEqual([
      { min: 0, max: 539 },
      { min: 600, max: 679 },
      { min: 701, max: 1439 },
    ]);
    expect(endBounds(ranges, 600)).toEqual({ min: 600, max: 679 });
    expect(endBounds(ranges, 650).max).toBe(679);
    expect(endBounds(ranges, 680).max).toBe(-1);
    expect(nearestTime(660, ranges, true)).toBe(660);
    expect(nearestTime(700, ranges, true)).toBe(701);
    expect(nearestTime(540, ranges, true)).toBe(-1);
  });
  it('同段微调不动结束，跨段保留时长，向前、向后及日末均截断', () => {
    const ranges = freeTimeRanges(record, existing);
    expect(linkedEndMinute(ranges, 615, 600, 659)).toBe(659);
    expect(linkedEndMinute(ranges, 660, 600, 659)).toBe(679);
    expect(linkedEndMinute(ranges, 500, 600, 659)).toBe(539);
    expect(linkedEndMinute(ranges, 720, 600, 659)).toBe(779);
    expect(linkedEndMinute(ranges, 1439, 600, 659)).toBe(1439);
  });
  it('保留单分钟空档，全天占用时没有可选时间', () => {
    expect(
      freeTimeRanges(record, [{ startMinute: 1, endMinute: 1438 }]),
    ).toEqual([
      { min: 0, max: 0 },
      { min: 1439, max: 1439 },
    ]);
    expect(
      freeTimeRanges(record, [{ startMinute: 0, endMinute: 1439 }]),
    ).toEqual([]);
  });
});
