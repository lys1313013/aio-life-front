import type { Top250ItemVO } from '#/api/payload';

import { getQuery } from '#/api/query';
import { requestClient } from '#/api/request';

export interface RankingOption {
  id: string;
  name: string;
}

export type RankingMedia = 'book' | 'movie';

export const top250Names: Record<RankingMedia, string> = {
  book: '豆瓣读书Top250',
  movie: '豆瓣电影Top250',
};

export function fetchRankings(media: RankingMedia) {
  return getQuery<RankingOption[]>('/creative-works/rankings', { media });
}

export function fetchTop250(media: RankingMedia, listId: string) {
  const resource = media === 'book' ? 'read-record' : 'movie';
  return requestClient.get<Top250ItemVO[]>(
    `/${resource}/rankings/${encodeURIComponent(listId)}/items`,
  );
}

export async function retryWorkCover(workId: string) {
  await requestClient.post(`/creative-works/${workId}/cover/retry`);
  return `/creative-works/${workId}/cover`;
}
