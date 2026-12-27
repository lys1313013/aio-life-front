// @vitest-environment node
import { expect, it } from 'vitest';

import {
  decryptText,
  encryptText,
  generateSalt,
  prepareVault,
  unlockVault,
} from './vault-key';

const owner = '9007199254740993';
const password = 'fixture-master-only';

it('改密只重新封装库密钥，原有密码、备注和空备注仍能读取', async () => {
  const vault = await prepareVault(password, owner);
  const salt = generateSalt();
  const secret = await encryptText('模拟密码', vault.dataKey, salt);
  const note = await encryptText('中文备注', vault.dataKey, salt, 'remark');
  const empty = await encryptText('', vault.dataKey, salt, 'remark');
  const next = 'new-fixture-master';
  const updated = await prepareVault(next, owner, {
    password,
    wrapped: vault.wrappedKey,
  });
  expect(updated.wrappedKey).not.toBe(vault.wrappedKey);
  await expect(
    unlockVault(password, owner, updated.wrappedKey),
  ).rejects.toThrow();
  const key = await unlockVault(next, owner, updated.wrappedKey);
  expect(await decryptText(secret, key, salt)).toBe('模拟密码');
  expect(await decryptText(note, key, salt, 'remark')).toBe('中文备注');
  expect(await decryptText(empty, key, salt, 'remark')).toBe('');
  await expect(decryptText(note, key, salt)).rejects.toThrow();
  await expect(decryptText(secret, key, generateSalt())).rejects.toThrow();
}, 60_000);

it('拒绝错误的当前主密码、其他账号和损坏的密钥封装', async () => {
  const { wrappedKey } = await prepareVault(password, owner);
  await expect(
    prepareVault('new-fixture-master', owner, {
      password: 'incorrect',
      wrapped: wrappedKey,
    }),
  ).rejects.toThrow();
  await expect(unlockVault(password, 'other', wrappedKey)).rejects.toThrow();
  const changed =
    wrappedKey.slice(0, -1) + (wrappedKey.endsWith('0') ? '1' : '0');
  await expect(unlockVault(password, owner, changed)).rejects.toThrow();
}, 60_000);
