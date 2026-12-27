import type { ExerciseType } from '#/api/core/exerciseRecord';

import { ref } from 'vue';

import { getExerciseTypes } from '#/api/core/exerciseRecord';

import { exerciseOptions } from './exercise-minutes';

export function exercisePath(types: ExerciseType[], id?: string) {
  const type = types.find((item) => item.id === id);
  if (!type) return '';
  const parent =
    type.parentId && types.find((item) => item.id === type.parentId);
  return parent ? `${parent.dictLabel} / ${type.dictLabel}` : type.dictLabel;
}

export function exerciseDirectory(types: ExerciseType[], history = false) {
  const roots = types.filter(
    (item) => !item.parentId && (history || item.isEnabled !== 0),
  );
  const children = new Map(
    roots.map((item) => [item.id, [] as ExerciseType[]]),
  );
  for (const item of types) {
    if (item.parentId && (history || item.isEnabled !== 0)) {
      children.get(item.parentId)?.push(item);
    }
  }
  return roots
    .map((parent) => ({ parent, items: children.get(parent.id)! }))
    .filter(({ items }) => items.length > 0);
}

export function exerciseShortcuts(items: ExerciseType[]) {
  const ranked = (key: 'frequentRank' | 'recentRank') =>
    items
      .filter((item) => item[key] != null && item.isEnabled !== 0)
      .sort((a, b) => a[key]! - b[key]!);
  const recent = ranked('recentRank').slice(0, 4);
  const frequent = ranked('frequentRank')
    .filter((item) => !recent.includes(item))
    .slice(0, 4);
  return [
    { label: '最近', items: recent },
    { label: '常用', items: frequent },
  ].filter((row) => row.items.length);
}

export function matchesExercise(
  type: ExerciseType,
  parent: string,
  query: string,
) {
  const aliases = exerciseOptions(type.extraData)?.aliases;
  const fields = [
    parent,
    type.dictLabel,
    ...(Array.isArray(aliases) ? aliases : []),
  ];
  const text = fields.join(' ').toLowerCase();
  return query
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .every((part) => text.includes(part));
}

/** 每个录入或列表实例单独加载，不跨账号或弹窗共享个人使用顺序。 */
export function useExerciseTypes() {
  const types = ref<ExerciseType[]>([]);
  const loading = ref(false);
  const failed = ref(false);
  let request: Promise<void> | undefined;
  function load(refresh = false) {
    if (!request || (refresh && !loading.value)) {
      loading.value = true;
      failed.value = false;
      request = getExerciseTypes()
        .then((items) => {
          types.value = items;
        })
        .catch(() => {
          failed.value = true;
          request = undefined;
        })
        .finally(() => {
          loading.value = false;
        });
    }
    return request;
  }
  return { types, loading, failed, load };
}
