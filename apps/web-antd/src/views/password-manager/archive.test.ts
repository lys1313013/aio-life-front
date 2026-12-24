// @vitest-environment node
import { expect, it } from 'vitest';

import {
  decryptText,
  encryptText,
  generateSalt,
  prepareVault,
  sealBackup,
  unlockVault,
} from '#/utils/vault-key';

import { makeBackup, readBackup } from './archive';

const owner = '9007199254740993';
const password = 'fixture-master-once';

async function example() {
  const vault = await prepareVault(password, owner);
  const rows = await Promise.all(
    [0, 1].map(async (isDeleted) => {
      const salt = generateSalt();
      return {
        id: String(2 + isDeleted),
        title: '模拟标题',
        website: null,
        username: 'visible',
        category: null,
        salt,
        favorite: false,
        isDeleted,
        password: await encryptText('模拟密码', vault.dataKey, salt),
        remark: await encryptText(
          isDeleted ? '' : '中文备注',
          vault.dataKey,
          salt,
          'remark',
        ),
        createTime: '2026-01-01 00:00:00',
        updateTime: '2026-01-01 00:00:00',
      };
    }),
  );
  return { ownerId: owner, wrappedKey: vault.wrappedKey, rows };
}

it('当前格式的备份回读保留所有字段，改密只重新封装库密钥', async () => {
  const snapshot = await example();
  const file = await makeBackup(snapshot, owner, password);
  expect(file).toMatch(/^aio-vault-2[.]/);
  expect(file).not.toMatch(/模拟|visible|中文|fixture/);
  const recovered = await readBackup(file, password, owner);
  expect(recovered).toEqual(snapshot);
  const updated = await prepareVault('new-fixture-master', owner, {
    password,
    wrapped: recovered.wrappedKey,
  });
  const key = await unlockVault(
    'new-fixture-master',
    owner,
    updated.wrappedKey,
  );
  const [active, deleted] = snapshot.rows;
  expect(await decryptText(active!.password, key, active!.salt)).toBe(
    '模拟密码',
  );
  expect(await decryptText(active!.remark, key, active!.salt, 'remark')).toBe(
    '中文备注',
  );
  expect(await decryptText(deleted!.remark, key, deleted!.salt, 'remark')).toBe(
    '',
  );
  await expect(
    decryptText(active!.remark, key, active!.salt),
  ).rejects.toThrow();
}, 60000);

it('拒绝其他版本、错误主密码、跨账号、被改写的文件', async () => {
  const file = await makeBackup(await example(), owner, password);
  await expect(readBackup('unversioned', password, owner)).rejects.toThrow(
    '备份格式错误',
  );
  await expect(
    readBackup(file.replace('vault-2.', 'vault-1.'), password, owner),
  ).rejects.toThrow('备份格式错误');
  await expect(readBackup(file, 'wrong-password', owner)).rejects.toThrow();
  await expect(readBackup(file, password, 'other')).rejects.toThrow();
  const changed = file.slice(0, -1) + (file.endsWith('0') ? '1' : '0');
  await expect(readBackup(changed, password, owner)).rejects.toThrow();
}, 60000);

it('导出和恢复一律拒绝无密钥、重复标识和损坏的密文，含已删除行', async () => {
  const snapshot = await example();
  const [active, deleted] = snapshot.rows;
  const invalid = [
    { ...snapshot, wrappedKey: null },
    { ...snapshot, rows: [active!, active!] },
    { ...snapshot, rows: [active!, { ...deleted!, salt: active!.salt }] },
    { ...snapshot, rows: [active!, { ...deleted!, password: 'a'.repeat(64) }] },
    {
      ...snapshot,
      rows: [active!, { ...deleted!, remark: deleted!.remark.slice(0, -2) }],
    },
  ];
  for (const value of invalid) {
    await expect(makeBackup(value, owner, password)).rejects.toThrow();
    const file = await sealBackup(JSON.stringify(value), password, owner);
    await expect(readBackup(file, password, owner)).rejects.toThrow();
  }
}, 60000);
