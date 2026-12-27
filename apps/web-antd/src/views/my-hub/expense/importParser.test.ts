import type { ParseContext } from './importParser';

import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';

import { pickPayloadList } from '#/api/payload';

import { parseBillFile } from './importFile';
import {
  parseCSV,
  parseMobileCSV,
  parseWechatExcel,
  splitCsvLine,
} from './importParser';

// 统一解析上下文：支付宝 payTypeId=p1，微信=p2，默认支出类型 d0
const ctx: ParseContext = {
  dictOptions: [
    { id: 'd0', label: '其他' },
    { id: 'd1', label: '餐饮美食' },
    { id: 'd2', label: '交通出行' },
  ],
  payTypeOptions: [
    { id: 'p1', dictValue: '1', label: '支付宝' },
    { id: 'p2', dictValue: '2', label: '微信' },
  ],
  defaultExpTypeId: 'd0',
};

// ==================== 支付宝手机端 CSV ====================

const MOBILE_HEADER =
  '交易时间,交易分类,交易对方,对方账号,商品说明,收/支,金额,收/付款方式,交易状态,交易订单号,商家订单号,备注,';

/** 构造手机端 CSV 文本，前置支付宝标准的元信息头 */
function buildMobileCsv(rows: string[]): string {
  return [
    '------------------------------------------------------------------------------------',
    '导出信息：',
    '姓名：张三',
    '支付宝账户：13800000000',
    '起始时间：[2026-07-01 00:00:00]    终止时间：[2026-07-31 23:59:59]',
    '导出交易类型：[全部]',
    '导出时间：[2026-08-26 21:20:10]',
    '特别提示：',
    '1.本回单内容可表明支付宝受理了相应支付交易申请；',
    '------------------------支付宝支付科技有限公司  电子客户回单------------------------',
    MOBILE_HEADER,
    ...rows,
  ].join('\n');
}

/**
 * 真实案例还原（2026-07 账单）：
 *  - 餐饮 15.00 交易成功（正常支出）
 *  - Kimi 会员 99.00 交易成功，之后部分退款 72.60（原交易状态不变，退款独立成行）
 *  - 滴滴 43.00 交易关闭 + 退款 43.00（全额退款，两边都不应计入）
 *  - 余额宝收益 0.01（不计收支）
 *  - 转账收入 14.00（收入）
 * 官方口径：总支出 = 所有支出求和(157.00) - 退款(115.60) = 41.40
 */
const REAL_CASE_CSV = buildMobileCsv([
  '2026-07-31 18:20:31,餐饮美食,某食堂,/,福州某餐饮公司,支出,15.00,某信用卡(2929),交易成功,2026073122001421021431983942\t,6612660000483300037895217368118022\t,,',
  '2026-07-28 16:02:36,退款,某科技公司,msa***@moonshot.cn,退款-Kimi-Vip,不计收支,72.60,某信用卡(2929),退款成功,2026072023001421021407153653_2082013841241534464\t,trade_no_2079081853146771457\t,,',
  '2026-07-20 13:52:08,文化休闲,某科技公司,msa***@moonshot.cn,Kimi-Vip,支出,99.00,某信用卡(2929),交易成功,2026072023001421021407153653\t,trade_no_2079081853146771457\t,,',
  '2026-07-24 16:34:49,退款,某出行,zhi***@unionpay.com,退款-费用,不计收支,43.00,某信用卡(9665)&红包,退款成功,2026072423001421021428316465_1316660000485958402026072416344912345564994269090\t,1316660000485958402026072410234312345564992257494\t,,',
  '2026-07-24 10:23:49,交通出行,某出行,zhi***@unionpay.com,费用,支出,43.00,某信用卡(9665)&红包,交易关闭,2026072423001421021428316465\t,1316660000485958402026072410234312345564992257494\t,,',
  '2026-07-31 05:03:45,投资理财,某基金,/,余额宝-收益发放,不计收支,0.01,余额宝,交易成功,20260731348193601021\t,\t,,',
  '2026-07-15 10:00:00,转账,某朋友,138****0000,转账,收入,14.00,余额宝,交易成功,2026071522001421021400000001\t,\t,,',
]);

