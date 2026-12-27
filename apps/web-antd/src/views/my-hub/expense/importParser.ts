import type { CsvRecord } from './importCsv';

import * as XLSX from 'xlsx';

import { BillImportError, readAlipayCsv } from './importCsv';

export { splitCsvLine } from './importCsv';

/**
 * 账单导入解析模块（纯函数，不依赖 Vue 响应式，便于单元测试）
 *
 * 支持三种账单：
 *  - parseCSV：支付宝电脑端 ZIP 内的 CSV（含"成功退款"列）
 *  - parseMobileCSV：支付宝手机端导出的 CSV（退款是独立的"退款成功"行）
 *  - parseWechatExcel：微信支付账单 Excel
 */

export interface Transaction {
  sourceLine: number;
  transactionId: string;
  /** 本笔实际扣减的支付宝手机账单退款单号，供跨账单去重。 */
  alipayRefundIds?: string[];
  merchantOrderNo: string;
  createdTime: string;
  expenseTime: string;
  lastModifiedTime: string;
  source: string;
  type: string;
  transactionType?: string; // 交易类型字段
  counterparty: string;
  counterpartyAcct: string; // 对方账号字段
  expenseDesc: string;
  bookkeepingAmount: number;
  flow: string;
  transactionStatus: string;
  serviceFee: number;
  successfulRefund: number;
  remark: string;
  fundStatus: string;
  expenseTypeId?: string; // 支出类型字段
  transactionAmount: number; // 交易金额字段
  payTypeId: string; // 支付类型ID，关联字典表
}

export interface ParseResult {
  transactions: Transaction[];
  minDate?: Date;
  maxDate?: Date;
}

export interface DictOption {
  id: string;
  label?: string;
  dictValue?: string;
  value?: string;
}

export interface ParseContext {
  /** 服务端依次按条件数、总字符数降序，规则 ID 升序返回。 */
  wechatRules?: {
    expenseTypeId: string;
    goodsKeyword: string;
    keyword: string;
    transactionTypeKeyword: string;
  }[];
  /** 支出类型字典（exp_type），用于按交易分类自动匹配 */
  dictOptions: DictOption[];
  /** 支付方式字典（pay_type），用于识别支付宝/微信 */
  payTypeOptions: DictOption[];
  /** 默认支出类型ID（未匹配到时使用） */
  defaultExpTypeId: string;
}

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

function readAmount(raw: unknown, line: number, label: string) {
  const amount = parseAmount(raw);
  if (amount === undefined) {
    throw new BillImportError(
      `第 ${line} 行${label}格式有误，请检查金额范围和小数位数`,
    );
  }
  return amount;
}

function netAmount(gross: number, refund: number, line: number) {
  if (refund > gross)
    throw new BillImportError(`第 ${line} 行退款金额超过交易金额`);
  return round2(gross - refund);
}

/** 分精度保留两位小数，避免浮点误差（如 99 - 72.6 = 26.400000000000006） */
function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function findPayTypeId(
  payTypeOptions: DictOption[],
  dictValue: string,
  label: string,
): string {
  const option = payTypeOptions.find(
    (o) => o.dictValue === dictValue || o.label === label,
  );
  return option ? option.id : '';
}

export function matchExpTypeId(
  transactionType: string,
  ctx: ParseContext,
): string {
  if (transactionType && ctx.dictOptions.length > 0) {
    const matched = ctx.dictOptions.find(
      (option) => option.label === transactionType,
    );
    if (matched) {
      return matched.id;
    }
  }
  return ctx.defaultExpTypeId;
}

function computeDateRange(validTimes: Date[]): {
  maxDate?: Date;
  minDate?: Date;
} {
  if (validTimes.length === 0) {
    return {};
  }
  return {
    minDate: new Date(Math.min(...validTimes.map((d) => d.getTime()))),
    maxDate: new Date(Math.max(...validTimes.map((d) => d.getTime()))),
  };
}

