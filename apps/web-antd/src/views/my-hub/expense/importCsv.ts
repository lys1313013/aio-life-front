/** 只向页面展示本地定义的诊断，不回显文件内容或第三方异常。 */
export class BillImportError extends Error {}

export interface CsvRecord {
  columns: string[];
  quotedFields: boolean[];
  line: number;
}

// 按逻辑记录读取，保留引号内的换行和双引号，错误定位到记录起始物理行。
function* csvRecords(text: string): Generator<CsvRecord> {
  let columns: string[] = [];
  let quotedFields: boolean[] = [];
  let field = '';
  let quoted = false;
  let closed = false;
  let line = 1;
  let start = 1;
  for (let i = 0; i < text.length; i++) {
    const char = text[i]!;
    const newline = char === '\r' || char === '\n';
    const crlf = char === '\r' && text[i + 1] === '\n';
    if (quoted) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          quoted = false;
          closed = true;
        }
      } else {
        field += char;
        if (newline && !crlf) line++;
      }
    } else if (char === ',' || newline) {
      columns.push(field.trim());
      quotedFields.push(closed);
      field = '';
      closed = false;
      if (newline) {
        yield { columns, quotedFields, line: start };
        columns = [];
        quotedFields = [];
        if (crlf) i++;
        start = ++line;
      }
    } else if (char === '"' && !closed && !field.trim()) {
      quoted = true;
    } else if (char === '"' || (closed && char.trim())) {
      throw new BillImportError(`第 ${start} 行 CSV 引号格式有误`);
    } else {
      field += char;
    }
  }
  if (quoted) throw new BillImportError(`第 ${start} 行 CSV 引号未闭合`);
  columns.push(field.trim());
  quotedFields.push(closed);
  yield { columns, quotedFields, line: start };
}

export function splitCsvLine(line: string): string[] {
  return csvRecords(line).next().value.columns;
}

const desktop =
  '交易号,商户订单号,交易创建时间,付款时间,最近修改时间,交易来源地,交易类型,交易对方,商品名称,金额,收/支,交易状态,服务费,成功退款,备注';
const mobile =
  '交易时间,交易分类,交易对方,对方账号,商品说明,收/支,金额,收/付款方式,交易状态,交易订单号,商家订单号,备注';

interface BillHeader {
  format: 'desktop' | 'mobile';
  width: number;
  trailingSeparator: boolean;
}

function headerFormat({
  columns,
  quotedFields,
}: CsvRecord): BillHeader | undefined {
  if (
    columns.length === 1 &&
    /^交易时间\s+交易分类\s+交易对方/.test(columns[0]!)
  ) {
    // 空格分隔的手机端标题不列出全部字段，明细仍为 12 列。
    return { format: 'mobile', width: 12, trailingSeparator: true };
  }
  const trailingSeparator = columns.at(-1) === '' && !quotedFields.at(-1);
  const width = columns.length - (trailingSeparator ? 1 : 0);
  const header = columns
    .slice(0, width)
    .map((s) =>
      s
        .normalize('NFKC')
        .replaceAll(/\s/g, '')
        .replace(/\(元\)$/, ''),
    )
    .join(',');
  if (
    (width === 15 && header === desktop) ||
    (width === 16 && header === `${desktop},资金状态`)
  ) {
    return { format: 'desktop', width, trailingSeparator };
  }
  if (width === 12 && header === mobile)
    return { format: 'mobile', width, trailingSeparator };
}

const summary =
  /^(?:-{4,}|共\s*\d+\s*笔|(?:收入|支出|不计收支|中性交易|导出时间|特别提示)\s*[：:]|支付宝支付科技有限公司)/;
const flows = new Set([
  '/',
  '不计入收支',
  '不计收支',
  '中性交易',
  '支出',
  '收入',
]);

function* dataRows(records: Generator<CsvRecord>, header: BillHeader) {
  const { width, trailingSeparator } = header;
  const isMobile = header.format === 'mobile';
  for (const record of records) {
    const { columns, line } = record;
    if (columns.every((field) => !field)) continue;
    // 汇总行可能补齐了尾部空列。只检查行首，不能按商品或备注中的关键字跳过交易。
    if (
      summary.test(columns[0]!) &&
      (columns.length < 12 || !columns.slice(1).some(Boolean))
    )
      continue;
    const { quotedFields } = record;
    const extraSeparator =
      trailingSeparator &&
      columns.length === width + 1 &&
      columns[width] === '' &&
      !quotedFields[width];
    if (columns.length !== width && !extraSeparator) {
      throw new BillImportError(`第 ${line} 行 CSV 列数有误，请检查逗号和引号`);
    }
    // 手机端漏掉末尾分隔符时，金额中的逗号可能把交易状态挤到交易号列。
    if (
      isMobile &&
      (/^(?:交易成功|交易关闭|退款成功)$/.test(columns[9]!) ||
        (!quotedFields[6] &&
          !quotedFields[7] &&
          /^[¥￥]?\s*\d{1,3}$/.test(columns[6]!) &&
          /^\d{3}(?:\.\d+)?$/.test(columns[7]!)))
    ) {
      throw new BillImportError(
        `第 ${line} 行金额列可能错位，请用双引号包裹含逗号的字段`,
      );
    }
    if (
      !flows.has(columns[isMobile ? 5 : 10]!) ||
      !columns[isMobile ? 8 : 11]
    ) {
      throw new BillImportError(
        `第 ${line} 行收支方向或交易状态有误，请检查列顺序`,
      );
    }
    yield record;
  }
}

export function readAlipayCsv(text: string) {
  const records = csvRecords(text);
  for (let next = records.next(); !next.done; next = records.next()) {
    const header = headerFormat(next.value);
    if (header)
      return { format: header.format, rows: dataRows(records, header) };
  }
  throw new BillImportError('未识别支付宝账单表头，请检查列顺序和文件编码');
}
