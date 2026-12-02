import * as XLSX from 'xlsx';

import { PROGRESS_STATUS } from '#/api/core/progress-status';

const META_SHEET = '_Meta';
function headersFor(book: boolean) {
  return [
    'douban_subject_id',
    'title',
    ...(book ? ['author', 'publication'] : ['type', 'director']),
    'url',
    'status',
    'marked_date',
    'rating',
    'remark',
  ];
}
const TYPES = new Set(['animation', 'documentary', 'movie', 'other', 'series']);
const STATUSES = new Set<string>([
  PROGRESS_STATUS.COMPLETED,
  PROGRESS_STATUS.IN_PROGRESS,
  PROGRESS_STATUS.NOT_STARTED,
  PROGRESS_STATUS.ON_HOLD,
]);

function isStatus(value: string): value is (typeof PROGRESS_STATUS)[keyof typeof PROGRESS_STATUS] {
  return STATUSES.has(value);
}

export interface ImportIssue {
  message: string;
  rowNumber: number;
}

function text(value: unknown): string {
  return value === undefined || value === null ? '' : String(value).trim();
}

function parseDate(value: unknown, date1904: boolean): string | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  let result = text(value);
  if (typeof value === 'number') {
    const date = XLSX.SSF.parse_date_code(value, { date1904 });
    if (date) result = `${date.y}-${String(date.m).padStart(2, '0')}-${String(date.d).padStart(2, '0')}`;
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(result)) {
    const instant = new Date(result + 'T00:00:00Z');
    if (!Number.isNaN(instant.getTime()) && instant.toISOString().slice(0, 10) === result) return result;
  }
  throw new Error('marked_date 必须是 Excel 日期或 YYYY-MM-DD');
}

function canonicalDoubanUrl(value: unknown, subjectId: string, book: boolean): string {
  const match = text(value).match(/^https?:\/\/(book|movie)\.douban\.com\/subject\/(\d+)\/?(?:[?#].*)?$/);
  const media = book ? 'book' : 'movie';
  if (!match || match[1] !== media) throw new Error(book ? 'url 必须是豆瓣图书条目地址' : 'url 必须是豆瓣电影条目地址');
  if (match[2] !== subjectId) throw new Error('url 与 douban_subject_id 不一致');
  return `https://${media}.douban.com/subject/${subjectId}/`;
}

function readMeta(workbook: XLSX.WorkBook): Map<string, string> {
  const sheet = workbook.Sheets[META_SHEET];
  if (!sheet) throw new Error(`缺少 ${META_SHEET} 工作表`);
  const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    defval: '',
    header: 1,
    raw: true,
  });
  const meta = new Map<string, string>();
  for (const row of rows) {
    const key = text(row[0]);
    if (key && key !== 'key') meta.set(key, text(row[1]));
  }
  return meta;
}

export function parseDoubanWorkbook(
  arrayBuffer: ArrayBuffer,
  kind: 'read' | 'movie' = 'movie',
) {
  const book = kind === 'read';
  const sheetName = book ? 'Books' : 'Movies';
  const headers = headersFor(book);
  // 保持 Excel 日期为序列值，避免 Date 在不同时区出现前一天/后一天的偏移。
  const workbook = XLSX.read(arrayBuffer);
  const meta = readMeta(workbook);
  const sheet = workbook.Sheets[sheetName];
  if (!sheet) throw new Error(`缺少 ${sheetName} 工作表`);

  const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    defval: '',
    header: 1,
    raw: true,
  });
  if (rows.length === 0) throw new Error(`${sheetName} 工作表为空`);
  const actualHeaders = rows[0]?.map((value) => text(value)) ?? [];
  if (
    actualHeaders.length !== headers.length ||
    headers.some((header, index) => actualHeaders[index] !== header)
  ) {
    throw new Error(`${sheetName} 列必须依次为：${headers.join(', ')}`);
  }

  const records = [];
  const issues: ImportIssue[] = [];
  let total = 0;
  for (let index = 1; index < rows.length; index++) {
    const row = rows[index] ?? [];
    if (row.every((cell) => text(cell) === '')) continue;
    total++;
    const rowNumber = index + 1;
    try {
      const doubanSubjectId = text(row[0]);
      const title = String(row[1] ?? '');
      const type = text(row[2]);
      const status = text(row[5]);
      const ratingText = text(row[7]);
      if (!/^\d+$/.test(doubanSubjectId))
        throw new Error('douban_subject_id 必须为数字');
      if (!title.trim()) throw new Error('title 不能为空');
      if (!book && !TYPES.has(type)) throw new Error('type 不在允许范围内');
      if (!isStatus(status) || (book && status === PROGRESS_STATUS.ON_HOLD))
        throw new Error('status 不在允许范围内');
      let rating: number | undefined;
      if (ratingText) {
        rating = Number(ratingText);
        if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
          throw new Error('rating 必须为 1-5 的整数');
        }
      }
      records.push({
        rowNumber,
        doubanSubjectId,
        title,
        ...(book
          ? { author: text(row[2]) || undefined, publication: text(row[3]) || undefined }
          : { type, director: text(row[3]) || undefined }),
        url: canonicalDoubanUrl(row[4], doubanSubjectId, book),
        status,
        markedDate: parseDate(row[6], !!workbook.Workbook?.WBProps?.date1904),
        rating,
        remark: text(row[8]) || undefined,
      });
    } catch (error) {
      issues.push({
        rowNumber,
        message: error instanceof Error ? error.message : '记录格式不正确',
      });
    }
  }

  return {
    total,
    issues,
    request: {
      format: meta.get('format') ?? '',
      version: Number(meta.get('version')),
      source: meta.get('source') ?? '',
      doubanUserId: meta.get('douban_user_id') ?? '',
      records,
    },
  };
}
