import { describe, expect, it } from 'vitest';

import { dictionaryPatch } from './dictionary-patch';

describe('字典局部更新', () => {
  it('只发送编辑过的字段，保留零值并显式清空可空文本', () => {
    expect(
      dictionaryPatch(
        { color: 'red', icon: 'run', isEnabled: 1, remark: '旧备注' },
        { color: 'red', icon: '', isEnabled: 0, remark: '' },
        ['color', 'icon', 'isEnabled', 'remark'],
      ),
    ).toEqual({ icon: null, isEnabled: 0, remark: null });
  });
});
