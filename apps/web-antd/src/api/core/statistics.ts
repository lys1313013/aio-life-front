import type {
  ApiRequests,
  StatisticAdminVO,
  StatisticDefinitionReq,
  StatisticFieldVO,
  StatisticOptionVO,
  StatisticResultVO,
  StatisticSourceVO,
  StatisticViewVO,
} from '#/api/payload';

import { pickPayload, pickQuery } from '#/api/payload';
import { requestClient } from '#/api/request';

export type Choice = { code: string; name: string; parentId?: string };
export type StatisticField = ApiRequests['StatisticFieldReq'] & {
  dictionary: string;
  kind: string;
  options: Choice[];
  relation: string;
};
export interface Source extends Choice {
  dates: Choice[];
  fields: StatisticField[];
  relations: Choice[];
}
export interface View extends Choice {
  dateName: string;
  fields: StatisticField[];
}
export interface AdminView {
  changed: boolean;
  definition: StatisticDefinitionReq;
  id: string;
  published: boolean;
  revision: number;
}

const base = '/statistics';
const admin = `${base}/admin`;

function required<T>(value: null | T | undefined): T {
  if (value == null) throw new Error('统计视图信息不完整，请重试');
  return value;
}
function option(row: StatisticOptionVO): Choice {
  return {
    code: required(row.code),
    name: required(row.name),
    ...(row.parentId && { parentId: row.parentId }),
  };
}
function field(row: StatisticFieldVO): StatisticField {
  return {
    ...option(row),
    unit: row.unit ?? '',
    kind: required(row.kind),
    dictionary: row.dictionary ?? '',
    relation: row.relation ?? '',
    filterable: row.filterable,
    functions: required(row.functions),
    options: (row.options ?? []).map((item) => option(item)),
  };
}
function readAdmin(row: StatisticAdminVO): AdminView {
  const draft = required(row.definition);
  return {
    id: required(row.id),
    revision: row.revision,
    changed: row.changed,
    published: row.published,
    definition: {
      ...option(draft),
      source: required(draft.source),
      dateField: required(draft.dateField),
      relations: required(draft.relations),
      fields: required(draft.fields).map((f) =>
        pickPayload('StatisticFieldReq', field(f)),
      ),
      filters: required(draft.filters).map((f) => ({
        field: required(f.field),
        operator: required(f.operator),
        value: required(f.value),
      })),
    },
  };
}
export async function getStatisticSources(): Promise<Source[]> {
  const rows = await requestClient.get<StatisticSourceVO[]>(`${admin}/sources`);
  return rows.map((r) => ({
    ...option(r),
    dates: required(r.dates).map((item) => option(item)),
    relations: required(r.relations).map((item) => option(item)),
    fields: required(r.fields).map((item) => field(item)),
  }));
}
export async function getAdminViews() {
  const rows = await requestClient.get<StatisticAdminVO[]>(`${admin}/views`);
  return rows.map((item) => readAdmin(item));
}
export async function saveView(
  definition: StatisticDefinitionReq,
  current?: AdminView,
) {
  const path = `${admin}/views`;
  const saved = current
    ? await requestClient.put<StatisticAdminVO>(
        `${path}/${current.id}`,
        pickPayload('StatisticDraftReq', {
          definition,
          revision: current.revision,
        }),
      )
    : await requestClient.post<StatisticAdminVO>(
        path,
        pickPayload('StatisticDefinitionReq', definition),
      );
  return readAdmin(saved);
}
export async function publishView(row: AdminView, enabled: boolean) {
  return readAdmin(
    await requestClient.post<StatisticAdminVO>(
      `${admin}/views/${row.id}${enabled ? '/publish' : '/disable'}`,
      pickPayload('StatisticRevisionReq', { revision: row.revision }),
    ),
  );
}
export async function previewView(input: ApiRequests['StatisticPreviewReq']) {
  return requestClient.post<StatisticResultVO>(
    `${admin}/preview`,
    pickPayload('StatisticPreviewReq', input),
  );
}
export async function getStatisticViews(): Promise<View[]> {
  const rows = await requestClient.get<StatisticViewVO[]>(`${base}/views`);
  return rows.map((r) => ({
    ...option(r),
    dateName: required(r.dateName),
    fields: required(r.fields).map((item) => field(item)),
  }));
}
export async function getViewOptions(view: string, field: string) {
  const path = `${base}/views/${encodeURIComponent(view)}/options`;
  const rows = await requestClient.get<StatisticOptionVO[]>(path, {
    params: pickQuery(path, { field }),
  });
  return rows.map((item) => option(item));
}
