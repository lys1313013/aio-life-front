export { decryptText, encryptText, generateSalt } from './vault-key';

/**
 * Generate a random password
 */
export interface PasswordGeneratorOptions {
  length: number;
  uppercase: boolean;
  lowercase: boolean;
  numbers: boolean;
  symbols: boolean;
  excludeAmbiguous: boolean;
}

const UPPERCASE = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const LOWERCASE = 'abcdefghijklmnopqrstuvwxyz';
const NUMBERS = '0123456789';
const SYMBOLS = '!@#$%^&*';
const AMBIGUOUS = '0O1lI';

export function generatePassword(options: PasswordGeneratorOptions): string {
  const groups = [
    options.uppercase && UPPERCASE,
    options.lowercase && LOWERCASE,
    options.numbers && NUMBERS,
    options.symbols && SYMBOLS,
  ]
    .filter((group): group is string => !!group)
    .map((group) =>
      options.excludeAmbiguous
        ? [...group].filter((c) => !AMBIGUOUS.includes(c)).join('')
        : group,
    );
  if (!groups.length) groups.push(LOWERCASE, NUMBERS);
  const pick = (n: number) => {
    const buffer = new Uint32Array(1);
    const limit = 2 ** 32 - (2 ** 32 % n);
    do {
      crypto.getRandomValues(buffer);
    } while (buffer[0]! >= limit);
    return buffer[0]! % n;
  };
  const chars = groups.join('');
  const result = groups.map((group) => group[pick(group.length)]!);
  while (result.length < options.length)
    result.push(chars[pick(chars.length)]!);
  for (let i = result.length - 1; i > 0; i--) {
    const j = pick(i + 1);
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result.join('');
}
