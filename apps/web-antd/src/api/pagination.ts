/** 公共分页上限；需要完整列表的选择器与看板逐页读取，不能用超大 pageSize。 */
export const MAX_PAGE_SIZE = 200;

export interface PageResult<T> {
  items: T[];
  total: null | number;
}

/** 未知总数时读到空页，去重后按实际条数判断。游标和短页结束的专用接口自行处理。 */
export function hasMorePageItems(result: PageResult<unknown>, count: number) {
  return (
    result.items.length > 0 && (result.total === null || count < result.total)
  );
}

export async function fetchAllPages<T>(
  fetchPage: (params: {
    page: number;
    pageSize: number;
  }) => Promise<PageResult<T>>,
): Promise<T[]> {
  const items: T[] = [];
  for (let page = 1; ; page += 1) {
    const result = await fetchPage({ page, pageSize: MAX_PAGE_SIZE });
    items.push(...result.items);
    if (!hasMorePageItems(result, items.length)) return items;
  }
}
