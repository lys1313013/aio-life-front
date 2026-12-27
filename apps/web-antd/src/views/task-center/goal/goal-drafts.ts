import type { Dayjs } from 'dayjs';

import type { Ref } from 'vue';

import type { View } from '#/api/core/statistics';
import type { GoalEntity } from '#/api/core/goal';
import type { ProgressStatus } from '#/api/core/progress-status';
import type { ApiRequests, GoalCycleReq } from '#/api/payload';

import { ref } from 'vue';

import dayjs from 'dayjs';
import quarterOfYear from 'dayjs/plugin/quarterOfYear';

import { PROGRESS_STATUS } from '#/api/core/progress-status';
import {
  checkExerciseItem,
  initMeasure,
} from '#/views/data-query/views/fields';

import { cycleStart, cycleTarget, defaultCycle, validateCycle } from './cycle';

dayjs.extend(quarterOfYear);

export interface FormState {
  id?: string;
  isPinned: 0 | 1;
  title: string;
  type: number;
  status: ProgressStatus;
  targetValue?: number;
  currentValue?: number;
  progressMode: 'graphql' | 'manual' | 'view';
  cycleRule?: GoalCycleReq;
  viewMeasure?: ApiRequests['StatisticMeasureReq'];
  progressQuery: string;
  progressVariables: string;
  progressVariableBindings: string;
  progressValuePath: string;
  targetOperator: 'gt' | 'gte';
  startDate?: Dayjs;
  endDate?: Dayjs;
  description: string;
  tags: string;
}

export function goalForm(item?: GoalEntity, pinned = false): FormState {
  return {
    id: item?.id,
    viewMeasure: item?.viewMeasure
      ? JSON.parse(JSON.stringify(item.viewMeasure))
      : undefined,
    cycleRule: item?.cycleRule
      ? JSON.parse(JSON.stringify(item.cycleRule))
      : undefined,
    isPinned: (item ? item.isPinned === 1 : pinned) ? 1 : 0,
    title: item?.title ?? '',
    type: item?.type ?? 1,
    status: item?.status ?? PROGRESS_STATUS.IN_PROGRESS,
    targetValue: item?.targetValue,
    currentValue: item?.currentValue,
    progressMode: item?.progressMode ?? 'manual',
    progressQuery: item?.progressQuery ?? '',
    progressVariables: item?.progressVariables ?? '{}',
    progressVariableBindings: item?.progressVariableBindings ?? '{}',
    progressValuePath: item?.progressValuePath ?? '',
    targetOperator: item?.targetOperator ?? 'gte',
    startDate: item?.startDate ? dayjs(item.startDate) : undefined,
    endDate: item?.endDate ? dayjs(item.endDate) : undefined,
    description: item?.description || '',
    tags: (item?.tags ?? []).join(', '),
  };
}

export function goalDateRange(type: number, now = dayjs()) {
  const unit = (
    ['day', 'week', 'month', 'quarter', undefined, 'year'] as const
  )[type - 1];
  if (unit) return { startDate: now.startOf(unit), endDate: now.endOf(unit) };
  if (type === 5) {
    const startDate = now.month(now.month() < 6 ? 0 : 6).startOf('month');
    return { startDate, endDate: startDate.add(5, 'month').endOf('month') };
  }
  const years = [3, 5, 10][type - 7];
  if (years)
    return {
      startDate: now.startOf('day'),
      endDate: now.add(years, 'year').endOf('day'),
    };
  return { startDate: undefined, endDate: undefined };
}
type Schedule = Pick<
  FormState,
  | 'cycleRule'
  | 'endDate'
  | 'progressMode'
  | 'startDate'
  | 'targetOperator'
  | 'targetValue'
  | 'type'
>;
function schedule(form: FormState): Schedule {
  const {
    type,
    startDate,
    endDate,
    targetOperator,
    targetValue,
    progressMode,
    cycleRule,
  } = form;
  return {
    type,
    startDate,
    endDate,
    targetOperator,
    targetValue,
    progressMode,
    cycleRule,
  };
}

