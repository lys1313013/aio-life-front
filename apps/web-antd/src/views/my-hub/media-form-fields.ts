import type { VbenFormSchema } from '#/adapter/form';

import { PROGRESS_STATUS } from '#/api/core/progress-status';

export function mediaFormFields(
  typeOptions: { label: string; value: number }[],
  statusOptions: { label: string; value: string }[],
): VbenFormSchema[] {
  return [
    {
      component: 'Select',
      fieldName: 'type',
      label: '类型',
      componentProps: {
        options: typeOptions,
      },
      rules: 'required',
      defaultValue: 1,
    },
    {
      component: 'Select',
      fieldName: 'status',
      label: '状态',
      componentProps: {
        options: statusOptions,
      },
      defaultValue: PROGRESS_STATUS.NOT_STARTED,
    },
    {
      component: 'Input',
      fieldName: 'url',
      label: '链接 (支持豆瓣一键解析)',
      formItemClass: 'app-form-full',
      dependencies: {
        show: () => false,
        triggerFields: ['url'],
      },
    },
  ];
}