function pushValidTime(timeStr: string, validTimes: Date[]): void {
  if (!timeStr) return;
  const d = new Date(timeStr);
  if (!Number.isNaN(d.getTime())) {
    validTimes.push(d);
  }
}

/**
 * 判断一条记录是否应计入支出（手机端口径：支出 且 非交易关闭）
 */
function isExpenseRow(flow: string, transactionStatus: string): boolean {
  return flow === '支出' && transactionStatus !== '交易关闭';
}

/** 备注是否为空（微信账单中空备注显示为 "/"） */
function isEmptyRemark(remark: string): boolean {
  return !remark || remark === '/';
}

/** 部分退款时给空备注补充退款金额说明 */
function refundRemark(successfulRefund: number): string {
  return `退款￥${successfulRefund.toFixed(2)}`;
}

/** 判断是否为自动生成的退款备注（用于多次退款时刷新金额） */
const AUTO_REFUND_REMARK_RE = /^退款￥[\d.]+$/;

/** 退款后刷新备注：空备注/自动生成的备注 → 写入累计退款金额；用户原有备注不动 */
function applyRefundRemark(t: Transaction): void {
  if (
    t.successfulRefund > 0 &&
    (isEmptyRemark(t.remark) || AUTO_REFUND_REMARK_RE.test(t.remark))
  ) {
    t.remark = refundRemark(t.successfulRefund);
  }
}

/**
 * 应用退款到已解析的交易上（支付宝手机端）。
 *
 * 退款行的交易订单号格式为 `原交易号_退款批次号`，按原交易号匹配：
 *  - 原交易在本账单中且计入支出（部分退款）：从记账金额中扣减退款
 *  - 原交易在本账单中但已关闭（全额退款）：两边都已排除，无需处理
 *  - 原交易不在本账单中（跨月退款）：生成一条负数支出行，保证本月总额准确
 */
function applyMobileRefunds(
  transactions: Transaction[],
  refundRows: Transaction[],
  originals: Map<string, null | Transaction>,
): void {
  // 在折叠前以完整退款单号核对全账单，避免相同批次重复扣款，也覆盖跨月和关闭交易。
  const seen = new Map<string, number>();
  for (const { transactionId: id, sourceLine: line } of refundRows) {
    const previous = seen.get(id);
    if (previous !== undefined) {
      throw new BillImportError(
        `第 ${line} 行退款单号重复，首次出现于第 ${previous} 行`,
      );
    }
    if (originals.has(id))
      throw new BillImportError(`第 ${line} 行退款单号与交易号冲突`);
    if (!id || id.startsWith('_'))
      throw new BillImportError(`第 ${line} 行退款缺少原交易号`);
    if (id.length > 100 || !/^[^_\s]+_[^_\s]\S*$/.test(id))
      throw new BillImportError(
        `第 ${line} 行退款单号格式有误，请检查退款批次`,
      );
    seen.set(id, line);
  }
  for (const refund of refundRows) {
    const line = refund.sourceLine;
    const originalId = refund.transactionId.split('_')[0]!;
    const refundAmt = refund.bookkeepingAmount;
    if (refundAmt === 0) continue;
    const target = originals.get(originalId);
    if (target === null)
      throw new BillImportError(`第 ${line} 行退款匹配到重复交易号`);
    if (target) {
      // 关闭交易的全额退款不计入支出。
      if (!isExpenseRow(target.flow, target.transactionStatus)) continue;
      (target.alipayRefundIds ??= []).push(refund.transactionId);
      target.successfulRefund = round2(target.successfulRefund + refundAmt);
      target.bookkeepingAmount = netAmount(
        target.transactionAmount,
        target.successfulRefund,
        line,
      );
      continue;
    }

    // 跨月退款：原交易不在本账单内，生成负数支出行
    transactions.push({
      ...refund,
      alipayRefundIds: [refund.transactionId],
      flow: '支出',
      type: refund.type || '退款',
      transactionType: refund.transactionType || '退款',
      bookkeepingAmount: -refundAmt,
      transactionAmount: -refundAmt,
      remark: refund.remark || `退款（原交易 ${originalId} 不在本账单内）`,
    });
  }

  // 统一刷新部分退款记录的备注（空备注才写，多次退款显示累计金额）
  for (const t of transactions) {
    applyRefundRemark(t);
  }
}