describe('parseMobileCSV（支付宝手机端）', () => {
  it('只计入"支出"且非"交易关闭"的记录', () => {
    const { transactions } = parseMobileCSV(REAL_CASE_CSV, ctx);
    // 餐饮 15.00 + Kimi 99.00（部分退款后 26.40），共 2 条
    expect(transactions).toHaveLength(2);
    expect(transactions.every((t) => t.flow === '支出')).toBe(true);
    expect(transactions.every((t) => t.transactionStatus !== '交易关闭')).toBe(
      true,
    );
  });

  it('部分退款：原交易仍交易成功时，记账金额 = 原金额 - 退款', () => {
    const { transactions } = parseMobileCSV(REAL_CASE_CSV, ctx);
    const kimi = transactions.find(
      (t) => t.transactionId === '2026072023001421021407153653',
    );
    expect(kimi).toBeDefined();
    expect(kimi!.transactionAmount).toBe(99); // 交易金额保持原始值
    expect(kimi!.successfulRefund).toBe(72.6);
    expect(kimi!.bookkeepingAmount).toBe(26.4); // 99 - 72.6，且不能是 26.400000000000006
  });

  it('部分退款且备注为空时，备注自动补充退款金额', () => {
    const { transactions } = parseMobileCSV(REAL_CASE_CSV, ctx);
    const kimi = transactions.find(
      (t) => t.transactionId === '2026072023001421021407153653',
    );
    expect(kimi!.remark).toBe('退款￥72.60');
  });

  it('部分退款但原备注非空时，保留原备注', () => {
    const csv = buildMobileCsv([
      '2026-07-10 10:00:00,退款,某商家,a***@b.com,退款-部分,不计收支,20.00,余额宝,退款成功,2026071010001421021400000007_r1\t,m9\t,,',
      '2026-07-09 10:00:00,购物消费,某商家,a***@b.com,商品,支出,100.00,余额宝,交易成功,2026071010001421021400000007\t,m9\t,送朋友生日礼物\t,',
    ]);
    const { transactions } = parseMobileCSV(csv, ctx);
    expect(transactions).toHaveLength(1);
    expect(transactions[0]!.bookkeepingAmount).toBe(80);
    expect(transactions[0]!.remark).toBe('送朋友生日礼物');
  });

  it('全额退款：原交易已关闭，退款行不产生任何记录', () => {
    const { transactions } = parseMobileCSV(REAL_CASE_CSV, ctx);
    // 滴滴 43.00 交易关闭 + 43.00 退款，两边都不应出现
    expect(
      transactions.some((t) =>
        t.transactionId.includes('2026072423001421021428316465'),
      ),
    ).toBe(false);
  });

  it('总支出与支付宝官方口径一致（支出合计 - 退款合计）', () => {
    const { transactions } = parseMobileCSV(REAL_CASE_CSV, ctx);
    const total = transactions.reduce((sum, t) => sum + t.bookkeepingAmount, 0);
    // 官方公式：(15 + 99 + 43) - (72.6 + 43) = 41.40
    expect(Math.round(total * 100) / 100).toBe(41.4);
  });

  it('字段映射正确（含订单号尾部 tab 的清理）', () => {
    const { transactions } = parseMobileCSV(REAL_CASE_CSV, ctx);
    const meal = transactions.find((t) => t.bookkeepingAmount === 15);
    expect(meal).toMatchObject({
      transactionId: '2026073122001421021431983942',
      merchantOrderNo: '6612660000483300037895217368118022',
      createdTime: '2026-07-31 18:20:31',
      expenseTime: '2026-07-31 18:20:31',
      source: '支付宝手机端',
      type: '餐饮美食',
      transactionType: '餐饮美食',
      counterparty: '某食堂',
      counterpartyAcct: '/',
      expenseDesc: '福州某餐饮公司',
      bookkeepingAmount: 15,
      transactionAmount: 15,
      flow: '支出',
      transactionStatus: '交易成功',
      serviceFee: 0,
      successfulRefund: 0,
      fundStatus: '某信用卡(2929)',
      payTypeId: 'p1',
    });
  });

  it('按交易分类自动匹配支出类型字典', () => {
    const { transactions } = parseMobileCSV(REAL_CASE_CSV, ctx);
    const meal = transactions.find((t) => t.bookkeepingAmount === 15);
    const kimi = transactions.find((t) => t.transactionAmount === 99);
    expect(meal!.expenseTypeId).toBe('d1'); // 餐饮美食命中字典
    expect(kimi!.expenseTypeId).toBe('d0'); // 文化休闲未命中 → 默认
  });

  it('跨月退款：原交易不在本账单时生成负数支出行', () => {
    const csv = buildMobileCsv([
      '2026-07-28 16:02:36,退款,某科技公司,msa***@moonshot.cn,退款-上月会员,不计收支,50.00,某信用卡(2929),退款成功,2026062023001421021407153999_888888\t,trade_no_old\t,,',
      '2026-07-31 18:20:31,餐饮美食,某食堂,/,午餐,支出,15.00,某信用卡(2929),交易成功,2026073122001421021431983942\t,order1\t,,',
    ]);
    const { transactions } = parseMobileCSV(csv, ctx);
    expect(transactions).toHaveLength(2);
    const refund = transactions.find((t) => t.bookkeepingAmount < 0);
    expect(refund).toBeDefined();
    expect(refund).toMatchObject({
      bookkeepingAmount: -50,
      transactionAmount: -50,
      flow: '支出',
      transactionType: '退款',
      transactionStatus: '退款成功',
      payTypeId: 'p1',
    });
    expect(refund!.remark).toContain('2026062023001421021407153999');
    // 总额 = 15 - 50 = -35，本月净支出被正确拉低
    const total = transactions.reduce((sum, t) => sum + t.bookkeepingAmount, 0);
    expect(total).toBe(-35);
  });

  it('同一原交易发生多次部分退款时累计扣减', () => {
    const csv = buildMobileCsv([
      '2026-07-01 10:00:00,退款,某商家,a***@b.com,退款-第一批,不计收支,10.00,余额宝,退款成功,2026070110001421021400000002_r1\t,m1\t,,',
      '2026-07-05 10:00:00,退款,某商家,a***@b.com,退款-第二批,不计收支,20.00,余额宝,退款成功,2026070110001421021400000002_r2\t,m1\t,,',
      '2026-07-01 09:00:00,购物消费,某商家,a***@b.com,大家电,支出,100.00,余额宝,交易成功,2026070110001421021400000002\t,m1\t,,',
    ]);
    const { transactions } = parseMobileCSV(csv, ctx);
    expect(transactions).toHaveLength(1);
    expect(transactions[0]!.bookkeepingAmount).toBe(70);
    expect(transactions[0]!.transactionAmount).toBe(100);
    expect(transactions[0]!.successfulRefund).toBe(30);
  });

  it('多次部分退款时，备注显示累计退款总额', () => {
    const csv = buildMobileCsv([
      '2026-07-01 10:00:00,退款,某商家,a***@b.com,退款-第一批,不计收支,10.00,余额宝,退款成功,2026070110001421021400000002_r1\t,m1\t,,',
      '2026-07-05 10:00:00,退款,某商家,a***@b.com,退款-第二批,不计收支,20.00,余额宝,退款成功,2026070110001421021400000002_r2\t,m1\t,,',
      '2026-07-01 09:00:00,购物消费,某商家,a***@b.com,大家电,支出,100.00,余额宝,交易成功,2026070110001421021400000002\t,m1\t,,',
    ]);
    const { transactions } = parseMobileCSV(csv, ctx);
    expect(transactions[0]!.remark).toBe('退款￥30.00');
  });

  it('部分退款金额等于原金额时记账金额归零（不出现负数）', () => {
    const csv = buildMobileCsv([
      '2026-07-02 10:00:00,退款,某商家,a***@b.com,退款-全部,不计收支,50.00,余额宝,退款成功,2026070210001421021400000003_r1\t,m2\t,,',
      '2026-07-02 09:00:00,购物消费,某商家,a***@b.com,商品,支出,50.00,余额宝,交易成功,2026070210001421021400000003\t,m2\t,,',
    ]);
    const { transactions } = parseMobileCSV(csv, ctx);
    expect(transactions).toHaveLength(1);
    expect(transactions[0]!.bookkeepingAmount).toBe(0);
  });

  it('商品说明中含英文逗号（引号包裹）时不拆错列', () => {
    // 防御性兼容：真实账单虽不带引号，但保留对引号包裹逗号字段的容错
    const csv = buildMobileCsv([
      '2026-07-10 12:00:00,餐饮美食,某咖啡店,/,"咖啡,甜点",支出,30.50,余额宝,交易成功,2026071012001421021400000004\t,m3\t,,',
    ]);
    const { transactions } = parseMobileCSV(csv, ctx);
    expect(transactions).toHaveLength(1);
    expect(transactions[0]!.expenseDesc).toBe('咖啡,甜点');
    expect(transactions[0]!.bookkeepingAmount).toBe(30.5);
  });

  it('行尾只有单个逗号（备注为空）时也能解析', () => {
    // 备注列直接为空且没有第二个逗号收尾 → 12 列
    const csv = buildMobileCsv([
      '2026-07-10 12:00:00,餐饮美食,某咖啡店,/,咖啡,支出,30.50,余额宝,交易成功,2026071012001421021400000005\t,m4,',
    ]);
    const { transactions } = parseMobileCSV(csv, ctx);
    expect(transactions).toHaveLength(1);
    expect(transactions[0]!.remark).toBe('');
    expect(transactions[0]!.bookkeepingAmount).toBe(30.5);
  });

  it('支持非标准表头（模糊匹配）', () => {
    const csv = [
      '一些前置说明',
      '交易时间 交易分类 交易对方（其他列）',
      '2026-07-10 12:00:00,餐饮美食,某咖啡店,/,咖啡,支出,30.50,余额宝,交易成功,2026071012001421021400000006,m5,,',
    ].join('\n');
    const { transactions } = parseMobileCSV(csv, ctx);
    expect(transactions).toHaveLength(1);
  });

  it('统计日期范围覆盖所有行（含收入与不计收支）', () => {
    const { minDate, maxDate } = parseMobileCSV(REAL_CASE_CSV, ctx);
    expect(minDate).toEqual(new Date('2026-07-15 10:00:00'));
    expect(maxDate).toEqual(new Date('2026-07-31 18:20:31'));
  });

  it('空文件/只有表头时返回空结果', () => {
    const { transactions, minDate, maxDate } = parseMobileCSV(
      buildMobileCsv([]),
      ctx,
    );
    expect(transactions).toEqual([]);
    expect(minDate).toBeUndefined();
    expect(maxDate).toBeUndefined();
  });
});

