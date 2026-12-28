import type { PageResult } from '#/api/pagination';
import type { ApiRequests } from '#/api/payload';

import { MAX_PAGE_SIZE } from '#/api/pagination';
import { pickPayload } from '#/api/payload';
import { getQuery } from '#/api/query';
import { requestClient } from '#/api/request';

export interface TaskProject {
  id: string;
  name: string;
  color: string;
  icon: string;
  coverKey?: null | string;
  createTime: string;
  version: number;
  totalCount: number;
  completedCount: number;
}

export interface Task {
  id: string;
  title: string;
  remark?: null | string;
  plannedDate?: null | string;
  dueDate?: null | string;
  startTime?: null | string;
  endTime?: null | string;
  coverKey?: null | string;
  projectId?: null | string;
  projectName?: null | string;
  priority: number;
  status: number;
  isStarred: number;
  createTime: string;
  completedAt?: null | string;
  version: number;
  steps: {
    id: string;
    isCompleted: number;
    sortOrder: number;
    title: string;
  }[];
}
type Page = { page: number; pageSize: number };

export async function getTaskList(params: Page) {
  return getQuery<PageResult<Task>>('/tasks', params);
}
export async function getTaskProjects(params: Page) {
  return getQuery<PageResult<TaskProject>>('/tasks/projects', params);
}

/** 一次加载保留已成功页，下一次调用从失败页继续。新一轮刷新使用新实例。 */
export function taskPages<T extends { id: string }>(
  fetch: (page: Page) => Promise<PageResult<T>>,
) {
  const rows = new Map<string, T>();
  let page = 1;
  let done = false;
  let pending: null | Promise<void> = null;

  async function readPage() {
    const { items, total } = await fetch({ page, pageSize: MAX_PAGE_SIZE });
    for (const item of items) rows.set(item.id, item);
    page++;
    done = items.length === 0 || (total !== null && rows.size >= total);
  }
  // 项目与任务并行。另一路失败后立即重试，仍然复用正在读的这一页。
  function next() {
    pending ??= readPage().finally(() => {
      pending = null;
    });
    return pending;
  }
  async function read(current: () => boolean = () => true) {
    while (current()) {
      if (done) break;
      await next();
    }
    return [...rows.values()];
  }
  read.first = async () => {
    if (page === 1) await next();
    return { items: [...rows.values()], hasMore: !done };
  };
  return read;
}
export async function createTask(data: ApiRequests['TaskCreateReq']) {
  return requestClient.post<Task>('/tasks', pickPayload('TaskCreateReq', data));
}
export async function updateTask(
  id: string,
  data: ApiRequests['TaskUpdateReq'],
) {
  return requestClient.put<Task>(
    `/tasks/${id}`,
    pickPayload('TaskUpdateReq', data),
  );
}
export async function changeTaskState(
  id: string,
  data: ApiRequests['TaskStateReq'],
) {
  return requestClient.put<Task>(
    `/tasks/${id}/state`,
    pickPayload('TaskStateReq', data),
  );
}
export async function deleteTask(id: string, version: number) {
  return requestClient.post<void>(
    `/tasks/${id}/delete`,
    pickPayload('TaskDeleteReq', { version }),
  );
}
export async function createTaskProject(
  data: ApiRequests['TaskProjectCreateReq'],
) {
  return requestClient.post<TaskProject>(
    '/tasks/projects',
    pickPayload('TaskProjectCreateReq', data),
  );
}
export async function updateTaskProject(
  id: string,
  data: ApiRequests['TaskProjectUpdateReq'],
) {
  return requestClient.put<TaskProject>(
    `/tasks/projects/${id}`,
    pickPayload('TaskProjectUpdateReq', data),
  );
}
export async function deleteTaskProject(id: string, version: number) {
  return requestClient.post<void>(
    `/tasks/projects/${id}/delete`,
    pickPayload('TaskDeleteReq', { version }),
  );
}
