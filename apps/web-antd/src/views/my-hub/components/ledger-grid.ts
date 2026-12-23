/** 表格列对应后端的固定排序项，金额与日期共用收支查询契约。 */
const sortFields: Record<string, string> = {
  bookkeepingAmount: 'AMOUNT',
  counterparty: 'COUNTERPARTY',
  expenseDesc: 'DESCRIPTION',
  expenseTime: 'DATE',
  expenseTypeId: 'TYPE',
  grossAmount: 'AMOUNT',
  incomeDate: 'DATE',
  incomeTypeId: 'TYPE',
  merchantOrderNo: 'MERCHANT_ORDER',
  payTypeId: 'PAY_TYPE',
  remark: 'REMARK',
  transactionAmount: 'TRANSACTION_AMOUNT',
  transactionId: 'TRANSACTION_ID',
  transactionStatus: 'TRANSACTION_STATUS',
  updateTime: 'UPDATED',
};

export function ledgerOrder(sort?: { field: string; order: string }) {
  const field = sort && sortFields[sort.field];
  return field && sort.order
    ? `${field}_${sort.order.toUpperCase()}`
    : 'DATE_DESC';
}

/** 快速切换筛选时，旧查询也只向表格交付最新一批明细和合计。 */
export function latestLedgerQuery<T>() {
  let latest: Promise<T>;
  return (load: () => Promise<T>) => {
    const request: Promise<T> = load().then(
      (page) => (request === latest ? page : latest),
      (error) => {
        if (request === latest) throw error;
        return latest;
      },
    );
    latest = request;
    return request;
  };
}

/** VXE 越界时只修正页码，筛选内最后几笔被移除后还需取得有效页的内容。 */
export async function loadLedgerPage<
  T extends { items: unknown[]; total: null | number },
>(
  page: number,
  pageSize: number,
  load: (current: number) => Promise<T>,
): Promise<T> {
  let result = await load(page);
  while (
    result.items.length === 0 &&
    result.total != null &&
    result.total > 0
  ) {
    const last = Math.ceil(result.total / pageSize);
    if (last >= page) break;
    page = last;
    result = await load(page);
  }
  return result;
}
