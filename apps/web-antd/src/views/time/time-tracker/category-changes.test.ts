import { describe, expect, it } from 'vitest';

import { categoryChanges } from './category-changes';

describe('时迹分类编辑', () => {
  const previous = {
    color: '#427bea',
    description: '描述',
    inheritParent: true,
    isTrackTime: 1,
    name: '跑步',
    parentId: '9223372036854775806',
    sortOrder: 10,
  };

  it('只提交变更值，保留零值和显式清空', () => {
    expect(
      categoryChanges(
        { ...previous, description: '', isTrackTime: 0, sortOrder: 0 },
        previous,
      ),
    ).toEqual({ description: null, isTrackTime: 0, sortOrder: 0 });
  });

  it('可以从继承父级切换到根分类', () => {
    expect(
      categoryChanges(
        { ...previous, inheritParent: false, parentId: '' },
        previous,
      ),
    ).toEqual({ inheritParent: false, parentId: null });
  });
});