describe('splitCsvLine', () => {
  it('引号内的逗号不分列', () => {
    expect(splitCsvLine('a,"b,c",d')).toEqual(['a', 'b,c', 'd']);
  });

  it('末尾空列保留', () => {
    expect(splitCsvLine('a,b,')).toEqual(['a', 'b', '']);
    expect(splitCsvLine('a,b,,')).toEqual(['a', 'b', '', '']);
  });
});

// ==================== 支付宝电脑端 CSV ====================

// 列：交易号,商户订单号,交易创建时间,付款时间,最近修改时间,交易来源地,交易类型,
//     交易对方,商品名称,金额(元),收/支,交易状态,服务费(元),成功退款(元),备注,资金状态
const PC_HEADER =
  '交易号,商户订单号,交易创建时间,付款时间,最近修改时间,交易来源地,交易类型,交易对方,商品名称,金额（元）,收/支,交易状态,服务费（元）,成功退款（元）,备注,资金状态';

function buildPcCsv(rows: string[]): string {
  return ['支付宝账单导出', PC_HEADER, ...rows].join('\n');
}

describe('parseCSV（支付宝电脑端）', () => {
  it('正常支出：金额与字段映射正确', () => {
    const csv = buildPcCsv([
      'T001,M001,2026-07-01 10:00:00,2026-07-01 10:00:01,2026-07-01 10:00:01,网站,餐饮美食,某食堂,午餐,15.00,支出,交易成功,0.00,0.00,,已支出',
    ]);
    const { transactions } = parseCSV(csv, ctx);
    expect(transactions).toHaveLength(1);
    expect(transactions[0]).toMatchObject({
      transactionId: 'T001',
      merchantOrderNo: 'M001',
      createdTime: '2026-07-01 10:00:00',
      expenseTime: '2026-07-01 10:00:01',
      type: '餐饮美食',
      counterparty: '某食堂',
      expenseDesc: '午餐',
      transactionAmount: 15,
      bookkeepingAmount: 15,
      flow: '支出',
      transactionStatus: '交易成功',
      serviceFee: 0,
      successfulRefund: 0,
      fundStatus: '已支出',
      expenseTypeId: 'd0',
      payTypeId: 'p1',
    });
  });

  it('部分退款：记账金额 = 金额 - 成功退款', () => {
    const csv = buildPcCsv([
      'T002,M002,2026-07-28 16:02:34,2026-07-28 16:02:35,2026-07-28 16:02:35,网站,教育培训,某科技公司,Kimi-Vip,199.00,支出,交易成功,0.00,72.60,,已支出',
    ]);
    const { transactions } = parseCSV(csv, ctx);
    expect(transactions).toHaveLength(1);
    expect(transactions[0]!.transactionAmount).toBe(199);
    expect(transactions[0]!.successfulRefund).toBe(72.6);
    expect(transactions[0]!.bookkeepingAmount).toBe(126.4);
    expect(transactions[0]).not.toHaveProperty('alipayRefundIds');
    // 备注为空时自动补充退款金额
    expect(transactions[0]!.remark).toBe('退款￥72.60');
  });

  it('成功退款等于全额时记账金额归零（记录保留，不出现负数）', () => {
    const csv = buildPcCsv([
      'T003,M003,2026-07-18 18:20:35,2026-07-18 18:20:36,2026-07-18 20:30:54,网站,餐饮美食,某餐厅,铁板烧,100.00,支出,交易成功,0.00,100.00,,已支出',
    ]);
    const { transactions } = parseCSV(csv, ctx);
    expect(transactions).toHaveLength(1);
    expect(transactions[0]!.bookkeepingAmount).toBe(0);
  });

  it('只保留"交易成功"的支出：收入/不计收支/交易关闭均排除', () => {
    const csv = buildPcCsv([
      'T004,M004,2026-07-01 10:00:00,2026-07-01 10:00:01,2026-07-01 10:00:01,网站,餐饮美食,某食堂,午餐,15.00,支出,交易成功,0.00,0.00,,已支出',
      'T005,M005,2026-07-02 10:00:00,2026-07-02 10:00:01,2026-07-02 10:00:01,网站,交通出行,某出行,车费,43.00,支出,交易关闭,0.00,43.00,,',
      'T006,M006,2026-07-03 10:00:00,2026-07-03 10:00:01,2026-07-03 10:00:01,网站,转账,某朋友,转账,14.00,收入,交易成功,0.00,0.00,,',
      'T007,M007,2026-07-04 10:00:00,2026-07-04 10:00:01,2026-07-04 10:00:01,网站,投资理财,某基金,余额宝收益,0.01,不计收支,交易成功,0.00,0.00,,',
    ]);
    const { transactions } = parseCSV(csv, ctx);
    expect(transactions).toHaveLength(1);
    expect(transactions[0]!.transactionId).toBe('T004');
  });

  it('统计日期范围使用付款时间，无付款时间时回退到创建时间', () => {
    const csv = buildPcCsv([
      'T008,M008,2026-07-01 10:00:00,2026-07-02 11:00:00,2026-07-02 11:00:01,网站,餐饮美食,某食堂,午餐,15.00,支出,交易成功,0.00,0.00,,',
      'T009,M009,2026-07-20 10:00:00,,2026-07-20 10:00:01,网站,转账,某朋友,转账,14.00,收入,交易成功,0.00,0.00,,',
    ]);
    const { minDate, maxDate } = parseCSV(csv, ctx);
    expect(minDate).toEqual(new Date('2026-07-02 11:00:00'));
    expect(maxDate).toEqual(new Date('2026-07-20 10:00:00'));
  });
});

