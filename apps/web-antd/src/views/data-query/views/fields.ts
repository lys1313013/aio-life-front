import type { Choice, StatisticField } from '#/api/core/statistics';
import type {
  StatisticDefinitionReq,
  StatisticMeasureReq,
} from '#/api/payload';

export const functions: Record<string, string> = {
  sum: '求和',
  avg: '平均值',
  max: '最大值',
  min: '最小值',
  count: '计数',
  distinct: '去重计数',
};
const operators: Record<string, string> = {
  eq: '等于',
  ne: '不等于',
  gte: '至少',
  gt: '大于',
  lte: '至多',
  lt: '小于',
};
export const options = (items: Choice[]) =>
  items.map((i) => ({ label: i.name, value: i.code }));
export const aggregates = (items: string[]) =>
  items.map((key) => ({ label: functions[key], value: key }));
export const comparisons = (numeric: boolean) =>
  Object.entries(operators)
    .filter(([key]) => numeric || key === 'eq' || key === 'ne')
    .map(([value, label]) => ({ label, value }));

export function initMeasure(
  view: string,
  fields: StatisticField[],
): StatisticMeasureReq {
  const first = fields.find((field) => field.functions.length > 0);
  return {
    view,
    field: first?.code ?? '',
    function: first?.functions[0] ?? '',
    filters: [],
  };
}

export function needsExerciseItem(field: string, fn: string) {
  return field === 'quantity' && (fn === 'sum' || fn === 'avg');
}

export function checkExerciseItem(measure: StatisticMeasureReq) {
  if (!needsExerciseItem(measure.field, measure.function)) return;
  const ids = new Set(
    measure.filters
      .filter(
        (f) => f.field === 'exerciseType' && f.operator === 'eq' && f.value,
      )
      .map((f) => f.value),
  );
  if (ids.size !== 1) throw new Error('请选择一个具体运动项目');
}

export function checkDraft(draft: StatisticDefinitionReq) {
  if (!draft.name.trim()) return '请填写名称';
  if (!/^[a-z][a-z0-9_]{1,47}$/.test(draft.code))
    return '标识符用小写字母开头，可含数字和下划线，共 2 至 48 位';
  if (!draft.source || !draft.dateField) return '请选择主表和日期';
  if (!draft.fields.some((f) => f.functions.length > 0))
    return '请至少开放一种统计方式';
  for (const f of draft.fields) {
    if (!f.name.trim()) return '请填写字段名称';
    if (!f.filterable && f.functions.length === 0)
      return `请为「${f.name}」开启筛选或统计方式`;
  }
  if (
    draft.source === 'exercise_record' &&
    draft.fields.some((f) =>
      f.functions.some((fn) => needsExerciseItem(f.code, fn)),
    ) &&
    !draft.fields.some((f) => f.code === 'exerciseType' && f.filterable)
  )
    return '运动数量求和或平均需要开放运动类型筛选';
  if (draft.filters.some((f) => !f.value.trim())) return '请补全固定条件';
  return '';
}