// 编辑器在列表和首页复用。分支草稿只在一次打开期间有效，不传给服务端。
export function useGoalDrafts(formState: Ref<FormState>) {
  let singleDraft: Schedule | undefined;
  let cycleDraft: Schedule | undefined;
  const customStart = ref(false);
  const sourceDrafts = new Map<
    string,
    Pick<GoalCycleReq, 'conditions' | 'required'>
  >();
  const datesByScope = new Map<string, number[]>();
  const modeTargets = new Map<string, number | undefined>();
  function chooseType(type: number) {
    const form = formState.value;
    if (type === form.type) return;
    if (form.cycleRule) {
      if (
        !customStart.value &&
        (!form.id || form.startDate?.isSame(cycleStart(form.type), 'day'))
      )
        form.startDate = cycleStart(type);
    } else Object.assign(form, goalDateRange(type));
    form.type = type;
  }
  function chooseScope(scope: string) {
    const rule = formState.value.cycleRule;
    if (!rule || rule.scope === scope) return;
    datesByScope.set(rule.scope, rule.dates);
    rule.dates = datesByScope.get(scope) ?? [];
    rule.scope = scope;
  }
  function chooseMode(mode: string) {
    const form = formState.value;
    const rule = form.cycleRule;
    if (!rule || rule.mode === mode) return;
    modeTargets.set(rule.mode, form.targetValue);
    form.targetValue = modeTargets.get(mode) ?? (mode === 'rate' ? 90 : 1);
    rule.mode = mode;
  }
  function validatePeriod(views: View[] = []) {
    const form = formState.value;
    if (!form.cycleRule) {
      if (form.progressMode !== 'view') return;
      const m = form.viewMeasure;
      if (!m?.view || !m.field || !m.function)
        throw new Error('请选择数据源、统计字段和统计方式');
      checkExerciseItem(m);
      if (m.filters.some((f) => !f.value.trim()))
        throw new Error('请补全筛选条件');
      if (
        !form.startDate ||
        !form.endDate ||
        form.endDate.isBefore(form.startDate, 'day')
      )
        throw new Error('请选择有效的统计起止日期');
      if (!(Number(form.targetValue) > 0))
        throw new Error('自动统计需要大于零的目标值');
      return;
    }
    if (!form.startDate) throw new Error('请选择生效日期');
    if (form.endDate?.isBefore(form.startDate, 'day'))
      throw new Error('结束日期不能早于生效日期');
    validateCycle(
      form.cycleRule,
      form.progressMode === 'view',
      cycleTarget(form.cycleRule, form.targetValue),
      form.type,
      views,
    );
  }
  function chooseProgress(mode: FormState['progressMode']) {
    const form = formState.value;
    if (mode === form.progressMode || (form.cycleRule && mode === 'graphql'))
      return;
    const rule = form.cycleRule;
    if (rule) {
      sourceDrafts.set(form.progressMode, {
        conditions: rule.conditions,
        required: rule.required,
      });
      const value = rule.conditions[0]?.value ?? 1;
      const first =
        mode === 'view' ? { value, measure: initMeasure('', []) } : { value };
      Object.assign(
        rule,
        sourceDrafts.get(mode) ?? { conditions: [first], required: 1 },
      );
    } else if (mode === 'view') {
      form.viewMeasure ??= initMeasure('', []);
      if (!form.id && !form.startDate && !form.endDate)
        Object.assign(form, goalDateRange(form.type));
    }
    form.progressMode = mode;
  }
  function toggleCycle(enabled: boolean) {
    const form = formState.value;
    if (enabled === !!form.cycleRule || (!enabled && !singleDraft)) return;
    if (enabled) {
      singleDraft = schedule(form);
      if (cycleDraft) {
        Object.assign(form, cycleDraft);
        return;
      }
      form.cycleRule = defaultCycle();
      if (form.progressMode === 'view' && form.viewMeasure)
        form.cycleRule.conditions[0]!.measure = JSON.parse(
          JSON.stringify(form.viewMeasure),
        );
      else form.progressMode = 'manual';
      if (form.type > 6) form.type = 1;
      form.startDate = cycleStart(form.type);
      form.endDate = undefined;
      form.targetOperator = 'gte';
      if (form.targetValue)
        form.cycleRule.conditions[0]!.value = form.targetValue;
    } else {
      cycleDraft = schedule(form);
      if (singleDraft) Object.assign(form, singleDraft);
      singleDraft = undefined;
    }
  }
  function resetDrafts() {
    customStart.value = false;
    singleDraft = undefined;
    cycleDraft = undefined;
    datesByScope.clear();
    modeTargets.clear();
    sourceDrafts.clear();
  }
  return {
    customStart,
    chooseMode,
    chooseProgress,
    chooseScope,
    chooseType,
    resetDrafts,
    toggleCycle,
    validatePeriod,
  };
}
