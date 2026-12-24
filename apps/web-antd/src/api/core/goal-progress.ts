import type { GoalEntity } from './goal';
import type { ProgressStatus } from './progress-status';

export function goalAchieved(goal: GoalEntity) {
  return (
    goal.currentValue != null &&
    goal.targetValue != null &&
    goal.targetValue > 0 &&
    (goal.targetOperator === 'gt'
      ? Number(goal.currentValue) > Number(goal.targetValue)
      : Number(goal.currentValue) >= Number(goal.targetValue))
  );
}
export function goalDisplayStatus(goal: GoalEntity): ProgressStatus {
  if (goal.cycleRule && goal.cycleState === 'future') return 'not_started';
  if (goal.cycleRule && goal.status === 'completed') return goal.status;
  if (
    (!goal.cycleRule &&
      goal.progressMode !== 'graphql' &&
      goal.progressMode !== 'view') ||
    !goal.progressCheckedAt ||
    goal.status === 'on_hold'
  )
    return goal.status;
  return goalAchieved(goal) ? 'completed' : 'in_progress';
}
export function goalProgressPercent(goal: GoalEntity) {
  if (goal.targetValue != null && goal.targetValue > 0) {
    const percent = Math.max(
      0,
      Math.min(
        100,
        Math.round(((goal.currentValue ?? 0) / goal.targetValue) * 100),
      ),
    );
    return (goal.cycleRule ||
      goal.progressMode === 'view' ||
      goal.targetOperator === 'gt') &&
      !goalAchieved(goal)
      ? Math.min(99, percent)
      : percent;
  }
  return goal.status === 'completed' ? 100 : 0;
}

export function cycleSummary(goal: GoalEntity) {
  if (!goal.cycleRule) return '';
  if (goal.progressError) return goal.progressError;
  if (goal.cycleState === 'future') return '尚未开始';
  if (goal.cycleState === 'skipped') return '本期无需执行';
  if (goal.cycleState === 'paused') return '已暂停';
  const mode = goal.cycleRule.mode;
  const suffix =
    mode === 'rate'
      ? '%'
      : mode === 'days'
        ? ' 天'
        : goal.cycleRule.conditions.length > 1
          ? ' 项'
          : (goal.conditionUnits?.[0] ?? '');
  const current =
    goal.currentValue == null
      ? '—'
      : String(goal.currentValue) + (mode === 'rate' ? '%' : '');
  const value = `${current} / ${goal.targetValue}${suffix}`;
  return mode === 'rate'
    ? `${value} · ${goal.achievedDays}/${goal.eligibleDays} 天`
    : value;
}