/**
 * 解析支付宝电脑端 CSV（ZIP 内的账单文件）。
 * 列：交易号,商户订单号,交易创建时间,付款时间,最近修改时间,交易来源地,交易类型,
 *     交易对方,商品名称,金额（元）,收/支,交易状态,服务费（元）,成功退款（元）,备注,资金状态
 */
export function parseCSV(csvText: string, ctx: ParseContext): ParseResult {
  return parseAlipayCsv(csvText, ctx, 'desktop');
}

export function parseMobileCSV(
  csvText: string,
  ctx: ParseContext,
): ParseResult {
  return parseAlipayCsv(csvText, ctx, 'mobile');
}

export function parseAlipayCsv(
  csvText: string,
  ctx: ParseContext,
  expected?: 'desktop' | 'mobile',
): ParseResult {
  const { format, rows } = readAlipayCsv(csvText);
  if (expected && format !== expected)
    throw new BillImportError('支付宝账单表头不匹配');
  return format === 'mobile'
    ? parseMobileRows(rows, ctx)
    : parseDesktopRows(rows, ctx);
}

type BillRows = ReturnType<typeof readAlipayCsv>['rows'];

/**
 * 电脑端尾列依次是服务费、退款、备注和可选的资金状态。表头已限定列数，
 * 只有尾部空列还可能被当成分隔符时，才检查合并一个逗号后的另一种解释。
 * 不自动合并，避免把正常相邻的两个数当成一个金额。
 */
function checkDesktopTail(
  { columns, quotedFields, line }: CsvRecord,
  gross: number,
) {
  if (columns.length < 16 || columns.at(-1) !== '' || quotedFields.at(-1))
    return;
  // 末尾分隔符前已明确给出资金状态，数字备注、退款和服务费均有独立列。
  if (/^(?:已支出|已支付|已付款|已转出)$/.test(columns[15]!)) return;

  function groupedAmount(index: number) {
    if (quotedFields[index] || quotedFields[index + 1]) return;
    const first = columns[index]!;
    // 正常的千分位首组不会是 0，例如零退款后的 123 是数字备注。
    if (!/^[¥￥]?\s*[1-9]\d{0,2}$/.test(first)) return;
    return parseAmount(`${first},${columns[index + 1]}`);
  }

  // 若前两列实际为一笔服务费，原备注列就必须能作为退款金额。
  const candidateRefund = columns[14] ? parseAmount(columns[14]) : 0;
  const splitFee =
    groupedAmount(12) !== undefined &&
    candidateRefund !== undefined &&
    candidateRefund <= gross;
  const splitRefund = groupedAmount(13);
  if (splitFee || (splitRefund !== undefined && splitRefund <= gross)) {
    const label = splitFee ? '服务费' : '退款金额';
    throw new BillImportError(
      `第 ${line} 行${label}列可能错位，请用双引号包裹含逗号的字段`,
    );
  }
}

