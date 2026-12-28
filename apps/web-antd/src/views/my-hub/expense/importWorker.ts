import type { ParseContext, ParseResult } from './importParser';

import { BillImportError } from './importCsv';
import { parseBillFile } from './importFile';

export type BillJob = { context: ParseContext; file: File };
export type BillReply = { error: string } | { result: ParseResult };

// 文件、字典和规则都只在浏览器内使用。只传回可展示的本地错误。
globalThis.onmessage = async ({ data }: MessageEvent<BillJob>) => {
  let reply: BillReply;
  try {
    reply = { result: await parseBillFile(data.file, data.context) };
  } catch (error) {
    reply = {
      error:
        error instanceof BillImportError
          ? error.message
          : '无法读取账单，请检查文件格式',
    };
  }
  globalThis.postMessage(reply);
};
