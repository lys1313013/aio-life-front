/** 以首条记录及长度标识区块。筛选、重排或追加导致分组变化时，重新测量。 */
export function cardBlocks<T extends { id: string }>(items: T[], size = 8) {
  const blocks: { key: string; rows: T[]; start: number }[] = [];
  for (let start = 0; start < items.length; start += size) {
    const rows = items.slice(start, start + size);
    blocks.push({ key: `${start}:${rows[0]!.id}:${rows.length}`, rows, start });
  }
  return blocks;
}
