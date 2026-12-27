import { ref } from 'vue';

import dayjs from 'dayjs';
import { describe, expect, it } from 'vitest';

import { pickPayload } from '#/api/payload';
import { checkDraft } from '#/views/data-query/views/fields';

import { cycleStart, cycleTarget, defaultCycle, validateCycle } from './cycle';
import { goalDateRange, goalForm, useGoalDrafts } from './goal-drafts';

describe('周期目标与统计视图', () => {
  it('周一和季度首日为默认日期，不更改原始输入', () => {
    const now = dayjs('2027-01-01T12:25:00');
    expect(cycleStart(2, now).format('YYYY-MM-DD')).toBe('2026-12-28');
    expect(cycleStart(4, now).format('YYYY-MM-DD')).toBe('2027-01-01');
    expect(cycleStart(5, dayjs('2028-09-30')).format('YYYY-MM-DD')).toBe(
      '2028-07-01',
    );
    expect(now.hour()).toBe(12);
  });
  it('运动求和和平均都需要明确项目，记录数仍可统计整组', () => {
    const rule = defaultCycle();
    const row = rule.conditions[0]!;
    row.value = 20;
    for (const fn of ['sum', 'avg']) {
      row.measure = {
        view: 'fitness',
        field: 'quantity',
        function: fn,
        filters: [],
      };
      expect(() => validateCycle(rule, true, 20)).toThrow(/具体运动项目/);
      row.measure.filters.push({
        field: 'exerciseType',
        operator: 'ne',
        value: '9007199254740993123',
      });
      expect(() => validateCycle(rule, true, 20)).toThrow(/具体运动项目/);
      row.measure.filters[0]!.operator = 'eq';
      validateCycle(rule, true, 20);
    }
    row.measure = {
      view: 'fitness',
      field: 'records',
      function: 'count',
      filters: [],
    };
    validateCycle(rule, true, 20);
  });
  it('独立保存多条件，不传用户、额外字段或显示信息', () => {
    const rule = defaultCycle();
    rule.conditions = [
      {
        measure: {
          view: 'exercise_activity',
          field: 'quantity',
          function: 'sum',
          filters: [
            {
              field: 'exerciseType',
              operator: 'eq',
              value: '9007199254740993123',
            },
          ],
        },
        value: 50,
      },
      {
        measure: {
          view: 'time_activity',
          field: 'duration',
          function: 'sum',
          filters: [],
        },
        value: 30,
      },
    ];
    rule.required = 2;
    expect(cycleTarget(rule, 90)).toBe(2);
    rule.mode = 'rate';
    expect(cycleTarget(rule, 90)).toBe(90);
    validateCycle(rule, true, 90);
    expect(() => validateCycle(rule, true, 101)).toThrow(/比例/);
    const raw = structuredClone(rule);
    Object.assign(raw.conditions[0]!.measure!, { owner: '2', label: '不发送' });
    Object.assign(raw.conditions[0]!.measure!.filters[0]!, {
      column: '不发送',
    });
    expect(
      pickPayload('GoalCreateReq', {
        cycleRule: raw,
        userId: '1',
        periodDays: [],
      }),
    ).toEqual({ cycleRule: rule });
  });
  it('未指定有效日、筛选值缺失或管理员未开放统计方式时给出原因', () => {
    const rule = defaultCycle();
    rule.scope = 'weekdays';
    expect(() => validateCycle(rule, false, 1)).toThrow(/日期/);
    rule.dates = [1, 3, 5];
    rule.conditions[0]!.measure = {
      view: 'time_activity',
      field: 'duration',
      function: 'sum',
      filters: [{ field: 'category', operator: 'eq', value: '' }],
    };
    expect(() => validateCycle(rule, true, 1)).toThrow(/筛选/);
    expect(
      checkDraft({
        code: 'fitness',
        name: '训练',
        source: 'exercise_record',
        dateField: 'exerciseDate',
        fields: [],
        filters: [],
        relations: [],
      }),
    ).toMatch(/统计方式/);
  });
});

