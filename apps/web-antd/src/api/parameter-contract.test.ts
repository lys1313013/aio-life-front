import { beforeEach, describe, expect, it, vi } from 'vitest';

import { listCoverTemplates } from './bank-card/covers';
import { adminBatchFeedback, queryAllFeedbacks } from './core/feedback';
import {
  getGithubContributionDays,
  getGithubContributorsApi,
  getGithubRepositoriesApi,
  getGithubRepositoryInfoApi,
  getRecentCommitsApi,
} from './core/github';
import { getMessagePageApi } from './core/message';
import {
  createPasswordApi,
  deletePasswordApi,
  updatePasswordApi,
} from './core/password-manager';
import { getTaskList, updateTaskDetail } from './core/todo';
import { getUserBindListApi } from './core/user-bind';
import { getWereadRecent } from './core/weread';
import { MovieApi } from './movie';
import { ReadRecordApi } from './readRecord';
import { requestClient } from './request';
import { deleteUserApi } from './system/user';

vi.mock('./request', () => ({
  requestClient: {
    delete: vi.fn(),
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
  },
}));

describe('web 请求参数契约', () => {
  beforeEach(() => vi.clearAllMocks());

  it('阅读、观影、待办、消息和卡面统一发送 page/pageSize', async () => {
    const params = { page: 2, pageSize: 20 };
    for (const [call, url] of [
      [ReadRecordApi.pageList, '/read-record/page'],
      [MovieApi.pageList, '/movie/page'],
      [getTaskList, '/tasks'],
      [getMessagePageApi, '/message/page'],
      [listCoverTemplates, '/system/bank-card-covers/page'],
    ] as const) {
      await call(params);
      expect(requestClient.get).toHaveBeenLastCalledWith(
        url,
        expect.objectContaining({ params }),
      );
    }
  });

  it('游标阅读和提交记录采用 pageSize，同时保留独立游标语义', async () => {
    await getWereadRecent('cursor-2');
    expect(requestClient.get).toHaveBeenLastCalledWith('/weread/recent', {
      params: { cursor: 'cursor-2', pageSize: 6 },
      timeout: 120_000,
    });
    await getRecentCommitsApi(20, 2);
    expect(requestClient.get).toHaveBeenLastCalledWith(
      '/github/recent-commits',
      {
        params: { page: 2, pageSize: 20 },
      },
    );
  });

  it('绑定和 GitHub 数据通过 AIO Life 后端读取，查询参数不含平台凭证', async () => {
    await getUserBindListApi();
    vi.mocked(requestClient.get).mockResolvedValueOnce({
      data: {
        user: {
          contributionsCollection: {
            contributionCalendar: {
              weeks: [
                {
                  contributionDays: [
                    {
                      contributionCount: 3,
                      contributionLevel: 'SECOND_QUARTILE',
                      date: '2026-12-01',
                    },
                  ],
                },
              ],
            },
          },
        },
      },
    });

    await expect(getGithubContributionDays()).resolves.toEqual([
      { count: 3, date: '2026-12-01', level: 2 },
    ]);
    await getGithubRepositoriesApi();
    await getGithubContributorsApi('fixture-repo');
    await getGithubRepositoryInfoApi('fixture-repo');
    expect(vi.mocked(requestClient.get).mock.calls).toEqual([
      ['/userbinds/list'],
      ['/github/calendar'],
      ['/github/repos', { params: { page: 1 } }],
      ['/github/repository/contributors', { params: { name: 'fixture-repo' } }],
      ['/github/repository/info', { params: { name: 'fixture-repo' } }],
    ]);
  });

  it('用户、密码和反馈批量/筛选的 ID 全程保留大整数字符串', async () => {
    const id = '9223372036854775807';
    await deleteUserApi(id);
    expect(requestClient.delete).toHaveBeenLastCalledWith(`/user-center/${id}`);
    await deletePasswordApi(id);
    expect(requestClient.delete).toHaveBeenLastCalledWith(`/password/${id}`);
    await queryAllFeedbacks({ userId: id, page: 1, pageSize: 20 });
    expect(requestClient.get).toHaveBeenLastCalledWith('/feedback/admin/list', {
      params: { userId: id, page: 1, pageSize: 20 },
    });
    await adminBatchFeedback([id], 'CLOSE');
    expect(requestClient.post).toHaveBeenLastCalledWith(
      '/feedback/admin/batch',
      {
        idList: [id],
        action: 'CLOSE',
      },
    );
  });

  it('密码库页面入口仅提交业务字段，并返回当前布尔契约', async () => {
    const id = '9223372036854775807';
    const payload = {
      title: '工作账号',
      username: 'fixture-user',
      password: 'encrypted-password',
      salt: 'salt',
      favorite: false,
    };
    const form = { ...payload, id, userId: 'untrusted-owner' };
    vi.mocked(requestClient.post).mockResolvedValueOnce(true);
    vi.mocked(requestClient.put).mockResolvedValueOnce(true);

    expect(await createPasswordApi(form)).toBe(true);
    expect(requestClient.post).toHaveBeenLastCalledWith('/password', payload);
    expect(await updatePasswordApi(id, form)).toBe(true);
    expect(requestClient.put).toHaveBeenLastCalledWith(
      `/password/${id}`,
      payload,
    );
  });

  it('待办明细发送规范时间，并保留显式清空语义', async () => {
    await updateTaskDetail({
      id: '9223372036854775807',
      startTime: '2026-10-22 10:30:00',
      endTime: null,
    });
    expect(requestClient.put).toHaveBeenLastCalledWith('/taskDetails', {
      id: '9223372036854775807',
      startTime: '2026-10-22 10:30:00',
      endTime: null,
    });
  });
});
