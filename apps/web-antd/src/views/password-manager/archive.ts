import type { VaultArchiveReq, VaultArchiveVO } from '#/api/payload';

import {
  decryptText,
  isVaultKey,
  openBackup,
  sealBackup,
  unlockVault,
} from '#/utils/vault-key';

// 只在当前账号的浏览器内校验明文，不把解密结果放入备份或请求。
export class VaultArchiveError extends Error {}

function assertSnapshot(
  value: unknown,
  owner: string,
): asserts value is VaultArchiveReq {
  const snapshot = value as Partial<VaultArchiveVO> | null;
  if (
    !owner ||
    snapshot?.ownerId !== owner ||
    !isVaultKey(snapshot.wrappedKey) ||
    !Array.isArray(snapshot.rows)
  ) {
    throw new VaultArchiveError('备份缺少有效的密钥封装或所属账号不匹配');
  }
  const ids = new Set<string>();
  const salts = new Set<string>();
  for (const row of snapshot.rows) {
    if (
      !row ||
      typeof row.id !== 'string' ||
      !/^[1-9][0-9]*$/.test(row.id) ||
      ids.has(row.id) ||
      typeof row.salt !== 'string' ||
      !/^[a-f0-9]{64}$/.test(row.salt) ||
      salts.has(row.salt) ||
      typeof row.title !== 'string' ||
      !row.createTime ||
      !row.updateTime ||
      (row.isDeleted !== 0 && row.isDeleted !== 1) ||
      typeof row.password !== 'string' ||
      (row.remark !== null && typeof row.remark !== 'string')
    ) {
      throw new VaultArchiveError('备份记录不完整或存在重复标识');
    }
    ids.add(row.id);
    salts.add(row.salt);
  }
}

async function verifySnapshot(value: unknown, owner: string, password: string) {
  assertSnapshot(value, owner);
  const key = await unlockVault(password, owner, value.wrappedKey);
  for (const row of value.rows) {
    try {
      await decryptText(row.password, key, row.salt);
      if (row.remark != null) {
        await decryptText(row.remark, key, row.salt, 'remark');
      }
    } catch {
      throw new VaultArchiveError('密码或备注未通过完整性校验，已停止操作');
    }
  }
  return value;
}

export async function makeBackup(
  snapshot: VaultArchiveVO,
  owner: string,
  password: string,
) {
  await verifySnapshot(snapshot, owner, password);
  const json = JSON.stringify(snapshot);
  const file = await sealBackup(json, password, owner);
  if ((await openBackup(file, password, owner)) !== json) {
    throw new VaultArchiveError('加密备份回读不一致，已停止操作');
  }
  return file;
}

export async function readBackup(
  file: string,
  password: string,
  owner: string,
): Promise<VaultArchiveReq> {
  const json = await openBackup(file, password, owner);
  return verifySnapshot(JSON.parse(json), owner, password);
}
