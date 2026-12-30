export const statusColors: Record<string, string> = {
  PENDING: 'orange',
  PROCESSING: 'blue',
  RESOLVED: 'green',
  CLOSED: 'default',
  REJECTED: 'red',
};

export const statusLabels: Record<string, string> = {
  PENDING: '待处理',
  PROCESSING: '处理中',
  RESOLVED: '已解决',
  CLOSED: '已关闭',
  REJECTED: '已驳回',
};

export const typeLabels: Record<string, string> = {
  BUG: '缺陷',
  SUGGESTION: '建议',
  QUESTION: '咨询',
  OTHER: '其他',
};

export const typeColors: Record<string, string> = {
  BUG: 'red',
  SUGGESTION: 'cyan',
  QUESTION: 'blue',
  OTHER: 'default',
};

function options(labels: Record<string, string>) {
  return Object.entries(labels).map(([value, label]) => ({ value, label }));
}
export const statusOptions = [
  { label: '全部', value: '' },
  ...options(statusLabels),
];
export const typeOptions = options(typeLabels);