describe('编辑目标草稿', () => {
  it('周期切换保留日期、手动值和多项统计，公共标题始终使用当前输入', () => {
    const form = ref(goalForm());
    form.value.type = 6;
    form.value.title = '阅读计划';
    form.value.targetValue = 60;
    form.value.targetOperator = 'gt';
    form.value.startDate = dayjs('2026-01-01');
    const drafts = useGoalDrafts(form);
    drafts.chooseProgress('view');
    form.value.viewMeasure = {
      view: 'reading',
      field: 'days',
      function: 'distinct',
      filters: [],
    };
    drafts.toggleCycle(true);
    drafts.chooseType(2);
    drafts.customStart.value = true;
    form.value.startDate = dayjs('2026-10-23');
    drafts.chooseType(3);
    expect(form.value.startDate.format('YYYY-MM-DD')).toBe('2026-10-23');
    drafts.chooseMode('days');
    form.value.targetValue = 4;
    const rule = form.value.cycleRule!;
    rule.conditions.push({
      value: 2,
      measure: {
        view: 'reading',
        field: 'records',
        function: 'count',
        filters: [],
      },
    });
    rule.required = 2;
    drafts.chooseProgress('manual');
    rule.conditions[0]!.value = 5;
    drafts.chooseProgress('view');
    expect(rule.conditions).toHaveLength(2);
    expect(rule.required).toBe(2);
    drafts.chooseScope('weekdays');
    rule.dates = [1, 3];
    drafts.chooseScope('monthdays');
    rule.dates = [32];
    drafts.chooseScope('weekdays');
    expect(rule.dates).toEqual([1, 3]);
    drafts.toggleCycle(false);
    expect(form.value.type).toBe(6);
    expect(form.value.targetValue).toBe(60);
    expect(form.value.targetOperator).toBe('gt');
    form.value.title = '修改后';
    drafts.toggleCycle(true);
    expect(form.value.title).toBe('修改后');
    expect(form.value.targetValue).toBe(4);
    expect(form.value.cycleRule?.required).toBe(2);
    expect(form.value.startDate.format('YYYY-MM-DD')).toBe('2026-10-23');
  });
  it('按目标类型选择自然范围，终生目标保留空日期', () => {
    const now = dayjs('2028-12-15T13:20:00');
    expect(goalDateRange(4, now).startDate?.format('YYYY-MM-DD')).toBe(
      '2028-10-01',
    );
    expect(goalDateRange(5, now).startDate?.format('YYYY-MM-DD')).toBe(
      '2028-07-01',
    );
    expect(goalDateRange(6, now).endDate?.format('YYYY-MM-DD HH:mm:ss')).toBe(
      '2028-12-31 23:59:59',
    );
    expect(goalDateRange(7, now).endDate?.year()).toBe(2031);
    expect(goalDateRange(10, now).startDate).toBeUndefined();
    expect(() =>
      validateCycle({ ...defaultCycle(), interval: 11 }, false, 1, 6),
    ).toThrow(/1 至 10/);
  });
});

it('忽略重复筛选和顺序，数字尾零不影响指标去重', () => {
  const rule = defaultCycle();
  const upper = { field: 'amount', operator: 'lte', value: '12' };
  const lower = { field: 'amount', operator: 'gte', value: '2' };
  const measure = { view: 'custom', field: 'amount', function: 'avg', filters: [lower, upper] };
  const other = { ...lower, value: '2.00' };
  rule.conditions = [
    { value: 1, measure },
    { value: 2, measure: { ...measure, filters: [upper, other, upper] } },
  ];
  const views = [{ code: 'custom', name: '模拟', dateName: '日期',
    fields: [{ code: 'amount', name: '金额', unit: '元', dictionary: '', relation: '',
      kind: 'number', functions: ['avg'], filterable: true, options: [] }] }];
  const validate = () => validateCycle(rule, true, 1, 2, views);
  expect(validate).toThrow(/重复/);
  other.value = '3';
  expect(validate).not.toThrow();
});
