import type {
  ApiRequests,
  UserDictDataVO,
  WechatBillRuleVO,
} from '#/api/payload';

import { pickPayload } from '#/api/payload';
import { requestClient } from '#/api/request';

const path = '/system/wechat-bill-rules';
function readRule({
  id,
  keyword,
  goodsKeyword,
  transactionTypeKeyword,
  expenseTypeId,
}: WechatBillRuleVO) {
  if (
    typeof id !== 'string' ||
    !id ||
    typeof keyword !== 'string' ||
    typeof goodsKeyword !== 'string' ||
    typeof transactionTypeKeyword !== 'string' ||
    !(keyword.trim() || goodsKeyword.trim() || transactionTypeKeyword.trim()) ||
    typeof expenseTypeId !== 'string' ||
    !expenseTypeId
  )
    throw new Error('微信账单分类规则异常');
  return { id, keyword, goodsKeyword, transactionTypeKeyword, expenseTypeId };
}
export type Rule = ReturnType<typeof readRule>;

export async function getImportRules() {
  const rows = await requestClient.get<WechatBillRuleVO[]>(
    '/bill-import/wechat-rules',
  );
  return rows.map((row) => readRule(row));
}

export async function getRuleSettings() {
  const [rows, types] = await Promise.all([
    requestClient.get<WechatBillRuleVO[]>(path),
    requestClient.get<UserDictDataVO[]>(`${path}/expense-types`),
  ]);
  return {
    rules: rows.map((row) => readRule(row)),
    types: types.map(({ id, dictLabel, isEnabled }) => {
      if (typeof id !== 'string' || !id || !dictLabel)
        throw new Error('公共支出类型异常');
      return { value: id, label: dictLabel, disabled: isEnabled === 0 };
    }),
  };
}

export async function saveRule(
  ...[data, id]:
    | [ApiRequests['WechatBillRuleSaveReq'], string?]
    | [ApiRequests['WechatBillRuleUpdateReq'], string]
) {
  const body = pickPayload(
    id ? 'WechatBillRuleUpdateReq' : 'WechatBillRuleSaveReq',
    data,
  );
  return readRule(
    id
      ? await requestClient.put<WechatBillRuleVO>(`${path}/${id}`, body)
      : await requestClient.post<WechatBillRuleVO>(path, body),
  );
}

export async function deleteRule(id: string) {
  return requestClient.delete<void>(`${path}/${id}`);
}
