import type { WeeklyAnalysisVO } from '#/api/payload';

export const weekdays = ['一', '二', '三', '四', '五', '六', '日'];

export function analysisView(report: WeeklyAnalysisVO) {
  const { time, exercise, reading } = report;
  const categories = time?.categories ?? [];
  const segments = categories
    .slice(0, 3)
    .map(({ name, minutes, previousMinutes }) => ({
      name,
      minutes,
      previousMinutes,
    }));
  if (categories.length > 3) {
    const rest = categories.slice(3);
    segments.push({
      name: '其他分类',
      minutes: rest.reduce((sum, row) => sum + row.minutes, 0),
      previousMinutes: rest.reduce((sum, row) => sum + row.previousMinutes, 0),
    });
  }
  const scale = Math.max(time?.minutes ?? 0, time?.previousMinutes ?? 0, 1);
  const periods = [
    {
      label: '本期',
      value: time?.metric?.value,
      widths: segments.map((row) => (row.minutes * 100) / scale),
    },
    {
      label: '上期',
      value: time?.previousValue,
      widths: segments.map((row) => (row.previousMinutes * 100) / scale),
    },
  ];
  const workouts = exercise?.workouts ?? [];
  const days = reading?.days ?? [];
  const peak = Math.max(0, ...days.map((day) => day.seconds));
  return {
    ...report,
    metrics: [time?.metric, exercise?.metric, reading?.metric].filter(
      (metric) => metric != null,
    ),
    segments,
    periods,
    categories,
    workouts,
    activity: weekdays.map((label, index) => ({
      label,
      active: workouts.some((day) => day.weekday === index + 1),
    })),
    peakIndex: Math.max(
      0,
      days.findIndex((day) => day.seconds === peak),
    ),
    days: days.map((day, index) => ({
      label: weekdays[index],
      height: peak ? (day.seconds * 100) / peak : 0,
      description: `${day.weekday} · ${
        day.value
      }${peak > 0 && day.seconds === peak ? ' · 本期最多' : ''}`,
    })),
  };
}