// ==================== 微信支付账单 Excel ====================

/** 将 workbook 序列化为 ArrayBuffer（Node/浏览器环境通用） */
function workbookToArrayBuffer(workbook: XLSX.WorkBook): ArrayBuffer {
  const base64: string = XLSX.write(workbook, {
    type: 'base64',
    bookType: 'xlsx',
  });
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer as ArrayBuffer;
}

function buildWechatExcel(rows: any[][]): ArrayBuffer {
  const header = [
    '交易时间',
    '交易类型',
    '交易对方',
    '商品',
    '收/支',
    '金额（元）',
    '支付方式',
    '当前状态',
    '交易单号',
    '商户单号',
    '备注',
  ];
  const sheet = XLSX.utils.aoa_to_sheet([
    ['微信支付账单明细'],
    ['微信昵称：张三'],
    header,
    ...rows,
  ]);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheet, 'Sheet1');
  return workbookToArrayBuffer(workbook);
}

describe('parseWechatExcel（微信支付账单）', () => {
  it('组合条件须同时命中，单字段只查对应列，忽略不可见规则和空条件', () => {
    const rows = [
      ['商户消费', '模拟平台', '单车骑行'],
      ['扫码支付', '模拟平台', '单车骑行'],
      ['商户消费', '模拟平台', '酒店'],
      ['微信红包（单发）', '其他', '单车骑行'],
      ['扫码支付', '其他', '地铁乘车费'],
      ['扫码支付', '单车骑行', '模拟平台'],
    ];
    const buffer = buildWechatExcel(
      rows.map((row) => [
        '2026-07-01 12:00:00',
        ...row,
        '支出',
        '8.00',
        '零钱',
        '支付成功',
      ]),
    );
    const { transactions } = parseWechatExcel(buffer, {
      ...ctx,
      wechatRules: [
        {
          keyword: '平台',
          goodsKeyword: '单车',
          transactionTypeKeyword: '商户',
          expenseTypeId: 'hidden',
        },
        {
          keyword: '平台',
          goodsKeyword: '单车',
          transactionTypeKeyword: '商户',
          expenseTypeId: 'd2',
        },
        {
          keyword: '平台',
          goodsKeyword: '单车',
          transactionTypeKeyword: '',
          expenseTypeId: 'd1',
        },
        {
          keyword: '',
          goodsKeyword: '地铁乘车费',
          transactionTypeKeyword: '',
          expenseTypeId: 'd2',
        },
        {
          keyword: '',
          goodsKeyword: '',
          transactionTypeKeyword: '微信红包',
          expenseTypeId: 'd1',
        },
        {
          keyword: '',
          goodsKeyword: '',
          transactionTypeKeyword: '',
          expenseTypeId: 'd1',
        },
      ],
    });
    expect(transactions.map((row) => row.expenseTypeId)).toEqual([
      'd2',
      'd1',
      'd0',
      'd1',
      'd2',
      'd0',
    ]);
  });

  it('按交易对方优先匹配可见规则，保留原分类，未命中再按原分类匹配', () => {
    const buffer = buildWechatExcel(
      ['滴滴出行科技', '滴滴代驾', '其他商户'].map((name) => [
        '2026-07-01 12:00:00',
        '餐饮美食',
        name,
        '滴滴出行',
        '支出',
        '8.00',
        '零钱',
        '支付成功',
      ]),
    );
    const { transactions } = parseWechatExcel(buffer, {
      ...ctx,
      wechatRules: [
        {
          goodsKeyword: '',
          transactionTypeKeyword: '',
          keyword: '滴滴出行科技',
          expenseTypeId: 'hidden',
        },
        {
          goodsKeyword: '',
          transactionTypeKeyword: '',
          keyword: '滴滴出行',
          expenseTypeId: 'd2',
        },
        {
          goodsKeyword: '',
          transactionTypeKeyword: '',
          keyword: '滴滴',
          expenseTypeId: 'd0',
        },
      ],
    });
    expect(transactions.map((row) => row.expenseTypeId)).toEqual([
      'd2',
      'd0',
      'd1',
    ]);
    expect(transactions[0]?.transactionType).toBe('餐饮美食');
  });

  it('解析支出记录并去除金额中的 ¥ 符号', () => {
    const buffer = buildWechatExcel([
      [
        '2026-07-01 12:00:00',
        '商户消费',
        '某商店',
        '早餐',
        '支出',
        '¥15.50',
        '零钱',
        '支付成功',
        '4200000000001',
        'M1001',
        '',
      ],
      [
        '2026-07-02 12:00:00',
        '转账',
        '某朋友',
        '转账',
        '收入',
        '¥100.00',
        '零钱',
        '已收钱',
        '4200000000002',
        'M1002',
        '',
      ],
    ]);
    const { transactions } = parseWechatExcel(buffer, ctx);
    expect(transactions).toHaveLength(1);
    expect(transactions[0]).toMatchObject({
      transactionId: '4200000000001',
      merchantOrderNo: 'M1001',
      source: '微信支付',
      transactionType: '商户消费',
      counterparty: '某商店',
      expenseDesc: '早餐',
      bookkeepingAmount: 15.5,
      transactionAmount: 15.5,
      flow: '支出',
      transactionStatus: '支付成功',
      fundStatus: '零钱',
      payTypeId: 'p2',
      expenseTypeId: 'd0',
    });
  });

  it('统计日期范围正确', () => {
    const buffer = buildWechatExcel([
      [
        '2026-07-01 12:00:00',
        '商户消费',
        '某商店',
        '早餐',
        '支出',
        '¥15.50',
        '零钱',
        '支付成功',
        '4200000000001',
        'M1001',
        '',
      ],
      [
        '2026-07-20 12:00:00',
        '商户消费',
        '某商店',
        '晚餐',
        '支出',
        '¥25.00',
        '零钱',
        '支付成功',
        '4200000000003',
        'M1003',
        '',
      ],
    ]);
    const { minDate, maxDate } = parseWechatExcel(buffer, ctx);
    expect(minDate).toEqual(new Date('2026-07-01 12:00:00'));
    expect(maxDate).toEqual(new Date('2026-07-20 12:00:00'));
  });

  it('找不到表头时抛出明确错误', () => {
    const sheet = XLSX.utils.aoa_to_sheet([['无关内容']]);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, sheet, 'Sheet1');
    const buffer = workbookToArrayBuffer(workbook);
    expect(() => parseWechatExcel(buffer, ctx)).toThrow('未找到微信账单数据行');
  });

  it('全额退款（已全额退款/对方已退还）的支出不计入', () => {
    const buffer = buildWechatExcel([
      [
        '2026-05-30 12:48:12',
        '商户消费',
        '美团',
        '某餐厅',
        '支出',
        '126',
        '某信用卡(2929)',
        '已全额退款',
        '4500000215202605304868491008',
        'M2001',
        '/',
      ],
      [
        '2024-03-12 14:11:12',
        '转账',
        '某同事',
        '转账备注:微信转账',
        '支出',
        '¥50.00',
        '零钱',
        '对方已退还',
        '53010000414162202403121029144144',
        'M2002',
        '/',
      ],
      [
        '2026-05-30 13:00:00',
        '商户消费',
        '某商店',
        '午餐',
        '支出',
        '15',
        '零钱',
        '支付成功',
        '4500000215202605304868491009',
        'M2003',
        '/',
      ],
    ]);
    const { transactions } = parseWechatExcel(buffer, ctx);
    // 只剩正常支付的一笔，全额退款/退还的两笔都排除
    expect(transactions).toHaveLength(1);
    expect(transactions[0]!.bookkeepingAmount).toBe(15);
  });

  it('部分退款：已退款(￥X) 与 已退款￥X 两种格式都从金额中扣减', () => {
    const buffer = buildWechatExcel([
      [
        '2024-12-17 20:45:37',
        '商户消费',
        '某餐厅',
        '桌边付',
        '支出',
        '¥241.50',
        '零钱',
        '已退款(￥18.00)',
        '4200002497202412176441972172',
        'M3001',
        '/',
      ],
      [
        '2024-12-17 21:39:51',
        '微信红包（群红包）',
        '发出群红包',
        '/',
        '支出',
        '¥25.00',
        '零钱',
        '已退款￥11.73',
        '100003990124121700057311666412258117',
        'M3002',
        '/',
      ],
    ]);
    const { transactions } = parseWechatExcel(buffer, ctx);
    expect(transactions).toHaveLength(2);

    const meal = transactions.find((t) => t.counterparty === '某餐厅');
    expect(meal!.transactionAmount).toBe(241.5); // 交易金额保持原始值
    expect(meal!.successfulRefund).toBe(18);
    expect(meal).not.toHaveProperty('alipayRefundIds');
    expect(meal!.bookkeepingAmount).toBe(223.5); // 241.5 - 18
    // 微信空备注为 "/"，视为空并补充退款金额
    expect(meal!.remark).toBe('退款￥18.00');

    const redpack = transactions.find((t) => t.counterparty === '发出群红包');
    expect(redpack!.successfulRefund).toBe(11.73);
    expect(redpack!.bookkeepingAmount).toBe(13.27); // 25 - 11.73
  });

  it('兼容 Excel 数字序列号日期与纯数字金额（2026 年起的新导出格式）', () => {
    const buffer = buildWechatExcel([
      [
        46_117.830_659_722_225, // 2026-04-05 19:56:09 的 Excel 序列号
        '商户消费',
        '某商店',
        '饮料',
        '支出',
        10.8, // 纯数字金额，无 ¥ 前缀
        '零钱',
        '支付成功',
        '4200000000000000000000000001',
        'M4001',
        '/',
      ],
    ]);
    const { transactions, minDate, maxDate } = parseWechatExcel(buffer, ctx);
    expect(transactions).toHaveLength(1);
    expect(transactions[0]!.bookkeepingAmount).toBe(10.8);
    expect(transactions[0]!.expenseTime).toBe('2026-04-05 19:56:09');
    expect(minDate).toEqual(new Date('2026-04-05 19:56:09'));
    expect(maxDate).toEqual(new Date('2026-04-05 19:56:09'));
  });

  it('转账类支出的常见成功状态（对方已收钱/已转账）正常计入', () => {
    const buffer = buildWechatExcel([
      [
        '2026-01-05 10:00:00',
        '转账',
        '某朋友',
        '转账备注:新年快乐',
        '支出',
        '¥2000.00',
        '零钱',
        '对方已收钱',
        '53010001283021202501283798724561',
        'M5001',
        '/',
      ],
      [
        '2026-01-06 10:00:00',
        '扫二维码付款',
        '某商户',
        '收款方备注:二维码收款',
        '支出',
        '¥198.00',
        '零钱',
        '已转账',
        '53010001283021202501283798724562',
        'M5002',
        '/',
      ],
    ]);
    const { transactions } = parseWechatExcel(buffer, ctx);
    expect(transactions).toHaveLength(2);
    const total = transactions.reduce((sum, t) => sum + t.bookkeepingAmount, 0);
    expect(total).toBe(2198);
  });
});