function parseDesktopRows(rows: BillRows, ctx: ParseContext): ParseResult {
  const transactions: Transaction[] = [];
  const validTimes: Date[] = [];
  const alipayTypeId = findPayTypeId(ctx.payTypeOptions, '1', '支付宝');

  for (const row of rows) {
    const { columns, line } = row;
    const createdTime = columns[2] || '';
    const expenseTime = columns[3] || createdTime;
    pushValidTime(expenseTime, validTimes);
    if (columns[10] !== '支出' || columns[11] !== '交易成功') continue;
    const grossAmt = readAmount(columns[9], line, '交易金额');
    checkDesktopTail(row, grossAmt);
    const successfulRefund = columns[13]
      ? readAmount(columns[13], line, '退款金额')
      : 0;

    const transaction: Transaction = {
      sourceLine: line,
      transactionId: columns[0] || '', // 交易号
      merchantOrderNo: columns[1] || '', // 商户订单号
      createdTime,
      expenseTime,
      lastModifiedTime: columns[4] || '',
      source: columns[5] || '',
      type: columns[6] || '',
      counterparty: columns[7] || '',
      counterpartyAcct: '', // 电脑端CSV没有对方账号字段，设为空
      expenseDesc: columns[8] || '',
      transactionAmount: grossAmt, // 交易金额（原始金额）
      // 记账金额 = 原始金额 - 成功退款（部分退款时原交易仍是"交易成功"）
      bookkeepingAmount: netAmount(grossAmt, successfulRefund, line),
      flow: columns[10] || '', // 收支方向
      transactionStatus: columns[11] || '',
      serviceFee: columns[12] ? readAmount(columns[12], line, '服务费') : 0,
      successfulRefund,
      remark: columns[14] || '',
      fundStatus: columns[15] ? columns[15] : '',
      expenseTypeId: ctx.defaultExpTypeId, // 初始化支出类型字段
      payTypeId: alipayTypeId, // 支付宝支付类型
    };

    applyRefundRemark(transaction);
    transactions.push(transaction);
  }

  return { transactions, ...computeDateRange(validTimes) };
}

// 手机端退款是独立行，收支方向可能是收入或不计收支。
function parseMobileRows(rows: BillRows, ctx: ParseContext): ParseResult {
  const transactions: Transaction[] = [];
  const refundRows: Transaction[] = [];
  const originals = new Map<string, null | Transaction>();
  const validTimes: Date[] = [];
  const alipayTypeId = findPayTypeId(ctx.payTypeOptions, '1', '支付宝');

  for (const { columns, line } of rows) {
    pushValidTime(columns[0] || '', validTimes);
    const transactionType = columns[1] || '';
    const refund = columns[8] === '退款成功';
    const expense = isExpenseRow(columns[5]!, columns[8]!);
    const amount =
      refund || expense
        ? readAmount(columns[6], line, refund ? '退款金额' : '交易金额')
        : 0;

    const transaction: Transaction = {
      sourceLine: line,
      transactionId: columns[9] || '', // 交易订单号
      merchantOrderNo: columns[10] || '', // 商家订单号
      createdTime: columns[0] || '', // 交易时间
      expenseTime: columns[0] || '', // 交易时间作为支出时间
      lastModifiedTime: columns[0] || '', // 交易时间作为最后修改时间
      source: '支付宝手机端',
      type: transactionType, // 交易分类
      transactionType, // 交易分类
      counterparty: columns[2] || '', // 交易对方
      counterpartyAcct: columns[3] || '', // 对方账号
      expenseDesc: columns[4] || '', // 商品说明
      transactionAmount: amount, // 交易金额（原始金额）
      bookkeepingAmount: amount, // 记账金额（退款扣减在 applyMobileRefunds 中处理）
      flow: columns[5] || '', // 收/支
      transactionStatus: columns[8] || '', // 交易状态
      serviceFee: 0, // 手机端没有服务费字段
      successfulRefund: 0,
      remark: columns[11] || '', // 备注
      fundStatus: columns[7] || '', // 收/付款方式作为资金状态
      expenseTypeId: matchExpTypeId(transactionType, ctx), // 根据交易分类匹配的支出类型ID
      payTypeId: alipayTypeId, // 支付宝支付类型
    };

    if (refund) {
      refundRows.push(transaction);
      continue;
    }
    const id = transaction.transactionId;
    if (id) originals.set(id, originals.has(id) ? null : transaction);
    if (expense) transactions.push(transaction);
  }
  applyMobileRefunds(transactions, refundRows, originals);

  return { transactions, ...computeDateRange(validTimes) };
}

