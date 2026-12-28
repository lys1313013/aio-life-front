import type { Task, TaskProject } from '#/api/core/todo';

import { flushPromises, mount } from '@vue/test-utils';

import dayjs from 'dayjs';
import { describe, expect, it, vi } from 'vitest';

import { taskPages, updateTask } from '#/api/core/todo';

import {
  boardTasks,
  percent,
  previewState,
  projectSummaries,
  taskDraft,
  taskPayload,
  validateDraft,
} from './board';
import TaskEditModal from './task-edit-modal.vue';

vi.mock('#/api/core/todo', async (original) => ({
  ...(await original<typeof import('#/api/core/todo')>()),
  updateTask: vi.fn(),
}));
vi.mock('#/api/request', () => ({ requestClient: {} }));
const project: TaskProject = {
  id: '9223372036854775807',
  name: '远足',
  icon: 'tent-tree',
  color: '#abcdef',
  totalCount: 0,
  completedCount: 0,
  version: 1,
  createTime: '2026-12-19 11:00:00',
};
const task: Task = {
  id: '9223372036854775806',
  title: '行前准备',
  remark: '快速检查',
  projectId: project.id,
  projectName: project.name,
  steps: [
    {
      id: '9223372036854775805',
      title: '检查证件',
      isCompleted: 0,
      sortOrder: 0,
    },
  ],
  plannedDate: '2026-12-20',
  dueDate: '2026-12-21',
  startTime: '2026-12-20 10:00:00',
  endTime: '2026-12-20 10:30:00',
  status: 1,
  priority: 0,
  isStarred: 1,
  version: 1,
  createTime: '2026-12-19 12:00:00',
};

