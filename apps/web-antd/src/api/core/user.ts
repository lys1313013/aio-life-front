import type { UserInfo } from '@vben/types';

import type { ApiRequests, UserInfoVO, UsernameChangeVO } from '#/api/payload';

import { pickPayload } from '#/api/payload';
import { requestClient } from '#/api/request';

import { ATTACHMENT_BIZ_TYPE, uploadFile } from './common';

/**
 * 获取用户信息
 */
export async function getUserInfoApi() {
  const data = await requestClient.get<
    Omit<UserInfo, 'avatar'> & Pick<UserInfoVO, 'accountUsername' | 'id'>
  >('/user/info');
  return { ...data, avatar: data.avatarUrl || '' };
}

export interface UserBasicInfo {
  id: string;
  nickname: string;
  avatarFileId: null | string;
  avatarUrl: null | string;
  avatar: string;
}

/**
 * 获取用户基本信息
 */
export async function getUserBasicInfoApi(id: string) {
  const data = await requestClient.get<Omit<UserBasicInfo, 'avatar'>>(
    `/user/${id}/basic`,
  );
  return { ...data, avatar: data.avatarUrl || '' };
}

export interface UpdateUserParams {
  nickname: string;
  introduction: string;
  email?: string;
  avatarFileId?: null | string;
}

/**
 * 更新用户信息
 */
export async function updateUserInfoApi(params: ApiRequests['UpdateUserReq']) {
  return requestClient.put('/users', pickPayload('UpdateUserReq', params));
}

/**
 * 上传头像
 */
export async function uploadAvatarApi(file: File) {
  return uploadFile(file, ATTACHMENT_BIZ_TYPE.AVATAR);
}

export async function sendEmailBindingCode(
  data: ApiRequests['EmailBindingCodeReq'],
) {
  return requestClient.post<number>(
    '/auth/email-binding/code',
    pickPayload('EmailBindingCodeReq', data),
  );
}

export async function bindEmail(data: ApiRequests['BindEmailReq']) {
  return requestClient.post<void>(
    '/auth/email-binding',
    pickPayload('BindEmailReq', data),
  );
}

export function getUsernameStatus() {
  return requestClient.get<UsernameChangeVO>('/auth/username');
}

export function changeUsername(data: ApiRequests['ChangeUsernameReq']) {
  return requestClient.put<UsernameChangeVO>(
    '/auth/username',
    pickPayload('ChangeUsernameReq', data),
  );
}

export function sendCurrentEmailCode() {
  return requestClient.post<number>('/auth/email-binding/current-code');
}

export function verifyEmailChange(data: ApiRequests['VerifyEmailChangeReq']) {
  return requestClient.post<string>(
    '/auth/email-binding/verify',
    pickPayload('VerifyEmailChangeReq', data),
  );
}