// 将Excel日期序列号转换为日期字符串
export function excelDateToString(excelDate: any): string {
  if (typeof excelDate === 'number' && excelDate > 0) {
    const date = XLSX.SSF.parse_date_code(excelDate);
    if (date) {
      const year = date.y;
      const month = String(date.m).padStart(2, '0');
      const day = String(date.d).padStart(2, '0');
      const hours = String(date.H).padStart(2, '0');
      const minutes = String(date.M).padStart(2, '0');
      const seconds = String(date.S).padStart(2, '0');
      return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
    }
  }
  return String(excelDate || '');
}

/**
 * 解析微信支付账单 Excel。
 * 微信账单的退款体现在"当前状态"列，没有独立的退款行：
 *  - "已全额退款" / "对方已退还"：钱已全部退回，支出不计入
 *  - "已退款(￥18.00)" / "已退款￥11.73"（两种格式）：部分退款，从金额中扣减
 */

/** 微信部分退款状态中的金额提取，兼容 已退款(￥X) 与 已退款￥X 两种格式 */
function wechatRefund(status: string, line: number) {
  if (!status.startsWith('已退款')) return 0;
  const text = status.slice(3).trim();
  const wrapped = /^\((.*)\)$|^（(.*)）$/.exec(text);
  return readAmount(wrapped?.[1] ?? wrapped?.[2] ?? text, line, '退款金额');
}

