import type { ApiRequests } from '#/api/payload';

import { pickPayload } from '#/api/payload';
import { requestClient } from '#/api/request';

export interface BankOption {
  id: string;
  name: string;
  code: string;
  isEnabled: number;
}
export interface CardTag {
  id: string;
  name: string;
  color: null | string;
  isEnabled: number;
}
export interface BankCard {
  id: string;
  bankId: null | string;
  customBankName: null | string;
  bankName: string;
  bankCode: string;
  cardName: null | string;
  alias: null | string;
  cardType: 'credit' | 'debit';
  cardNoFirst4: null | string;
  cardNoLast4: null | string;
  branchName: null | string;
  status: 'closed' | 'frozen' | 'lost' | 'normal';
  openedDate: null | string;
  expiryMonth: null | string;
  creditLimit: null | number | string;
  balance: null | string;
  statementDay: null | number;
  repaymentDay: null | number;
  coverTemplateId?: null | string;
  coverTemplateFileId?: null | string;
  coverTemplatePublicUrl?: null | string;
  coverTemplateName?: null | string;
  coverColor: null | string;
  coverSourceUrl: null | string;
  sortOrder: number;
  remark: null | string;
  tags: CardTag[];
  coverFileIds: string[];
}
export type BankCardInput = Omit<
  BankCard,
  | 'bankCode'
  | 'bankName'
  | 'cardNoFirst4'
  | 'cardNoLast4'
  | 'coverTemplateFileId'
  | 'coverTemplateName'
  | 'coverTemplatePublicUrl'
  | 'id'
  | 'tags'
> & { cardNo?: string; tagIds: string[] };
export const listCards = () => requestClient.get<BankCard[]>('/bank-cards');
export const listBanks = () =>
  requestClient.get<BankOption[]>('/bank-cards/banks');
export const listTags = () => requestClient.get<CardTag[]>('/bank-cards/tags');
export const saveCard = (
  ...[data, id]:
    | [ApiRequests['BankCardReq']]
    | [ApiRequests['BankCardUpdateReq'], string?]
) =>
  id
    ? requestClient.put<BankCard>(
        `/bank-cards/${id}`,
        pickPayload('BankCardUpdateReq', data),
      )
    : requestClient.post<BankCard>(
        '/bank-cards',
        pickPayload('BankCardReq', data),
      );
export const deleteCard = (id: string) =>
  requestClient.delete(`/bank-cards/${id}`);
export const revealNumber = (id: string) =>
  requestClient.post<string>(`/bank-cards/${id}/number`);
export const saveTag = (
  ...[data, id]:
    | [ApiRequests['BankCardTagReq'], string?]
    | [ApiRequests['BankCardTagUpdateReq'], string]
) =>
  id
    ? requestClient.put<CardTag>(
        `/bank-cards/tags/${id}`,
        pickPayload('BankCardTagUpdateReq', data),
      )
    : requestClient.post<CardTag>(
        '/bank-cards/tags',
        pickPayload('BankCardTagReq', data),
      );
export const deleteTag = (id: string) =>
  requestClient.delete(`/bank-cards/tags/${id}`);
export const uploadCover = (file: File) =>
  requestClient.upload<{ id: string }>('/file/upload', {
    file,
    bizType: 'bank_card_face',
  });