const pcRow = (amount: string, refund = '0', desc = '"水杯,蓝"') =>
  `900719925474099399,M1,,2026-01-02 09:31:00,,PC,购物,模拟商店,${desc},${amount},支出,交易成功,0,${refund},,已支付`;

describe('支付宝电脑账单原始复现', () => {
  it.each([
    ['"1,234.56"', 1234.56],
    ['￥12.30', 12.3],
    ['0.00', 0],
  ] as const)('含逗号商品只计一笔，金额 %s', (amount, expected) => {
    const { transactions } = parseCSV(buildPcCsv([pcRow(amount)]), ctx);
    expect(transactions).toHaveLength(1);
    expect(transactions[0]).toMatchObject({
      expenseDesc: '水杯,蓝',
      transactionAmount: expected,
      bookkeepingAmount: expected,
    });
  });

  it.each([
    ['oops', '0', '交易金额'],
    ['12.30', '2w', '退款金额'],
  ])('拒绝非法金额或退款 %s / %s', (amount, refund, label) => {
    expect(() =>
      parseCSV(buildPcCsv([pcRow(amount, refund, '水杯')]), ctx),
    ).toThrow(`第 3 行${label}`);
  });
});

describe('账单结构与金额边界', () => {
  it('跨行字段和双引号不移列，原始物理行号可定位，保留汇总关键字', () => {
    const text = [
      '交易号仅供参考',
      `"${PC_HEADER.replaceAll(',', '","')}",`,
      pcRow('"￥1,234.56"', '"¥1,000.50"', '"水杯,""蓝""\r\n----导出时间"'),
      pcRow('0', ''),
      '--------------------',
      '共2笔记录,,,,,,,,,,,,,,,,',
    ].join('\r\n');
    const { transactions } = parseCSV(text, ctx);
    expect(transactions).toHaveLength(2);
    expect(transactions[0]).toMatchObject({
      expenseDesc: '水杯,"蓝"\r\n----导出时间',
      sourceLine: 3,
      successfulRefund: 1000.5,
      bookkeepingAmount: 234.06,
    });
    expect(transactions[1]).toMatchObject({
      sourceLine: 5,
      bookkeepingAmount: 0,
    });
    expect(() =>
      parseCSV(text.replace(pcRow('0', ''), pcRow('oops')), ctx),
    ).toThrow('第 5 行交易金额');
  });

  it.each([
    '',
    '1.009',
    '1.000',
    '1e2',
    '-1',
    'NaN',
    '￥',
    '12元',
    '"1,20.00"',
    '100000000',
  ])('拒绝不规范或越界金额 %s', (raw) => {
    expect(() => parseCSV(buildPcCsv([pcRow(raw)]), ctx)).toThrow(
      '第 3 行交易金额',
    );
  });

  it.each(['-0.1', '1.001', '"1,20.00"', '1.01'])(
    '非法退款或超过原额 %s',
    (raw) => {
      expect(() => parseCSV(buildPcCsv([pcRow('1', raw)]), ctx)).toThrow(
        '第 3 行退款金额',
      );
    },
  );

  it('允许数据库最大金额及空退款，不读取过滤行的金额占位符', () => {
    const { transactions } = parseCSV(
      buildPcCsv([
        pcRow('99999999.99', ''),
        pcRow('/', '/').replace('交易成功', '交易关闭'),
        pcRow('/', '/').replace('支出', '收入'),
      ]),
      ctx,
    );
    expect(transactions).toHaveLength(1);
    expect(transactions[0]?.bookkeepingAmount).toBe(99_999_999.99);
  });

  it.each([
    '少列,模拟商品',
    pcRow('1,234.56'),
    pcRow('1', '0', '"未闭合'),
    pcRow('1', '0', '"水杯"坏'),
    pcRow('1').replace('支出', '未知'),
  ])('结构异常不能只导入正常部分或回显原文 %s', (row) => {
    expect(() => parseCSV(buildPcCsv([pcRow('2'), row]), ctx)).toThrow(
      /^第 4 行(?: CSV (?:列数有误，请检查逗号和引号|引号未闭合|引号格式有误)|收支方向或交易状态有误，请检查列顺序)$/,
    );
  });

  it('按表头识别手机账单，拒绝错误的列顺序', () => {
    const text = REAL_CASE_CSV.replace('收/支,金额', '金额,收/支');
    expect(() => parseMobileCSV(text, ctx)).toThrow('表头');
  });

  it('手机端解析跨行商品、千分位退款，拒绝退款歧义及超额', () => {
    const purchase =
      '2026-07-01 11:00:00,购物,模拟商家,/,"水杯,\n""蓝""",支出,"￥1,234.56",余额,交易成功,123,m1,,';
    const refund =
      '2026-07-01 11:10:00,退款,模拟商家,/,退还,收入,"¥1,000.00",余额,退款成功,123_1,m1,,';
    const { transactions } = parseMobileCSV(
      buildMobileCsv([purchase, refund]),
      ctx,
    );
    expect(transactions[0]).toMatchObject({
      expenseDesc: '水杯,\n"蓝"',
      bookkeepingAmount: 234.56,
    });
    for (const raw of ['2w', '1.009', '1,300.00']) {
      expect(() =>
        parseMobileCSV(
          buildMobileCsv([purchase, refund.replace('1,000.00', raw)]),
          ctx,
        ),
      ).toThrow('第 14 行退款金额');
    }
    expect(() =>
      parseMobileCSV(buildMobileCsv([purchase, purchase, refund]), ctx),
    ).toThrow('重复交易号');
    expect(() =>
      parseMobileCSV(buildMobileCsv([refund.replace('123_1', '')]), ctx),
    ).toThrow('缺少原交易号');
  });

  it('微信数字零、带千分位的部分退款，以及非法退款或金额', () => {
    const excel = (amount: number | string, status: string) =>
      buildWechatExcel([
        [
          '2026-01-02 09:00:00',
          '购物',
          '模拟商店',
          '杯子',
          '支出',
          amount,
          '零钱',
          status,
        ],
      ]);
    expect(
      parseWechatExcel(excel(0, '支付成功'), ctx).transactions[0]
        ?.bookkeepingAmount,
    ).toBe(0);
    expect(
      parseWechatExcel(excel('￥2,345.67', '已退款（¥1,000.50）'), ctx)
        .transactions[0]?.bookkeepingAmount,
    ).toBe(1345.17);
    for (const status of [
      '已退款￥2w',
      '已退款（1.005）',
      '已退款(2',
      '已退款￥10.01',
    ]) {
      expect(() => parseWechatExcel(excel(10, status), ctx)).toThrow(
        '第 4 行退款金额',
      );
    }
    expect(() => parseWechatExcel(excel(1, ''), ctx)).toThrow(
      '第 4 行缺少收支方向或当前状态',
    );
    expect(() => parseWechatExcel(excel('oops', '支付成功'), ctx)).toThrow(
      '第 4 行交易金额',
    );
  });
});

