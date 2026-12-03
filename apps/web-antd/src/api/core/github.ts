import { requestClient } from '#/api/request';

export interface GithubContributionDay {
  count: number;
  date: string;
  level: number;
}

interface GithubCalendarResponse {
  data: {
    user: null | {
      contributionsCollection: {
        contributionCalendar: {
          weeks: {
            contributionDays: {
              contributionCount: number;
              contributionLevel: string;
              date: string;
            }[];
          }[];
        };
      };
    };
  };
}

const contributionLevels = [
  'NONE',
  'FIRST_QUARTILE',
  'SECOND_QUARTILE',
  'THIRD_QUARTILE',
  'FOURTH_QUARTILE',
];

export interface GithubRepository {
  description: null | string;
  fork: boolean;
  forks_count: number;
  html_url: string;
  id: string;
  language: null | string;
  name: string;
  private: boolean;
  pushed_at: string;
  stargazers_count: number;
}

interface GithubContributor {
  contributions: number;
  login?: string;
}

interface GithubRepositoryInfo {
  parent?: { stargazers_count: number };
}

export interface GithubCommitVO {
  id?: string;
  repo?: string;
  repoUrl?: string;
  commitUrl?: string;
  message?: string;
  date?: string;
  avatar?: string;
  actor?: string;
}

export async function getGithubContributionDays(): Promise<
  GithubContributionDay[]
> {
  const result =
    await requestClient.get<GithubCalendarResponse>('/github/calendar');
  const calendar =
    result.data?.user?.contributionsCollection?.contributionCalendar;
  if (!calendar) throw new Error('GitHub 返回的贡献日历不可用');

  return calendar.weeks.flatMap(({ contributionDays }) =>
    contributionDays.map((day) => ({
      count: day.contributionCount,
      date: day.date,
      level: Math.max(0, contributionLevels.indexOf(day.contributionLevel)),
    })),
  );
}

export async function getGithubRepositoriesApi(page = 1) {
  return requestClient.get<GithubRepository[]>('/github/repos', {
    params: { page },
  });
}

export async function getGithubContributorsApi(name: string) {
  return requestClient.get<GithubContributor[]>(
    '/github/repository/contributors',
    {
      params: { name },
    },
  );
}

export async function getGithubRepositoryInfoApi(name: string) {
  return requestClient.get<GithubRepositoryInfo>('/github/repository/info', {
    params: { name },
  });
}

/**
 * 通过后端代理获取当前绑定 GitHub 账号的最近提交列表（规避浏览器 CORS）
 */
export const getRecentCommitsApi = (pageSize = 20, page = 1) => {
  return requestClient.get<GithubCommitVO[]>('/github/recent-commits', {
    params: { page, pageSize },
  });
};
