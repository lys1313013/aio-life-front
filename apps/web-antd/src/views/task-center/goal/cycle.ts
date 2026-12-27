import type { View } from '#/api/core/statistics';
import type { GoalCycleReq, StatisticMeasureReq } from '#/api/payload';

import dayjs from 'dayjs';

import { checkExerciseItem } from '#/views/data-query/views/fields';

export const cycleUnits = ['天', '周', '月', '季度', '半年', '年'];
export const cycleScopes = [
  { value: 'all', label: '全部日期' },
  { value: 'work', label: '法定工作日（含补班）' },
  { value: 'rest', label: '休息日（含节假日）' },
  { value: 'holiday', label: '节假日' },
  { value: 'weekdays', label: '指定星期' },
  { value: 'monthdays', label: '每月指定日期' },
];

export function intervalLimit(type: number) {
  return [365, 365, 120, 40, 20, 10][type - 1] ?? 365;
}
export function measureUnit(
  views: View[],
  measure?: null | StatisticMeasureReq,
) {
  if (!measure) return;
  const field = views
    .find((v) => v.code === measure.view)
    ?.fields.find((f) => f.code === measure.field);
  if (!field) return;
  if (measure.function === 'count' && measure.field !== 'records') return '条';
  return field.unit || (measure.function === 'distinct' ? '种' : undefined);
}
export function defaultCycle(): GoalCycleReq {
  return {
    interval: 1,
    scope: 'all',
    dates: [],
    excluded: [],
    mode: 'total',
    required: 1,
    conditions: [{ value: 1 }],
  };
}
export function cycleStart(type: number, now = dayjs()) {
  const today = now.startOf('day');
  if (type === 1) return today;
  if (type === 2) return today.subtract((today.day() + 6) % 7, 'day');
  const months = [1, 1, 1, 3, 6, 12][type - 1] ?? 1;
  return today.startOf('month').subtract(today.month() % months, 'month');
}
export function cycleTarget(cycle: GoalCycleReq, target?: number) {
  if (cycle.mode !== 'total') return target;
  return cycle.conditions.length > 1
    ? cycle.required
    : Number(cycle.conditions[0]?.value);
}
function measureKey(measure: StatisticMeasureReq, views: View[]) {
  const fields = views.find(view => view.code === measure.view)?.fields;
  const filters = measure.filters.map(({ field, operator, value }) => {
    const numeric = fields?.find(item => item.code === field)?.kind === 'number';
    // 按字段类型处理，字典 ID 和文本即使只含数字也不能转为 number。
    const normalized = numeric && /^-?\d{1,12}(\.\d{1,2})?$/.test(value) ? String(Number(value)) : value;
    return JSON.stringify([field, operator, normalized]);
  });
  return JSON.stringify([measure.view, measure.field, measure.function, [...new Set(filters)].sort()]);
}

export function validateCycle(
  rule: GoalCycleReq,
  automatic: boolean,
  target?: number,
  type = 1,
  views: View[] = [],
) {
  const limit = intervalLimit(type);
  if (
    !Number.isInteger(rule.interval) ||
    rule.interval < 1 ||
    rule.interval > limit
  )
    throw new Error(`请填写 1 至 ${limit} 的周期间隔`);
  if (['monthdays', 'weekdays'].includes(rule.scope) && rule.dates.length === 0)
    throw new Error('请选择有效日期');
  const measures = new Set<string>();
  for (const row of rule.conditions) {
    if (
      automatic &&
      (!row.measure?.view || !row.measure.field || !row.measure.function)
    )
      throw new Error('请选择数据源、统计字段和统计方式');
    if (automatic && row.measure) {
      checkExerciseItem(row.measure);
      const key = measureKey(row.measure, views);
      if (measures.has(key)) throw new Error('请勿重复添加同一指标');
      measures.add(key);
    }
    if (row.measure?.filters.some((f) => !f.value.trim()))
      throw new Error('请补全筛选条件');
    if (!(Number(row.value) > 0)) throw new Error('每项要求必须大于 0');
  }
  if (
    !(Number(target) > 0) ||
    (rule.mode === 'rate' && Number(target) > 100) ||
    (rule.mode === 'days' && !Number.isInteger(target))
  )
    throw new Error('请检查达标天数或达标比例');
}