/** 微信全额退款/退回状态（支出不应计入） */
const WECHAT_FULL_REFUND_STATUSES = new Set(['对方已退还', '已全额退款']);
export function parseWechatExcel(
  arrayBuffer: ArrayBuffer,
  ctx: ParseContext,
): ParseResult {
  const transactions: Transaction[] = [];
  const validTimes: Date[] = [];

  const wechatTypeId = findPayTypeId(ctx.payTypeOptions, '2', '微信');

  // 个人停用的公共类型不可选，继续尝试下一条规则。
  const visible = new Set(ctx.dictOptions.map((option) => option.id));
  const rules = ctx.wechatRules?.filter(
    (rule) =>
      (rule.keyword || rule.goodsKeyword || rule.transactionTypeKeyword) &&
      visible.has(rule.expenseTypeId),
  );

  // 解析Excel文件
  const workbook = XLSX.read(arrayBuffer);
  if (workbook.SheetNames.length === 0) {
    throw new BillImportError('Excel文件中未找到工作表');
  }
  const firstSheetName = workbook.SheetNames[0] as string;
  const worksheet = workbook.Sheets[firstSheetName];
  if (!worksheet) {
    throw new BillImportError('Excel文件中未找到工作表数据');
  }

  // 将工作表转换为JSON数据
  const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 });

  // 查找数据行开始位置
  let dataStartIndex = -1;
  let headerRow: string[] = [];
  for (const [i, jsonDatum] of jsonData.entries()) {
    const row = jsonDatum as any[];
    if (row.length > 0 && String(row[0]).includes('交易时间')) {
      dataStartIndex = i + 1;
      headerRow = row.map((cell) => String(cell || ''));
      break;
    }
  }

  if (dataStartIndex === -1) {
    throw new BillImportError('未找到微信账单数据行');
  }

  // 建立列索引映射，增强健壮性
  const columnIndex = {
    transactionTime: headerRow.findIndex((h) => h.includes('交易时间')),
    transactionType: headerRow.findIndex((h) => h.includes('交易类型')),
    counterparty: headerRow.findIndex((h) => h.includes('交易对方')),
    goods: headerRow.findIndex((h) => h.includes('商品')),
    flow: headerRow.findIndex((h) => h.includes('收/支')),
    amount: headerRow.findIndex((h) => h.includes('金额')),
    paymentMethod: headerRow.findIndex((h) => h.includes('支付方式')),
    transactionStatus: headerRow.findIndex((h) => h.includes('当前状态')),
    transactionId: headerRow.findIndex((h) => h.includes('交易单号')),
    merchantOrderNo: headerRow.findIndex((h) => h.includes('商户单号')),
    remark: headerRow.findIndex((h) => h.includes('备注')),
  };

  if (
    [
      columnIndex.amount,
      columnIndex.flow,
      columnIndex.transactionStatus,
    ].includes(-1)
  ) {
    throw new BillImportError('微信账单表头缺少收支、金额或当前状态');
  }

  // 辅助函数：安全获取行值
  const getRowValue = (row: any[], index: number): any => {
    return index >= 0 && index < row.length ? row[index] : undefined;
  };

  // 解析数据行
  for (let i = dataStartIndex; i < jsonData.length; i++) {
    const row = jsonData[i] as any[];

    // 跳过空行
    if (!row || row.length === 0) {
      continue;
    }

    // 跳过汇总行和说明行
    const firstCell = String(row[0] || '');
    if (
      firstCell.includes('收入') ||
      firstCell.includes('支出') ||
      firstCell.includes('中性') ||
      firstCell.includes('注：') ||
      firstCell.includes('共') ||
      firstCell.includes('----------------------') ||
      firstCell.includes('导出时间') ||
      firstCell.includes('微信昵称') ||
      firstCell.includes('起始时间') ||
      firstCell.includes('导出类型')
    ) {
      continue;
    }

    // 获取各字段值
    const transactionTimeRaw = getRowValue(row, columnIndex.transactionTime);
    const transactionTime = excelDateToString(transactionTimeRaw);

    pushValidTime(transactionTime, validTimes);

    const transactionType = String(
      getRowValue(row, columnIndex.transactionType) || '',
    );
    const counterparty = String(
      getRowValue(row, columnIndex.counterparty) || '',
    );
    const goods = String(getRowValue(row, columnIndex.goods) || '');
    const flow = String(getRowValue(row, columnIndex.flow) || '').trim();
    const rawAmount = getRowValue(row, columnIndex.amount);
    const paymentMethod = String(
      getRowValue(row, columnIndex.paymentMethod) || '',
    );
    const transactionStatus = String(
      getRowValue(row, columnIndex.transactionStatus) || '',
    ).trim();
    const transactionId = String(
      getRowValue(row, columnIndex.transactionId) || '',
    );
    const merchantOrderNo = String(
      getRowValue(row, columnIndex.merchantOrderNo) || '',
    );
    const remark = String(getRowValue(row, columnIndex.remark) || '');

    if (!flow || (flow === '支出' && !transactionStatus)) {
      throw new BillImportError(`第 ${i + 1} 行缺少收支方向或当前状态`);
    }
    if (
      flow === '支出' &&
      !WECHAT_FULL_REFUND_STATUSES.has(transactionStatus)
    ) {
      const amount = readAmount(rawAmount, i + 1, '交易金额');
      const successfulRefund = wechatRefund(transactionStatus, i + 1);

      const transaction: Transaction = {
        sourceLine: i + 1,
        transactionId: transactionId.trim(),
        merchantOrderNo: merchantOrderNo || '',
        createdTime: transactionTime || '',
        expenseTime: transactionTime || '',
        lastModifiedTime: transactionTime || '',
        source: '微信支付',
        type: transactionType || '',
        transactionType: transactionType || '',
        counterparty: counterparty || '',
        counterpartyAcct: '',
        expenseDesc: goods || '',
        transactionAmount: amount,
        bookkeepingAmount: netAmount(amount, successfulRefund, i + 1),
        flow: flow || '',
        transactionStatus: transactionStatus || '',
        serviceFee: 0,
        successfulRefund,
        remark: remark || '',
        fundStatus: paymentMethod || '',
        expenseTypeId:
          rules?.find(
            (rule) =>
              counterparty.includes(rule.keyword) &&
              goods.includes(rule.goodsKeyword) &&
              transactionType.includes(rule.transactionTypeKeyword),
          )?.expenseTypeId ?? matchExpTypeId(transactionType, ctx),
        payTypeId: wechatTypeId, // 微信支付类型
      };

      applyRefundRemark(transaction);
      transactions.push(transaction);
    }
  }

  return { transactions, ...computeDateRange(validTimes) };
}
