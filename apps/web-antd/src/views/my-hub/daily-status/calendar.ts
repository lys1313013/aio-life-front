import dayjs from 'dayjs';

export function calendarToday() {
  return dayjs().format('YYYY-MM-DD');
}

export function calendarDayLabel(value: string, showYear = false) {
  const date = dayjs(value);
  return `${date.format(showYear ? 'YYYY年M月D日' : 'M月D日')} 周${
    '日一二三四五六'[date.day()]
  }`;
}

export function calendarMonth(year: number, month: number) {
  const first = dayjs(new Date(year, month - 1, 1));
  const offset = (first.day() + 6) % 7;
  return Array.from({ length: 42 }, (_, i) => {
    const date = first.add(i - offset, 'day');
    return {
      value: date.format('YYYY-MM-DD'),
      day: date.date(),
      outside: date.month() !== first.month(),
    };
  });
}