describe('文件入口', () => {
  it('忽略 ZIP 隐藏文件，按内层表头识别手机端并保留跨月退款', async () => {
    const zip = new JSZip();
    zip.file('__MACOSX/._隐藏.csv', '不是账单');
    zip.file(
      '账单/明细.CSV',
      buildMobileCsv([
        '2026/1/2 9:31,退款,商户,/,退款,收入,4.60,余额,退款成功,123_1,m1,,',
      ]),
    );
    const result = await parseBillFile(
      new File(
        [await zip.generateAsync({ type: 'arraybuffer' })],
        'renamed.ZIP',
      ),
      ctx,
    );
    expect(result.transactions).toHaveLength(1);
    expect(result.transactions[0]).toMatchObject({
      expenseTime: '2026-01-02 09:31:00',
      transactionAmount: -4.6,
      bookkeepingAmount: -4.6,
    });
  });

  it('压缩包内有多个账单时不能默选第一份', async () => {
    const zip = new JSZip();
    for (const name of ['a.csv', 'b.csv'])
      zip.file(name, buildPcCsv([pcRow('1')]));
    const file = new File(
      [await zip.generateAsync({ type: 'arraybuffer' })],
      'bill.zip',
    );
    await expect(parseBillFile(file, ctx)).rejects.toThrow('一份 CSV');
  });

  it('拒绝损坏的编码、非账单、仅收入以及无效日期', async () => {
    const invalid = new File(
      ['\uFEFF', buildPcCsv([pcRow('1')]), new Uint8Array([255])],
      'bill.csv',
    );
    await expect(parseBillFile(invalid, ctx)).rejects.toThrow('编码');
    await expect(
      parseBillFile(new File(['模拟文件'], 'bill.csv'), ctx),
    ).rejects.toThrow('表头');
    await expect(
      parseBillFile(
        new File(
          [buildPcCsv([pcRow('1').replace('支出', '收入')])],
          'bill.csv',
        ),
        ctx,
      ),
    ).rejects.toThrow('没有可导入');
    await expect(
      parseBillFile(
        new File(
          [buildPcCsv([pcRow('1').replace('01-02', '02-30')])],
          'bill.csv',
        ),
        ctx,
      ),
    ).rejects.toThrow('第 3 行交易时间');
  });

  it('重命名的微信 Excel 仍按规则匹配', async () => {
    const file = new File(
      [
        buildWechatExcel([
          [
            '2026-01-02 09:31:00',
            '购物',
            '商户',
            '车票',
            '支出',
            12.3,
            '零钱',
            '支付成功',
          ],
        ]),
      ],
      'renamed.XLSX',
    );
    const result = await parseBillFile(file, {
      ...ctx,
      wechatRules: [
        {
          keyword: '商户',
          goodsKeyword: '车票',
          transactionTypeKeyword: '',
          expenseTypeId: 'd2',
        },
      ],
    });
    expect(result.transactions[0]).toMatchObject({
      expenseTypeId: 'd2',
      payTypeId: 'p2',
      bookkeepingAmount: 12.3,
    });
  });
});

