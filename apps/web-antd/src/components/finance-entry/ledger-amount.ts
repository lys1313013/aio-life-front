const amountPattern = /^-?(?:\d{1,8}(?:\.\d{0,2})?|\.\d{1,2})$/;

export function validAmount(value: unknown) {
  return amountPattern.test(String(value ?? '').trim());
}

export function validRefund(value: unknown) {
  const text = String(value ?? '').trim();
  return !text || (!text.startsWith('-') && validAmount(text));
}

export function netAmount(transaction: unknown, refund: unknown) {
  if (!validAmount(transaction) || !validRefund(refund)) return '';
  const cents = Math.round(Number(transaction) * 100);
  const returned = Math.round(Number(refund ?? 0) * 100);
  return String((cents - returned) / 100);
}
