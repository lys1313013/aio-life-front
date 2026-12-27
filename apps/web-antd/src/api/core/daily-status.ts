import type {
  ApiRequests,
  DailyStatusBatchVO,
  DailyStatusOptionVO,
  DailyStatusRecordVO,
} from '#/api/payload';

import { pickPayload, pickQuery } from '#/api/payload';
import { requestClient } from '#/api/request';

const path = '/daily-status-records';
const options = `${path}/options`;

export async function listDailyStatus(startDate: string, endDate: string) {
  return requestClient.get<DailyStatusRecordVO[]>(path, {
    params: pickQuery(path, { startDate, endDate }),
  });
}

export async function listDailyStatusOptions(page: number, pageSize: number) {
  return requestClient.get<{
    items: DailyStatusOptionVO[];
    total: null | number;
  }>(options, { params: pickQuery(options, { page, pageSize }) });
}

export async function createDailyStatus(
  data: ApiRequests['DailyStatusCreateReq'],
) {
  return requestClient.post<DailyStatusRecordVO>(
    path,
    pickPayload('DailyStatusCreateReq', data),
  );
}

export async function updateDailyStatus(
  id: string,
  data: ApiRequests['DailyStatusUpdateReq'],
) {
  return requestClient.put<DailyStatusRecordVO>(
    `${path}/${id}`,
    pickPayload('DailyStatusUpdateReq', data),
  );
}

export async function batchDailyStatus(
  data: ApiRequests['DailyStatusBatchReq'],
) {
  return requestClient.post<DailyStatusBatchVO>(
    `${path}/batch`,
    pickPayload('DailyStatusBatchReq', data),
  );
}

export async function deleteDailyStatus(id: string) {
  return requestClient.delete<void>(`${path}/${id}`);
}
