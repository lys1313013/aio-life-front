export const wardrobeStatuses = [
  { label: '使用中', value: '1' },
  { label: '吃灰中', value: '4' },
  { label: '已损坏', value: '2' },
  { label: '已送人', value: '3' },
];

export function wardrobeStatusLabel(status: string) {
  return wardrobeStatuses.find((item) => item.value === status)?.label;
}
