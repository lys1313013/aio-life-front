import { describe, expect, it } from 'vitest';

import {
  changedFields,
  minimalRequestPayload,
  pickPayload,
  pickPayloadList,
  pickQuery,
} from './payload';

describe('最小请求契约', () => {
  it('局部更新按规范化快照比较，保留清空、零值和数组顺序', () => {
    const original = { a: 1, b: true, c: '文字', d: ['1'], e: [{ x: 1, y: 2 }], f: ['1', '2'] };
    expect(
      changedFields<Record<string, unknown>>(original, {
        a: 0, b: false, c: null, d: [], e: [{ y: 2, x: 1 }], f: ['2', '1'], g: undefined,
      }),
    ).toEqual({ a: 0, b: false, c: null, d: [], f: ['2', '1'] });
    expect(pickPayload('TimeRecordUpdateReq', { exercises: [null] })).toEqual({ exercises: [null] });
  });

  it('新增支出保留关联设备及嵌套创建字段，剔除设备归属和审计信息', () => {
    const id = '9223372036854775806';
    expect(
      minimalRequestPayload('/expense', 'POST', {
        bookkeepingAmount: 0,
        deviceId: id,
        deviceName: '只读名称',
      }),
    ).toEqual({ bookkeepingAmount: 0, deviceId: id });
    expect(
      minimalRequestPayload('/expense', 'POST', {
        bookkeepingAmount: 100,
        newDevice: {
          name: '耳机',
          purchasePrice: 100,
          id,
          userId: 'other',
          createTime: '2026-01-01',
        },
      }),
    ).toEqual({
      bookkeepingAmount: 100,
      newDevice: { name: '耳机', purchasePrice: 100 },
    });
  });
  it('时迹明细保留已有字符串 ID，新增项无 ID，剔除归属和审计字段', () => {
    const exercises = [
      {
        id: '9223372036854775001',
        exerciseTypeId: '9223372036854775002',
        exerciseCount: 0,
        description: null,
        userId: 'other',
        timeRecordId: 'other-time',
        createTime: '2000-01-01',
      },
      { exerciseTypeId: '77', exerciseCount: 20 },
    ];
    const before = structuredClone(exercises);
    const exerciseVersion = 'version-at-open';
    expect(pickPayload('TimeRecordUpdateReq', { exercises: [], exerciseVersion })).toEqual({
      exercises: [],
      exerciseVersion,
    });
    expect(pickPayload('TimeRecordSaveReq', { exercises, exerciseVersion })).toEqual({
      exercises: [
        {
          id: '9223372036854775001',
          exerciseTypeId: '9223372036854775002',
          exerciseCount: 0,
          description: null,
        },
        { exerciseTypeId: '77', exerciseCount: 20 },
      ],
    });
    expect(exercises).toEqual(before);
  });

  it('订阅新增与取消固定保留开关值，排除派生状态', () => {
    const id = '9007199254740993';
    expect(
      minimalRequestPayload('/membership', 'POST', {
        id,
        name: '家庭云盘',
        expiryDate: '2027-01-01',
        isPinned: 1,
      }),
    ).toEqual({ name: '家庭云盘', expiryDate: '2027-01-01', isPinned: 1 });
    expect(
      minimalRequestPayload('/membership', 'PUT', {
        id,
        isPinned: 0,
        status: 'active',
      }),
    ).toEqual({ id, isPinned: 0 });
  });

  it('会员平台关联保留字符串 ID 和解除语义，去除只读平台信息', () => {
    const id = '9007199254740993';
    for (const providerId of [id, null]) {
      expect(
        pickPayload('MembershipReq', {
          id,
          providerId,
          providerName: '腾讯视频',
          providerIconKey: 'tencent_video',
          providerIconColor: '#049BFF',
          providerIdProvided: true,
        }),
      ).toEqual({ id, providerId });
    }
    expect(pickPayload('MembershipReq', { id, providerId: undefined })).toEqual(
      { id },
    );
    expect(
      minimalRequestPayload(`/system/membership-providers/${id}`, 'PUT', {
        name: '腾讯视频',
        code: 'tencent_video',
        category: 'video',
        iconKey: null,
        iconColor: null,
        sortOrder: 0,
        isEnabled: 0,
        id,
        createUser: '1',
      }),
    ).toEqual({
      name: '腾讯视频',
      category: 'video',
      iconKey: null,
      sortOrder: 0,
      isEnabled: 0,
    });
  });

  it('卡片移动保留长 ID 和前后位置，移除归属与卡号', () => {
    for (const path of [
      '/bank-cards/order',
      '/system/bank-card-covers/order',
    ]) {
      expect(
        minimalRequestPayload(path, 'PUT', {
          id: '9007199254740993',
          targetId: '9007199254740994',
          after: false,
          userId: '1',
          cardNo: 'secret',
        }),
      ).toEqual({
        id: '9007199254740993',
        targetId: '9007199254740994',
        after: false,
      });
    }
  });

  it('首页固定保留取消值与长 ID，排序不允许回传归属或派生字段', () => {
    const ids = ['9007199254740993', '9223372036854775806'];
    for (const path of ['/goals', '/anniversaryRecords']) {
      expect(
        minimalRequestPayload(`${path}/${ids[0]}/pin`, 'PUT', {
          isPinned: 0,
          pinnedSortOrder: -99,
          userId: 'other',
        }),
      ).toEqual({ isPinned: 0 });
      expect(
        minimalRequestPayload(`${path}/pinned-order`, 'PUT', {
          ids,
          userId: 'other',
          isDeleted: 1,
        }),
      ).toEqual({ ids });
      expect(pickQuery(path, { isPinned: 1, userId: 'other' })).toEqual({
        isPinned: 1,
      });
      expect(
        minimalRequestPayload(path, 'PUT', {
          id: ids[0],
          isPinned: 0,
          pinnedSortOrder: -99,
          userId: 'other',
        }),
      ).toEqual({ id: ids[0], isPinned: 0 });
    }
  });

  it('首页阅读和观影保留服务端状态排序条件', () => {
    for (const path of ['/read-record/page', '/movie/page']) {
      const query = {
        page: 2,
        pageSize: 20,
        statuses: ['not_started', 'in_progress'],
        inProgressFirst: true,
      };
      expect(pickQuery(path, { ...query, userId: 'other' })).toEqual(query);
    }
  });

  it('创建移除 ID 与审计字段，更新由 URL 指定 ID', () => {
    const record = {
      id: '9007199254740993',
      title: '任务',
      userId: '22',
      isDeleted: 1,
      unCompletedCount: 9,
    };
    expect(pickPayload('TaskCreateReq', record)).toEqual({ title: '任务' });
    expect(
      minimalRequestPayload('/tasks/9007199254740993', 'PUT', record),
    ).toEqual({ title: '任务' });
    expect(record.id).toBe('9007199254740993');
  });

  it('步骤只带 ID、名称和完成值，数组次序决定顺序', () => {
    expect(
      pickPayloadList('TaskStepReq', [
        {
          id: '9007199254740993',
          taskId: '2',
          sortOrder: 0,
          title: '步骤',
          isCompleted: 0,
          userId: '11',
        },
      ]),
    ).toEqual([{ id: '9007199254740993', title: '步骤', isCompleted: 0 }]);
  });

  it('嵌套记录剔除归属和派生值', () => {
    expect(
      pickPayload('TimeRecordSaveReq', {
        date: '2026-10-01',
        durationMinutes: 60,
        exercises: [
          {
            id: '3',
            exerciseTypeId: '4',
            exerciseCount: 0,
            userId: '11',
            exerciseName: '运动',
          },
        ],
      }),
    ).toEqual({
      date: '2026-10-01',
      exercises: [{ id: '3', exerciseTypeId: '4', exerciseCount: 0 }],
    });
    expect(
      pickPayload('ThoughtUpdateReq', { remark: '', events: [], userId: '11' }),
    ).toEqual({ remark: '' });
  });

  it('附件与父级保留 null、空列表和未传字段的区别', () => {
    expect(
      pickPayload('HonorRecordUpdateReq', {
        id: '1',
        fileIds: null,
        files: [{ id: '2' }],
      }),
    ).toEqual({ id: '1', fileIds: null });
    expect(
      pickPayload('HonorRecordUpdateReq', { id: '1', fileIds: [] }),
    ).toEqual({ id: '1', fileIds: [] });
    expect(
      pickPayload('TimeTrackerCategoryUpdateReq', { id: '1', parentId: null }),
    ).toEqual({ id: '1', parentId: null });
    expect(
      pickPayload('TimeTrackerCategoryUpdateReq', {
        id: '1',
        parentId: undefined,
      }),
    ).toEqual({ id: '1' });
  });

  it('银行卡附件、标签和小数保留原值', () => {
    expect(
      pickPayload('BankCardReq', {
        id: '1',
        cardName: '储蓄卡',
        creditLimit: '100.50',
        coverFileIds: [],
        tagIds: ['9007199254740993'],
        coverUrl: 'readonly',
        userId: '11',
      }),
    ).toEqual({
      cardName: '储蓄卡',
      creditLimit: '100.50',
      coverFileIds: [],
      tagIds: ['9007199254740993'],
    });
  });

  it('精确路径优先，分页筛选保留 false 与零', () => {
    expect(
      pickQuery('/relationships/persons/search', {
        keyword: '人',
        userId: '11',
      }),
    ).toEqual({ keyword: '人' });
    expect(
      pickQuery('/movie/page', {
        page: 0,
        pageSize: 20,
        inProgressFirst: false,
        userId: '11',
      }),
    ).toEqual({ page: 0, pageSize: 20, inProgressFirst: false });
  });

  it('保留 MCP 工具动态参数', () => {
    const tool = {
      name: 'business_tool',
      arguments: { userDefined: { value: 0 } },
      ignored: 1,
    };
    expect(pickPayload('ToolCallRequest', tool)).toEqual({
      name: tool.name,
      arguments: tool.arguments,
    });
  });
});
