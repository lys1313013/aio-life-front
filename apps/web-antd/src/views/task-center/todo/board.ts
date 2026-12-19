import type { Task, TaskProject } from '#/api/core/todo';
import type { ApiRequests } from '#/api/payload';

import dayjs from 'dayjs';

export const stages = ['待开始', '进行中', '已完成'];
export const priorities = ['普通', '中', '高'];
export const percent = (count: number, total: number) =>
  total === 0 ? 0 : Math.round((100 * count) / total);

export function projectSummaries(projects: TaskProject[], tasks: Task[]) {
  const map = new Map(
    projects.map((p) => [p.id, { ...p, completedCount: 0, totalCount: 0 }]),
  );
  for (const task of tasks) {
    const project = task.projectId && map.get(task.projectId);
    if (project) {
      project.totalCount++;
      if (task.status === 2) project.completedCount++;
    }
  }
  return map;
}

export function boardTasks(
  tasks: Task[],
  filters: {
    compact: boolean;
    hideDone: boolean;
    keyword: string;
    sort: boolean;
    stars: boolean;
  },
) {
  const query = filters.keyword.trim().toLowerCase();
  const rows = tasks.filter(
    (t) =>
      (!filters.stars || t.isStarred === 1) &&
      (!filters.hideDone || t.status !== 2) &&
      (!query ||
        [
          t.title,
          t.remark,
          t.projectId ? t.projectName : '独立任务',
          ...t.steps.map((s) => s.title),
        ].some((text) => text?.toLowerCase().includes(query))),
  );
  // 接口按创建时间与 ID 倒序；稳定排序保留同日的默认次序。
  if (filters.sort)
    rows.sort((a, b) =>
      (a.plannedDate || 'z').localeCompare(b.plannedDate || 'z'),
    );
  return rows;
}

export type StateChange = Omit<ApiRequests['TaskStateReq'], 'version'>;
export function previewState(task: Task, change: StateChange): Task {
  return {
    ...task,
    status: change.status ?? task.status,
    isStarred: change.isStarred ?? task.isStarred,
    steps: task.steps.map((s) =>
      s.id === change.stepId
        ? { ...s, isCompleted: change.isCompleted ?? s.isCompleted }
        : s,
    ),
  };
}

export function taskDraft(task?: Task, projectId?: string, status = 0) {
  return {
    title: task?.title ?? '',
    remark: task?.remark ?? '',
    coverKey: task?.coverKey ?? null,
    projectId: task ? (task.projectId ?? '') : (projectId ?? ''),
    priority: task?.priority ?? 0,
    status: task?.status ?? status,
    isStarred: task?.isStarred ?? 0,
    dueDate: task?.dueDate ?? '',
    plannedDate: task ? (task.plannedDate ?? '') : dayjs().format('YYYY-MM-DD'),
    start: task?.startTime?.slice(11) ?? '',
    end: task?.endTime?.slice(11) ?? '',
    steps:
      task?.steps.map((s) => ({
        id: s.id as string | undefined,
        key: s.id,
        title: s.title,
        isCompleted: s.isCompleted,
      })) ?? [],
  };
}

type Draft = ReturnType<typeof taskDraft>;
function timestamp(day: string, time: string) {
  return day && time
    ? `${day} ${time.slice(0, 5)}:${time.slice(6, 8) || '00'}`
    : null;
}

export function taskPayload(draft: Draft): ApiRequests['TaskCreateReq'] {
  const { plannedDate, start, end, steps } = draft;
  return {
    title: draft.title.trim(),
    remark: draft.remark.trim() || null,
    coverKey: draft.coverKey,
    projectId: draft.projectId || null,
    priority: draft.priority,
    status: draft.status,
    isStarred: draft.isStarred,
    dueDate: draft.dueDate || null,
    plannedDate: plannedDate || null,
    startTime: timestamp(plannedDate, start),
    endTime: start ? timestamp(plannedDate, end) : null,
    steps: steps.map((s) => ({
      id: s.id,
      title: s.title.trim(),
      isCompleted: s.isCompleted,
    })),
  };
}

export function validateDraft(draft: Draft) {
  const data = taskPayload(draft);
  if (!data.title) return '请输入任务名称';
  if (data.endTime && data.startTime && data.endTime <= data.startTime)
    return '结束时间须晚于开始时间';
  if (draft.steps.some((s) => !s.title.trim()))
    return '请填写步骤名称或移除空白步骤';
  return '';
}
