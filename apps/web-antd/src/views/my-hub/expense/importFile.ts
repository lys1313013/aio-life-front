import type { ParseContext, ParseResult } from './importParser';

import dayjs from 'dayjs';
import JSZip from 'jszip';

import { BillImportError } from './importCsv';
import {
  matchExpTypeId,
  parseAlipayCsv,
  parseWechatExcel,
} from './importParser';

function decodeBill(buffer: ArrayBuffer) {
  const bytes = new Uint8Array(buffer);
  const bom = bytes[0] === 239 && bytes[1] === 187 && bytes[2] === 191;
  // 只对解码异常回退。已识别的账单若金额有错，必须保留原始诊断。
  for (const encoding of bom ? ['utf-8'] : ['utf-8', 'gb18030']) {
    try {
      const text = new TextDecoder(encoding, { fatal: true }).decode(bytes);
      if (!text.includes('\uFFFD') && !text.includes('\0')) return text;
    } catch {
      // GB18030 包含 GBK 字符集。
    }
  }
  throw new BillImportError('账单编码有误，请使用 UTF-8 或 GBK 文件');
}

async function readZip(buffer: ArrayBuffer) {
  const zip = await JSZip.loadAsync(buffer).catch(() => {
    throw new BillImportError('无法读取 ZIP，请先解压后选择 CSV 账单');
  });
  const files = zip.filter(
    (path, entry) =>
      !entry.dir &&
      /\.csv$/i.test(path) &&
      !/(?:^|\/)(?:__MACOSX\/|\._)/.test(path),
  );
  if (files.length !== 1) {
    throw new BillImportError('ZIP 中应有一份 CSV 账单，请解压后选择文件');
  }
  return files[0]!.async('arraybuffer');
}

export async function parseBillFile(
  file: File,
  ctx: ParseContext,
): Promise<ParseResult> {
  let buffer = await file.arrayBuffer();
  let result: ParseResult;
  if (/\.xlsx$/i.test(file.name)) {
    result = parseWechatExcel(buffer, ctx);
  } else {
    if (/\.zip$/i.test(file.name)) buffer = await readZip(buffer);
    result = parseAlipayCsv(decodeBill(buffer), ctx);
    for (const row of result.transactions) {
      if (!row.transactionType) {
        row.transactionType = row.type;
        row.expenseTypeId = matchExpTypeId(row.type, ctx);
      }
    }
  }
  if (result.transactions.length === 0) {
    throw new BillImportError('账单中没有可导入的支出记录');
  }
  for (const row of result.transactions) {
    // 兼容导出的短日期，避免默认日期解析把不存在的日期滚动到下月。
    const parts =
      /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})[ T](\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(
        row.expenseTime.trim(),
      );
    const [, year, month = '', day = '', hour = '', minute, second = '00'] =
      parts ?? [];
    const time = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')} ${hour.padStart(2, '0')}:${minute}:${second}`;
    if (!parts || dayjs(time).format('YYYY-MM-DD HH:mm:ss') !== time) {
      throw new BillImportError(`第 ${row.sourceLine} 行交易时间有误`);
    }
    row.expenseTime = time;
  }
  return result;
}
