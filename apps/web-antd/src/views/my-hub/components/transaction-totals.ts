// 图例以名称区分系列，同名分类的金额需要全部计入。
export function totalsByType(details: { amount: number; typeName: string }[]) {
  const totals = new Map<string, number>();
  for (const { amount, typeName } of details) {
    totals.set(typeName, (totals.get(typeName) ?? 0) + amount);
  }
  return totals;
}
