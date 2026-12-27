import { expect, it } from 'vitest';

import { totalsByType } from './transaction-totals';

it('月度和年度汇总均计入同名不同 ID 的分类', () => {
  const january = [
    { amount: 30, id: '1', typeName: '餐饮' },
    { amount: 70, id: '2', typeName: '餐饮' },
    { amount: 25, id: '3', typeName: '交通' },
  ];
  const february = [{ amount: 10, id: '2', typeName: '餐饮' }];
  expect(totalsByType(january).get('餐饮')).toBe(100);
  expect(totalsByType(february).get('餐饮')).toBe(10);
  const year = totalsByType([...january, ...february]);
  expect(year.get('餐饮')).toBe(110);
  expect(year.get('交通')).toBe(25);
  expect(totalsByType([]).size).toBe(0);
});
