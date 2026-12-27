import type { DailyStatusOptionVO, DailyStatusRecordVO } from '#/api/payload';

import stickers from './stickers.json';

export interface StatusOption {
  statusText: string;
  stickerKey: null | string;
}

export interface StatusDay extends StatusOption {
  id: string;
  statusDate: string;
}

export type Sticker = (typeof stickers)[number];

export const groups = [
  { key: 'daily', label: '日常' },
  { key: 'work', label: '工作' },
  { key: 'travel', label: '出行' },
  { key: 'food', label: '饮食' },
  { key: 'exercise', label: '运动' },
  { key: 'leisure', label: '休闲' },
];

const byKey = new Map(stickers.map((item) => [item.key, item]));

export function groupStickers(group: string) {
  return stickers.filter((item) => item.group === group);
}

export function stickerSvg(key: null | string, dark: boolean) {
  const icon = key && byKey.get(key);
  if (!icon) return '';
  const paths = icon.body
    .replaceAll('currentColor', dark ? icon.dark : icon.light)
    .replaceAll(
      'class="stamp-shade"',
      dark ? 'opacity="0.6"' : 'opacity="0.5"',
    );
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24">${
    paths
  }</svg>`;
}

export function readOption(row: DailyStatusOptionVO): StatusOption {
  if (!row.statusText?.trim()) throw new Error('状态文字缺失');
  return { statusText: row.statusText, stickerKey: row.stickerKey ?? null };
}

export function readDay(row: DailyStatusRecordVO): StatusDay {
  if (typeof row.id !== 'string' || !row.id || !row.statusDate)
    throw new Error('记录不完整');
  return { ...readOption(row), id: row.id, statusDate: row.statusDate };
}

export function dateSpan(first: string, last: string) {
  const [startDate, endDate] = first <= last ? [first, last] : [last, first];
  // 本地日期只用于确定日历格。使用 UTC 的日序差，避开夏令时的 23/25 小时日。
  const ordinal = (day: string) => {
    const [y, m, d] = day.split('-').map(Number);
    return Date.UTC(y!, m! - 1, d!) / 86_400_000;
  };
  return {
    startDate,
    endDate,
    days: ordinal(endDate) - ordinal(startDate) + 1,
  };
}

export function shortDate(date: string, year = false) {
  return (year ? `${date.slice(0, 4)}.` : '') + date.slice(5).replace('-', '.');
}

export function moveMonth(month: string, step: number) {
  const value = new Date(
    Number(month.slice(0, 4)),
    Number(month.slice(5)) - 1 + step,
    1,
  );
  const year = value.getFullYear();
  return year < 1000 || year > 9999
    ? month
    : `${year}-${String(value.getMonth() + 1).padStart(2, '0')}`;
}

export const weekdays = ['一', '二', '三', '四', '五', '六', '日'];
export const months = [
  '一',
  '二',
  '三',
  '四',
  '五',
  '六',
  '七',
  '八',
  '九',
  '十',
  '十一',
  '十二',
];

// 圆环和月分布共用同一组灰阶。亮暗主题下都以最高对比度表示选中状态。
const lightTones = [
  '#1a1a1a',
  '#666666',
  '#969696',
  '#494949',
  '#b9b9b9',
  '#7c7c7c',
  '#353535',
  '#a8a8a8',
];
const darkTones = [
  '#f7f7f7',
  '#ababab',
  '#858585',
  '#c6c6c6',
  '#626262',
  '#999999',
  '#d8d8d8',
  '#737373',
];

function point(radius: number, angle: number) {
  return [80 + radius * Math.sin(angle), 80 - radius * Math.cos(angle)]
    .map((n) => n.toFixed(3))
    .join(' ');
}

// 用封闭扇形路径绘制可点选的圆环，原生端也无需支持 CSS 渐变和 SVG 虚线。
function sector(start: number, end: number) {
  const gap =
    end - start === 1 ? 0.000_001 : Math.min(0.0035, (end - start) * 0.08);
  const a = (start + gap) * 2 * Math.PI;
  const b = (end - gap) * 2 * Math.PI;
  const large = b - a > Math.PI ? 1 : 0;
  return `M${point(75, a)} A75 75 0 ${large} 1 ${point(75, b)} L${point(
    57,
    b,
  )} A57 57 0 ${large} 0 ${point(57, a)} Z`;
}

export function distribution(days: StatusDay[], period: string, dark: boolean) {
  const byText = new Map<
    string,
    { count: number; first: string; monthly: number[]; text: string }
  >();
  let total = 0;
  for (const { statusDate, statusText } of days) {
    if (!statusDate.startsWith(`${period}-`)) continue;
    const item = byText.get(statusText) ?? {
      count: 0,
      first: statusDate,
      monthly: Array.from({ length: 12 }, () => 0),
      text: statusText,
    };
    const index = Number(statusDate.slice(5, 7)) - 1;
    item.monthly[index] = (item.monthly[index] ?? 0) + 1;
    item.count++;
    if (item.first > statusDate) item.first = statusDate;
    byText.set(statusText, item);
    total++;
  }
  const palette = dark ? darkTones : lightTones;
  let position = 0;
  const rows = [...byText.values()]
    .sort((a, b) => b.count - a.count || a.first.localeCompare(b.first))
    .map((item, index) => {
      const start = position / total;
      position += item.count;
      const end = position / total;
      return {
        ...item,
        color: palette[index % palette.length]!,
        end,
        path: sector(start, end),
        percent: `${Number(((item.count * 100) / total).toFixed(1))}%`,
      };
    });
  return { rows, total };
}

export function monthSummary(
  year: number,
  rows: ReturnType<typeof distribution>['rows'],
  filter: string,
) {
  return Array.from({ length: 12 }, (_, i) => {
    const days = new Date(year, i + 1, 0).getDate();
    let count = 0;
    const bars = [];
    for (const row of rows) {
      const hits = row.monthly[i] ?? 0;
      if (!hits || (filter && filter !== row.text)) continue;
      count += hits;
      bars.push({
        color: row.color,
        text: row.text,
        width: `${(hits * 100) / days}%`,
      });
    }
    return { month: i + 1, bars, count };
  });
}

export function ringHit(
  x: number,
  y: number,
  rows: ReturnType<typeof distribution>['rows'],
) {
  const radius = Math.hypot(x - 80, y - 80);
  if (radius < 49 || radius > 80) return '';
  const turn = (Math.atan2(x - 80, 80 - y) / (Math.PI * 2) + 1) % 1;
  return rows.find((row) => turn < row.end)?.text ?? '';
}
