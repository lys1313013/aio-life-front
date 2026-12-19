import type { QueryDataset, QueryInput } from '#/api/core/data-query';

import dayjs from 'dayjs';

export const visualPageSize = 20;

const views = {
  time_record: {
    defaultColumns: ['date', 'title', 'category.name', 'durationMinutes'],
    period: 'day',
    relation: 'category',
    metric: 'durationMinutes',
    metricLabel: '时长（分钟）',
  },
  income_month: {
    defaultColumns: ['month', 'incomeType.name', 'monthlyAmount'],
    period: 'month',
    relation: 'incomeType',
    metric: 'monthlyAmount',
    metricLabel: '税前金额（元）',
  },
} as const;

export interface VisualQuery {
  columns: string[];
  direction: 'Asc' | 'Desc';
  end: string;
  maximum: string;
  minimum: string;
  relationName: string;
  sort: string;
  start: string;
}

export function visualView(model: QueryDataset) {
  if (model.name !== 'time_record' && model.name !== 'income_month') return;
  const view = views[model.name];
  const range = model.rangeFields[0];
  if (!range || !model.fields[range]) return;
  const relation = model.relations[view.relation];
  const columns = [
    ...Object.entries(model.fields).map(([value, field]) => ({
      label: field.unit ? `${field.label}（${field.unit}）` : field.label,
      value,
    })),
    ...Object.entries(model.relations).flatMap(([name, relation]) =>
      Object.entries(relation.fields).map(([key, field]) => ({
        label:
          key === 'name'
            ? relation.label
            : `${relation.label} · ${field.label}`,
        value: `${name}.${key}`,
      })),
    ),
  ];
  return {
    ...view,
    range,
    columns,
    relationLabel: relation?.fields.name?.filterOperators.includes('_eq')
      ? relation.label
      : undefined,
    hasMetric:
      model.fields[view.metric]?.filterOperators.includes('_gte') &&
      model.fields[view.metric]?.filterOperators.includes('_lte'),
    sortOptions: columns.filter(({ value }) => model.fields[value]?.sortable),
  };
}

export type VisualView = NonNullable<ReturnType<typeof visualView>>;

export function initialVisualQuery(
  view: VisualView,
  field: string,
): VisualQuery {
  const now = dayjs();
  const available = new Set(view.columns.map(({ value }) => value));
  const columns: string[] = view.defaultColumns.filter((column) =>
    available.has(column),
  );
  if (available.has(field) && !columns.includes(field)) columns.push(field);
  return {
    columns,
    direction: 'Desc',
    end: now.endOf('month').format('YYYY-MM-DD'),
    maximum: '',
    minimum: '',
    relationName: '',
    sort: view.range,
    start: now.startOf('month').format('YYYY-MM-DD'),
  };
}

function metricValue(input: string, view: VisualView) {
  const value = input.trim();
  if (!value) return;
  if (view.period === 'month') {
    if (/^\d{1,8}(?:\.\d{1,2})?$/.test(value)) return value;
    throw new Error('税前金额应为 0 到 99999999.99，最多两位小数');
  }
  if (/^\d{1,4}$/.test(value) && Number(value) <= 1440) return Number(value);
  throw new Error('时长应为 0 到 1440 的整数分钟');
}

export function buildVisualQuery(
  model: QueryDataset,
  view: VisualView,
  form: VisualQuery,
  offset: number,
): QueryInput {
  const start = dayjs(form.start).startOf(view.period);
  const end = dayjs(form.end).startOf(view.period).add(1, view.period);
  if (!form.start || !form.end || !start.isValid() || !end.isAfter(start))
    throw new Error(
      view.period === 'month' ? '请选择有效的月份范围' : '请选择有效的日期范围',
    );
  if (end.diff(start, 'day') > model.maxDateRangeDays)
    throw new Error(`查询范围最长 ${model.maxDateRangeDays} 天`);

  const available = new Set(view.columns.map(({ value }) => value));
  if (
    form.columns.length === 0 ||
    form.columns.some((column) => !available.has(column))
  )
    throw new Error('请至少选择一列');
  if (!view.sortOptions.some(({ value }) => value === form.sort))
    throw new Error('请选择可排序的字段');

  const where: Record<string, unknown> = {
    [view.range]: {
      _gte: start.format('YYYY-MM-DD'),
      _lt: end.format('YYYY-MM-DD'),
    },
  };
  const name = form.relationName.trim();
  if (view.relationLabel && name)
    where[view.relation] = { name: { _eq: name } };
  if (view.hasMetric) {
    const min = metricValue(form.minimum, view);
    const max = metricValue(form.maximum, view);
    if (min !== undefined && max !== undefined && Number(min) > Number(max))
      throw new Error(`${view.metricLabel}的下限不能大于上限`);
    if (min !== undefined || max !== undefined)
      where[view.metric] = {
        ...(min === undefined ? {} : { _gte: min }),
        ...(max === undefined ? {} : { _lte: max }),
      };
  }

  const fields = new Map<string, string[]>();
  for (const column of form.columns) {
    const [field, child] = column.split('.');
    if (!field) continue;
    const children = fields.get(field) || [];
    if (child) children.push(child);
    fields.set(field, children);
  }
  const selection = Array.from(fields, ([field, children]) =>
    children.length > 0 ? `${field} { ${children.join(' ')} }` : field,
  ).join(' ');
  return {
    expectedRelease: model.releaseId,
    query: `query ViewRows($where: ${model.typeName}BoolExp!, $orderBy: [${model.typeName}OrderBy!], $limit: Int!, $offset: Int!) {
      ${model.root}(where: $where, orderBy: $orderBy, limit: $limit, offset: $offset) { ${selection} }
    }`,
    variables: {
      where,
      orderBy: [{ [form.sort]: form.direction }],
      limit: Math.min(visualPageSize + 1, model.maxRows),
      offset,
    },
  };
}
