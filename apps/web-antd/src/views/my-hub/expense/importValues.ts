// 支出表金额为 numeric(10,2)。先校验整个单元格，不能截断后缀或四舍五入非法小数。
export function parseAmount(raw: unknown, signed = false): number | undefined {
  const text = String(raw ?? '')
    .trim()
    .replace(/^[¥￥][ \t]*/, '');
  if (!signed && text.startsWith('-')) return;
  if (!/^-?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(text)) return;
  const value = Number(text.replaceAll(',', ''));
  if (Math.abs(value) < 100_000_000) return value;
}

export interface BillDateRange {
  minDate?: Date;
  maxDate?: Date;
}

// 单次扫描只保留起止时间。大量记录不会创建时间数组或超出函数参数数量限制。
export function includeBillTime(range: BillDateRange, value: string) {
  if (!value) return;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return;
  if (!range.minDate || date < range.minDate) range.minDate = date;
  if (!range.maxDate || date > range.maxDate) range.maxDate = date;
}