describe('按支付宝表头检查列宽与退款唯一性', () => {
  const purchase =
    '2026-07-01 11:00:00,购物,模拟商家,/,杯,支出,50,余额,交易成功,123,m1,,';
  const refund =
    '2026-07-01 12:00:00,退款,模拟商家,/,退还,收入,10,余额,退款成功,123_1,m1,,';
  const desktop =
    '123,M1,,2026-01-02 09:31:00,,PC,购物,模拟商店,杯,2000,支出,交易成功,0,1,234.56,,';
  const shifted = purchase.replace('50,余额', '1,234.56,余额');
  const shiftedRefund = refund.replace('10,余额', '1,234.56,余额');
  const file = (...rows: string[]) =>
    parseBillFile(new File([rows.join('\n')], 'bill.csv'), ctx);

  it('文件入口拒绝错列的手机支出、当月退款和跨月退款，不能只保留正常行', async () => {
    await expect(file(MOBILE_HEADER, shifted)).rejects.toThrow('第 2 行');
    for (const wrong of [
      shiftedRefund,
      shiftedRefund.replace('123_1', '999_1'),
    ]) {
      await expect(file(MOBILE_HEADER, purchase, wrong)).rejects.toThrow(
        '第 3 行',
      );
    }
  });

  it('电脑退款中的未引用逗号不能借用末尾空列，即使表头有尾逗号', async () => {
    for (const header of [PC_HEADER, `${PC_HEADER},`]) {
      await expect(file(header, desktop)).rejects.toThrow('第 2 行');
      await expect(file(header, desktop.slice(0, -1))).rejects.toThrow(
        '第 2 行',
      );
      const valid = desktop.replace('1,234.56', '"1,234.56"');
      const result = await file(header, valid);
      expect(result.transactions[0]).toMatchObject({
        successfulRefund: 1234.56,
        bookkeepingAmount: 765.44,
      });
    }
  });

  it('引号已明确数值备注与退款分列，不改写原备注', async () => {
    const result = await file(
      PC_HEADER,
      desktop.replace('1,234.56,,', '1,"234.56",'),
    );
    expect(result.transactions[0]).toMatchObject({
      successfulRefund: 1,
      bookkeepingAmount: 1999,
      remark: '234.56',
    });
  });

  it('无额外尾分隔符时也检查列偏移，状态不能移到交易号列', () => {
    for (const row of [
      shifted.slice(0, -1),
      shiftedRefund.slice(0, -1),
      shifted.replace('1,234.56', '1,23.45').slice(0, -1),
    ]) {
      expect(() => parseMobileCSV(buildMobileCsv([row]), ctx)).toThrow(
        '第 12 行',
      );
    }
  });

  it('表头决定有无资金状态和可选尾分隔符，不能任意增减空列', () => {
    const shortHeader = PC_HEADER.replace(',资金状态', '');
    const short = pcRow('10').replace(',已支付', '');
    const mobile = MOBILE_HEADER.slice(0, -1);
    for (const [header, row] of [
      [shortHeader, short],
      [PC_HEADER, `${short},`],
      [mobile, purchase.slice(0, -1)],
    ] as const) {
      const read = header === mobile ? parseMobileCSV : parseCSV;
      for (const [titles, values] of [
        [header, row],
        [`${header},`, row],
        [`${header},`, `${row},`],
      ]) {
        expect(read(`${titles}\n${values}`, ctx).transactions).toHaveLength(1);
      }
      expect(() => read(`${header}\n${row},`, ctx)).toThrow('第 2 行');
      expect(() => read(`${header},\n${row},,`, ctx)).toThrow('第 2 行');
      expect(() => read(`${header}\n${row.slice(0, -1)}`, ctx)).toThrow(
        '第 2 行',
      );
    }
  });

  it('折叠前拒绝重复退款单，包括同号不同金额、重复跨月退款和关闭交易', async () => {
    for (const duplicate of [
      refund,
      refund.replace('10,余额', '11,余额'),
      refund.replace('123_1', '123_1\t'),
    ]) {
      await expect(
        file(MOBILE_HEADER, purchase, refund, duplicate),
      ).rejects.toThrow('第 4 行退款单号重复');
    }
    await expect(file(MOBILE_HEADER, refund, refund)).rejects.toThrow(
      '第 3 行退款单号重复',
    );
    await expect(
      file(
        MOBILE_HEADER,
        purchase.replace('交易成功', '交易关闭'),
        refund,
        refund,
      ),
    ).rejects.toThrow('第 4 行退款单号重复');
  });

  it('退款单与普通交易同号或无法识别批次时报告原行号', async () => {
    const collision = purchase.replace('123,', '123_1,');
    await expect(
      file(MOBILE_HEADER, purchase, refund, collision),
    ).rejects.toThrow('第 3 行退款单号与交易号冲突');
    for (const id of [
      '123',
      '123_',
      '_1',
      '123__1',
      '123_a b',
      '123_' + 'a'.repeat(97),
    ]) {
      await expect(
        file(MOBILE_HEADER, purchase, refund.replace('123_1', id)),
      ).rejects.toThrow('第 3 行退款');
    }
  });

  it('相同金额的不同退款批次仍累计扣减，允许先退款后原单', async () => {
    const result = await file(
      MOBILE_HEADER,
      refund,
      purchase,
      refund.replace('123_1', '123_2'),
    );
    expect(result.transactions).toHaveLength(1);
    expect(result.transactions[0]).toMatchObject({
      transactionId: '123',
      alipayRefundIds: ['123_1', '123_2'],
      successfulRefund: 20,
      bookkeepingAmount: 30,
    });
  });

  it('跨账单折叠和独立负支出带同一完整退款单号，普通支出不带批次', async () => {
    const id = '123_009223372036854775807';
    const later = refund.replace('123_1', id + '\t').replace('07-01', '08-01');
    const batch = async (...rows: string[]) => {
      const { transactions } = await file(MOBILE_HEADER, ...rows);
      return pickPayloadList(
        'ExpenseCreateReq',
        transactions.map((row) => ({
          ...row,
          refundAmount: row.successfulRefund,
        })),
      );
    };
    expect(await batch(purchase, later)).toMatchObject([
      {
        transactionId: '123',
        alipayRefundIds: [id],
        refundAmount: 10,
        bookkeepingAmount: 40,
      },
    ]);
    expect(await batch(later)).toMatchObject([
      {
        transactionId: id,
        alipayRefundIds: [id],
        refundAmount: 0,
        bookkeepingAmount: -10,
      },
    ]);
    expect((await batch(purchase))[0]).not.toHaveProperty('alipayRefundIds');
    expect(
      (await batch(purchase, later.replace('10,余额', '0,余额')))[0],
    ).not.toHaveProperty('alipayRefundIds');
  });
});

