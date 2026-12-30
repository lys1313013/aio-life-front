import type {
  ApiRequests,
  UserThirdPartyAccountVerifyVO,
  UserThirdPartyAccountVO,
} from '#/api/payload';

import { pickPayload, pickQuery } from '#/api/payload';
import { requestClient } from '#/api/request';

export async function getUserBindListApi() {
  return requestClient.get<UserThirdPartyAccountVO[]>('/userbinds/list');
}

export async function getManagedUserBindListApi() {
  const path = '/userbinds/list';
  return requestClient.get<UserThirdPartyAccountVO[]>(path, {
    params: pickQuery(path, { includeDisabled: true }),
  });
}

export const addUserBindApi = (
  data: ApiRequests['UserThirdPartyAccountCreateReq'],
) => {
  return requestClient.post<boolean>(
    '/userbinds',
    pickPayload('UserThirdPartyAccountCreateReq', data),
  );
};

export const updateUserBindApi = (
  data: ApiRequests['UserThirdPartyAccountUpdateReq'],
) => {
  return requestClient.put<boolean>(
    '/userbinds',
    pickPayload('UserThirdPartyAccountUpdateReq', data),
  );
};

export const deleteUserBindApi = (id: string) => {
  return requestClient.delete<boolean>(`/userbinds/${id}`);
};

export async function verifyUserBindApi(
  data: ApiRequests['UserThirdPartyAccountVerifyReq'],
  signal: AbortSignal,
) {
  return await requestClient.post<UserThirdPartyAccountVerifyVO>(
    '/userbinds/verify',
    pickPayload('UserThirdPartyAccountVerifyReq', data),
    { signal },
  );
}
