interface TimeRange {
  id?: string;
  date?: string;
  startMinute: number;
  endMinute: number;
}

// 每段都包含首尾分钟。推荐接口的占用记录可能只带起止分钟。
export interface MinuteRange {
  min: number;
  max: number;
}

export function freeTimeRanges(
  record: Pick<TimeRange, 'date' | 'id'>,
  existing: TimeRange[],
) {
  const occupied = existing
    .filter(
      (item) =>
        (!record.id || item.id !== record.id) &&
        (!item.date || item.date === record.date),
    )
    .sort((a, b) => a.startMinute - b.startMinute);
  const ranges: MinuteRange[] = [];
  let min = 0;
  for (const item of occupied) {
    if (min < item.startMinute) ranges.push({ min, max: item.startMinute - 1 });
    min = Math.max(min, item.endMinute + 1);
  }
  if (min <= 1439) ranges.push({ min, max: 1439 });
  return ranges;
}

// 空档包含首尾分钟，只统计当前分钟之前已经过去的部分。
export function freeMinutesBefore(ranges: MinuteRange[], nowMinutes: number) {
  let minutes = 0;
  for (const { min, max } of ranges) {
    if (min >= nowMinutes) break;
    minutes += Math.min(max + 1, nowMinutes) - min;
  }
  return minutes;
}

export function endBounds(ranges: MinuteRange[], start: number) {
  const gap = ranges.find((range) => start >= range.min && start <= range.max);
  return { min: start, max: gap?.max ?? -1 };
}

// 同一空档内微调时保留结束时间，跨段或越过原终点时平移并截断。
export function linkedEndMinute(
  ranges: MinuteRange[],
  start: number,
  previous: number,
  end: number,
) {
  const gap = ranges.find((range) => start >= range.min && start <= range.max);
  if (!gap) return end;
  if (
    previous >= gap.min &&
    previous <= gap.max &&
    start <= end &&
    end <= gap.max
  )
    return end;
  return Math.min(gap.max, start + Math.max(0, end - previous));
}

// 小时列优先在目标小时内吸附，避免部分占用的小时跳到相邻小时。
export function nearestTime(
  value: number,
  ranges: MinuteRange[],
  withinHour = false,
) {
  const floor = withinHour ? Math.floor(value / 60) * 60 : 0;
  const ceiling = withinHour ? floor + 59 : 1439;
  let best = -1;
  for (const range of ranges) {
    const min = Math.max(floor, range.min);
    const max = Math.min(ceiling, range.max);
    if (min > max) continue;
    const candidate = Math.max(min, Math.min(max, value));
    if (best < 0 || Math.abs(candidate - value) < Math.abs(best - value))
      best = candidate;
    if (candidate >= value) break;
  }
  return best;
}

export function clampTimeSelection(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

// 数字键盘可直接输入四位时间，保留未输完的文本供表单校验。
export function parseTimeInput(text: string): null | number {
  const match = /^(\d{1,2}):?(\d{2})$/.exec(text.trim());
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  return hour < 24 && minute < 60 ? hour * 60 + minute : null;
}