describe('看板和任务编辑', () => {
  it('顶部新增为今天的独立任务，列内新增继承阶段与项目', () => {
    expect(taskPayload(taskDraft())).toMatchObject({
      projectId: null,
      status: 0,
      priority: 0,
      isStarred: 0,
      steps: [],
      plannedDate: dayjs().format('YYYY-MM-DD'),
    });
    expect(taskDraft({ ...task, plannedDate: null }).plannedDate).toBe('');
    expect(taskPayload(taskDraft(undefined, project.id, 2))).toMatchObject({
      projectId: project.id,
      status: 2,
    });
  });
  it('改期保留时刻，取消排期不清截止日，空步骤和逆序时刻不可保存', () => {
    const draft = taskDraft(task);
    draft.plannedDate = '2026-12-25';
    expect(taskPayload(draft)).toMatchObject({
      startTime: '2026-12-25 10:00:00',
      endTime: '2026-12-25 10:30:00',
    });
    draft.end = '10:00';
    expect(validateDraft(draft)).toContain('晚于');
    draft.plannedDate = '';
    expect(taskPayload(draft)).toMatchObject({
      plannedDate: null,
      startTime: null,
      endTime: null,
      dueDate: task.dueDate,
    });
    draft.steps[0]!.title = ' ';
    expect(validateDraft(draft)).toContain('步骤');
  });
  it('步骤和任务阶段相互独立，不修改原快照，星标可切换为0', () => {
    const changed = previewState(task, {
      stepId: task.steps[0]!.id,
      isCompleted: 1,
    });
    expect(changed.status).toBe(1);
    expect(changed.steps[0]?.isCompleted).toBe(1);
    expect(task.steps[0]?.isCompleted).toBe(0);
    expect(previewState(task, { status: 2, isStarred: 0 })).toMatchObject({
      status: 2,
      isStarred: 0,
      steps: task.steps,
    });
  });
  it('组合筛选与项目进度分离，按日期排序同日稳定且空值最后', () => {
    const rows = [
      { ...task, id: '2', plannedDate: null },
      { ...task, id: '3', status: 2 },
      { ...task, id: '4', isStarred: 0 },
      task,
      { ...task, id: '5' },
    ];
    const filtered = boardTasks(rows, {
      keyword: '证件',
      sort: true,
      compact: false,
      stars: true,
      hideDone: true,
    });
    expect(filtered.map((t) => t.id)).toEqual([task.id, '5', '2']);
    expect(projectSummaries([project], rows).get(project.id)).toMatchObject({
      completedCount: 1,
      totalCount: 5,
    });
    expect(percent(0, 0)).toBe(0);
    const solo = { ...task, projectId: null, projectName: null };
    expect(
      boardTasks([task, solo], {
        keyword: '独立任务',
        stars: false,
        sort: false,
        hideDone: false,
        compact: false,
      }),
    ).toEqual([solo]);
  });
  it('首批可独立读取，多个调用共用同一页，后页重复项按 ID 合并', async () => {
    const read = vi
      .fn()
      .mockResolvedValueOnce({ items: [task], total: 2 })
      .mockResolvedValueOnce({ items: [{ ...task, version: 2 }], total: 2 })
      .mockResolvedValueOnce({
        items: [{ ...task, id: '9007199254740995' }],
        total: 2,
      });
    const load = taskPages<Task>(read);
    const previews = await Promise.all([load.first(), load.first()]);
    expect(previews[0]).toEqual({ items: [task], hasMore: true });
    expect(previews[1]).toEqual(previews[0]);
    expect(read).toHaveBeenCalledOnce();
    const all = await load();
    expect(read.mock.calls.map(([params]) => params.page)).toEqual([1, 2, 3]);
    expect(all.map((row) => [row.id, row.version])).toEqual([
      [task.id, 2],
      ['9007199254740995', task.version],
    ]);
  });

  it('离开看板后不再请求剩余分页，恢复时续读', async () => {
    const read = vi
      .fn()
      .mockResolvedValueOnce({ items: [task], total: null })
      .mockResolvedValueOnce({ items: [], total: null });
    const load = taskPages<Task>(read);
    await load.first();
    await load(() => false);
    expect(read).toHaveBeenCalledOnce();
    expect(await load()).toEqual([task]);
    expect(read).toHaveBeenCalledTimes(2);
  });

  it('项目先失败时重试复用任务页请求，按顺序读完不跳页', async () => {
    let release!: () => void;
    const waiting = new Promise<void>((resolve) => {
      release = resolve;
    });
    const calls: number[] = [];
    const load = taskPages(async ({ page }) => {
      calls.push(page);
      if (page === 1) await waiting;
      return { total: 3, items: [{ id: String(page) }] };
    });
    await expect(
      Promise.all([load(), Promise.reject(new Error('projects'))]),
    ).rejects.toThrow('projects');
    const retry = load();
    const resume = load();
    expect(calls).toEqual([1]);
    release();
    const expected = [{ id: '1' }, { id: '2' }, { id: '3' }];
    expect(await retry).toEqual(expected);
    expect(await resume).toEqual(expected);
    expect(calls).toEqual([1, 2, 3]);
  });
  it('短页不截断，失败后从当前页恢复，未知总数读到空页', async () => {
    const calls: number[] = [];
    const load = taskPages(async ({ page, pageSize }) => {
      expect(pageSize).toBe(200);
      calls.push(page);
      if (calls.length === 2) throw new Error('offline');
      return { total: null, items: page === 3 ? [] : [{ id: String(page) }] };
    });
    await expect(load()).rejects.toThrow('offline');
    expect(await load()).toEqual([{ id: '1' }, { id: '2' }]);
    expect(calls).toEqual([1, 2, 2, 3]);
  });
  it('保存中去重，失败保留草稿并可重试，步骤保留字符串 ID', async () => {
    const wrapper = mount(TaskEditModal, {
      props: { task, projects: [project] },
      global: {
        stubs: {
          AppModal: {
            template:
              '<div><slot/><button class="confirm" @click="$emit(\'ok\')">保存</button></div>',
          },
          Select: true,
          Checkbox: true,
          CoverPicker: true,
        },
      },
    });
    vi.mocked(updateTask)
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(task);
    await wrapper.get('input[aria-label="任务名称"]').setValue('  新标题  ');
    const button = wrapper.get('.confirm');
    await Promise.all([button.trigger('click'), button.trigger('click')]);
    await flushPromises();
    expect(updateTask).toHaveBeenCalledTimes(1);
    expect(wrapper.text()).toContain('草稿已保留');
    await button.trigger('click');
    await flushPromises();
    expect(updateTask).toHaveBeenLastCalledWith(
      task.id,
      expect.objectContaining({
        title: '新标题',
        version: 1,
        priority: 0,
        steps: [{ id: task.steps[0]!.id, title: '检查证件', isCompleted: 0 }],
      }),
    );
    expect(wrapper.emitted('saved')).toHaveLength(1);
    wrapper.unmount();
  });
});
