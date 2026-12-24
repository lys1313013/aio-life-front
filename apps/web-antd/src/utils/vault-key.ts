import { argon2idAsync } from '@noble/hashes/argon2';
import { bytesToHex, hexToBytes } from '@noble/hashes/utils';

const utf8 = new TextEncoder();
const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });

export function generateSalt() {
  return bytesToHex(crypto.getRandomValues(new Uint8Array(32)));
}

function importKey(bytes: Uint8Array) {
  return crypto.subtle.importKey(
    'raw',
    new Uint8Array(bytes),
    'AES-GCM',
    false,
    ['encrypt', 'decrypt'],
  );
}

async function deriveKey(password: string, salt: string) {
  const bytes = utf8.encode(password);
  try {
    const derived = await argon2idAsync(bytes, hexToBytes(salt), {
      m: 19456,
      t: 2,
      p: 1,
      dkLen: 32,
    });
    try {
      return await importKey(derived);
    } finally {
      derived.fill(0);
    }
  } finally {
    bytes.fill(0);
  }
}

async function seal(bytes: Uint8Array, key: CryptoKey, context: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const box = await crypto.subtle.encrypt(
    {
      name: 'AES-GCM',
      iv,
      additionalData: utf8.encode(context),
      tagLength: 128,
    },
    key,
    new Uint8Array(bytes),
  );
  return bytesToHex(iv) + bytesToHex(new Uint8Array(box));
}

async function open(box: string, key: CryptoKey, context: string) {
  const bytes = new Uint8Array(hexToBytes(box));
  const plain = await crypto.subtle.decrypt(
    {
      name: 'AES-GCM',
      iv: bytes.subarray(0, 12),
      additionalData: utf8.encode(context),
      tagLength: 128,
    },
    key,
    bytes.subarray(12),
  );
  return new Uint8Array(plain);
}

const vaultKeyFormat = /^k1[.]([a-f0-9]{64})[.]([a-f0-9]{120})$/;

export function isVaultKey(value: unknown): value is string {
  return typeof value === 'string' && vaultKeyFormat.test(value);
}

async function unwrap(password: string, owner: string, wrapped: string) {
  const match = vaultKeyFormat.exec(wrapped);
  if (!match) throw new Error('密钥格式错误');
  return open(
    match[2]!,
    await deriveKey(password, match[1]!),
    'aio/key/1/' + owner,
  );
}

export async function unlockVault(
  password: string,
  owner: string,
  wrapped: string,
) {
  const raw = await unwrap(password, owner, wrapped);
  try {
    return await importKey(raw);
  } finally {
    raw.fill(0);
  }
}

export async function prepareVault(
  password: string,
  owner: string,
  previous?: { password: string; wrapped: string },
) {
  const salt = generateSalt();
  const raw = previous
    ? await unwrap(previous.password, owner, previous.wrapped)
    : crypto.getRandomValues(new Uint8Array(32));
  try {
    const box = await seal(
      raw,
      await deriveKey(password, salt),
      'aio/key/1/' + owner,
    );
    return {
      wrappedKey: 'k1.' + salt + '.' + box,
      dataKey: await importKey(raw),
    };
  } finally {
    raw.fill(0);
  }
}

type Field = 'password' | 'remark';

export async function encryptText(
  value: string,
  key: CryptoKey,
  salt: string,
  field: Field = 'password',
) {
  if (field === 'password' && !value) throw new Error('密码不能为空');
  return (
    'v1.' + (await seal(utf8.encode(value), key, 'aio/1/' + salt + '/' + field))
  );
}

export async function decryptText(
  value: string,
  key: CryptoKey,
  salt: string,
  field: Field = 'password',
) {
  // 空备注也应验证完整的 12 字节 IV 和 16 字节认证标签。
  if (
    typeof value !== 'string' ||
    value.length % 2 !== 1 ||
    !/^v1[.][a-f0-9]{56,}$/.test(value) ||
    (field !== 'remark' && value.length === 59)
  )
    throw new Error('密文格式错误');
  return decoder.decode(
    await open(value.slice(3), key, 'aio/1/' + salt + '/' + field),
  );
}

// 备份使用独立派生盐并认证账号。文件内连同账号、标题等元数据整体加密。
export async function sealBackup(
  json: string,
  password: string,
  owner: string,
) {
  const salt = generateSalt();
  const box = await seal(
    utf8.encode(json),
    await deriveKey(password, salt),
    'aio/backup/2/' + owner,
  );
  return 'aio-vault-2.' + salt + '.' + box;
}

export async function openBackup(
  file: string,
  password: string,
  owner: string,
) {
  const match = /^aio-vault-2[.]([a-f0-9]{64})[.]([a-f0-9]{58,})$/.exec(file);
  if (!match || match[2]!.length % 2 !== 0) throw new Error('备份格式错误');
  return decoder.decode(
    await open(
      match[2]!,
      await deriveKey(password, match[1]!),
      'aio/backup/2/' + owner,
    ),
  );
}