describe('支付宝电脑端服务费、退款和数字备注的列边界', () => {
  const row = (tail: string) =>
    `123,M1,,2026-01-02 09:31:00,,PC,购物,模拟商店,杯,2000,支出,交易成功,${tail}`;
  const read = (header: string, tail: string) =>
    parseCSV(`${header}\n${row(tail)}`, ctx).transactions[0];

  it.each([PC_HEADER, `${PC_HEADER},`])(
    '服务费不能借用退款列，含引号时按原值解析 %s',
    (header) => {
      for (const tail of [
        '1,234.56,0,,',
        '1,234.56,0,',
        '￥2,000,10.00,,',
        '1,234.56,10,订单备注,',
      ]) {
        expect(() => read(header, tail)).toThrow('第 2 行');
      }
      expect(read(header, '"1,234.56",0,,')).toMatchObject({
        serviceFee: 1234.56,
        successfulRefund: 0,
        bookkeepingAmount: 2000,
      });
      expect(read(header, '"1,234.56","1,000.50",123,已支付')).toMatchObject({
        serviceFee: 1234.56,
        successfulRefund: 1000.5,
        remark: '123',
        fundStatus: '已支付',
        bookkeepingAmount: 999.5,
      });
    },
  );

  it.each([
    ['0,0,123,已支出', 0, 0, '123'],
    ['1,234.56,0,已支付', 1, 234.56, '0'],
    ['1,234,567,已支出', 1, 234, '567'],
    ['12,123,456.78,已支付', 12, 123, '456.78'],
    ['1,2,345.67,已支出', 1, 2, '345.67'],
  ] as const)(
    '资金状态明确时完整保留相邻数字 %s',
    (tail, serviceFee, successfulRefund, remark) => {
      for (const [header, end] of [
        [PC_HEADER, ''],
        [`${PC_HEADER},`, ''],
        [`${PC_HEADER},`, ','],
      ] as const) {
        expect(read(header, tail + end)).toMatchObject({
          serviceFee,
          successfulRefund,
          remark,
          fundStatus: tail.split(',').at(-1),
        });
      }
    },
  );

  it('资金状态为空时，结合引号、候选退款字段及金额边界判断', () => {
    for (const end of ['', ',']) {
      const header = PC_HEADER + end;
      expect(read(header, `1,234.56,非金额备注,${end}`)).toMatchObject({
        serviceFee: 1,
        successfulRefund: 234.56,
        remark: '非金额备注',
      });
      expect(read(header, `1,"234.56",0,${end}`)).toMatchObject({
        serviceFee: 1,
        successfulRefund: 234.56,
        remark: '0',
      });
      expect(read(header, `0,0,123,${end}`)).toMatchObject({
        serviceFee: 0,
        successfulRefund: 0,
        remark: '123',
      });
      expect(read(header, `0,12.30,123,${end}`)).toMatchObject({
        serviceFee: 0,
        successfulRefund: 12.3,
        remark: '123',
      });
      expect(() => read(header, `1,234.56,0,${end}`)).toThrow('第 2 行服务费');
      expect(() => read(header, `0,1,234.56,${end}`)).toThrow(
        '第 2 行退款金额',
      );
    }
  });
});
