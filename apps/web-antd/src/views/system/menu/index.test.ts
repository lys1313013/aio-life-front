import type { SysMenuAdminItem } from '#/api/core/menu';

import { flushPromises, shallowMount } from '@vue/test-utils';

import {
  Input,
  Checkbox,
  message,
  Popconfirm,
  Select,
  Table,
  Tree,
} from 'ant-design-vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AppModal } from '#/components/app-modal';

import MenuPage from './index.vue';

const api = vi.hoisted(() => ({
  getMenuAdminTreeApi: vi.fn(),
  getMenuRoleOptionsApi: vi.fn(async () => []),
  createMenuApi: vi.fn(),
  updateMenuApi: vi.fn(),
  updateMenuVisibleClientsApi: vi.fn(),
  updateMenuSortApi: vi.fn(),
  deleteMenuApi: vi.fn(),
}));
vi.mock('#/api/core/menu', () => api);
vi.mock('@vben/common-ui', () => ({ VbenIcon: { template: '<span />' } }));
vi.mock('@vben/stores', () => ({
  useAccessStore: () => ({
    setAccessMenus: vi.fn(),
    setAccessRoutes: vi.fn(),
    setIsAccessChecked: vi.fn(),
  }),
  useUserStore: () => ({ userInfo: { roles: ['admin'] } }),
}));
vi.mock('#/store', () => ({ useAuthStore: () => ({}) }));
vi.mock('#/router', () => ({ resetRoutes: vi.fn(), router: {} }));
vi.mock('#/router/routes', () => ({ accessRoutes: [] }));
vi.mock('#/router/navigation', () => ({
  refreshNavigation: async () => ({
    accessibleMenus: [],
    accessibleRoutes: [],
  }),
}));

const parentId = '90071992547409930';
function menu(id: string, parent: null | string = null, sortOrder = 0): SysMenuAdminItem {
  return {
    id,
    parentId: parent,
    name: id,
    path: `/${id}`,
    sortOrder,
    visibleClients: 3,
  };
}
function fixture(): SysMenuAdminItem[] {
  return [
    {
      ...menu(parentId),
      children: [
        {
          ...menu('child-a', parentId, 3),
          children: [menu('grandchild', 'child-a')],
        },
        menu('child-b', parentId, 3),
      ],
    },
    menu('other-root'),
  ];
}

const wrappers: ReturnType<typeof shallowMount>[] = [];
async function mountPage() {
  const wrapper = shallowMount(MenuPage, {
    global: {
      renderStubDefaultSlot: true,
      stubs: {
        AModal: { template: '<div />' },
        APopconfirm: {
          emits: ['confirm'],
          template: '<div><slot /></div>',
        },
        ATable: {
          props: ['customRow', 'dataSource', 'expandedRowKeys'],
          template: `<div>
            <div
              v-for="record in dataSource.flatMap(node => [node, ...(expandedRowKeys.includes(node.id) ? (node.children || []) : [])])"
              :key="record.id"
              v-bind="customRow(record)"
            >
              <slot name="bodyCell" :column="{ key: 'title' }" :record="record" />
              <slot name="bodyCell" :column="{ key: 'visibleClients' }" :record="record" />
              <slot name="bodyCell" :column="{ key: 'action' }" :record="record" />
            </div>
          </div>`,
        },
        AButton: {
          emits: ['click'],
          template: '<button @click="$emit(\'click\')"><slot /></button>',
        },
        ATree: {
          props: ['treeData', 'selectedKeys', 'expandedKeys'],
          emits: ['select', 'update:expandedKeys'],
          template: `<div>
            <div v-for="node in treeData.flatMap(node => [node, ...(node.children || [])])"
              :key="node.key" class="ant-tree-treenode">
              <span class="ant-tree-node-content-wrapper" @click="$emit('select', [node.key], { node })">
                <slot name="title" v-bind="node" />
              </span>
            </div>
          </div>`,
        },
      },
    },
  });
  wrappers.push(wrapper);
  await flushPromises();
  return wrapper;
}
async function select(wrapper: ReturnType<typeof shallowMount>, id: string) {
  wrapper.findComponent(Tree).vm.$emit('select', [id], { node: { key: id } });
  await wrapper.vm.$nextTick();
}
async function drag(
  wrapper: ReturnType<typeof shallowMount>,
  { area = 'tree', hold = true, target = 'child-a' } = {},
) {
  const region = wrapper.get(`.menu-${area}`);
  const source = region.get(
    area === 'tree'
      ? '[data-menu-id="child-b"]'
      : '[data-menu-id="child-b"] [data-menu-drag-handle]',
  );
  const destination = region.get(`[data-menu-id="${target}"]`);
  const hitTest = vi
    .spyOn(document, 'elementFromPoint')
    .mockReturnValue(destination.element);
  vi.useFakeTimers({ toFake: ['clearTimeout', 'setTimeout'] });
  try {
    await source.trigger('mousedown', { button: 0, clientY: 20 });
    if (hold) vi.advanceTimersByTime(300);
    window.dispatchEvent(
      new MouseEvent('mousemove', { buttons: 1, clientY: -10 }),
    );
    window.dispatchEvent(new MouseEvent('mouseup', { clientY: -10 }));
  } finally {
    vi.useRealTimers();
    hitTest.mockRestore();
  }
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(message, 'success').mockImplementation(vi.fn());
  api.getMenuAdminTreeApi.mockImplementation(async () => fixture());
  api.updateMenuSortApi.mockImplementation(async () => ({}));
});
afterEach(() => {
  wrappers.splice(0).forEach((wrapper) => wrapper.unmount());
});

describe('菜单树与明细联动', () => {
  it('表格常驻，初始为空，选父节点显示自身及子树，选叶子只显示自身', async () => {
    const wrapper = await mountPage();
    expect(wrapper.findComponent(Table).exists()).toBe(true);
    expect(wrapper.findComponent(Table).props('dataSource')).toEqual([]);
    await select(wrapper, parentId);
    const table = wrapper.findComponent(Table);
    expect(table.props('dataSource')).toEqual([fixture()[0]]);
    expect(table.props('expandedRowKeys')).toContain(parentId);
    expect(table.props('expandedRowKeys')).not.toContain('child-a');
    await select(wrapper, 'grandchild');
    expect(table.props('dataSource')).toEqual([menu('grandchild', 'child-a')]);
    expect(api.getMenuAdminTreeApi).toHaveBeenCalledTimes(1);
  });

  it('菜单接口返回空列表时仍保留表格', async () => {
    api.getMenuAdminTreeApi.mockResolvedValueOnce([]);
    const wrapper = await mountPage();
    expect(wrapper.findComponent(Table).exists()).toBe(true);
    expect(wrapper.findComponent(Table).props('dataSource')).toEqual([]);
  });

  it('展开和折叠菜单树不改变右侧选中节点', async () => {
    const wrapper = await mountPage();
    await select(wrapper, parentId);
    await wrapper.get('[aria-label="全部展开"]').trigger('click');
    expect(wrapper.findComponent(Tree).props('expandedKeys')).toEqual([
      parentId,
      'child-a',
    ]);
    await wrapper.get('[aria-label="全部折叠"]').trigger('click');
    expect(wrapper.findComponent(Tree).props('expandedKeys')).toEqual([]);
    expect(wrapper.findComponent(Table).props('dataSource')?.[0]?.id).toBe(
      parentId,
    );
  });

  it('同级节点排序值重复时仍能交换，并保留后代和选中状态', async () => {
    const wrapper = await mountPage();
    await select(wrapper, parentId);
    await drag(wrapper);
    await flushPromises();
    await wrapper
      .get('.menu-tree [data-menu-id="child-b"]')
      .trigger('click', { detail: 1 });
    expect(api.updateMenuSortApi).toHaveBeenCalledWith('child-a', 4);
    const parent = wrapper.findComponent(Table).props('dataSource')?.[0];
    expect(parent?.children?.map((item: SysMenuAdminItem) => item.id)).toEqual([
      'child-b',
      'child-a',
    ]);
    expect(parent?.children?.[1]?.children?.[0]?.id).toBe('grandchild');
    expect(wrapper.findComponent(Tree).props('selectedKeys')).toEqual([
      parentId,
    ]);
    expect(api.getMenuAdminTreeApi).toHaveBeenCalledTimes(1);
  });

  it('拒绝跨父节点拖动，不发送排序请求', async () => {
    const wrapper = await mountPage();
    await drag(wrapper, { target: 'other-root' });
    await flushPromises();
    expect(api.updateMenuSortApi).not.toHaveBeenCalled();
  });

  it('移除排序开关，快速经过其他菜单不排序，普通点击仍可选中', async () => {
    const wrapper = await mountPage();
    expect(wrapper.find('[aria-label="拖拽排序"]').exists()).toBe(false);
    await drag(wrapper, { hold: false });
    await wrapper
      .get('.menu-tree [data-menu-id="child-b"]')
      .trigger('click', { detail: 1 });
    expect(api.updateMenuSortApi).not.toHaveBeenCalled();
    expect(wrapper.findComponent(Tree).props('selectedKeys')).toEqual([
      'child-b',
    ]);
  });

  it('明细中的同级行可长按排序，并同步菜单树顺序', async () => {
    const wrapper = await mountPage();
    await select(wrapper, parentId);
    await drag(wrapper, { area: 'table', hold: false });
    await drag(wrapper, { area: 'table', target: parentId });
    expect(api.updateMenuSortApi).not.toHaveBeenCalled();

    await drag(wrapper, { area: 'table' });
    await flushPromises();
    expect(api.updateMenuSortApi).toHaveBeenCalledExactlyOnceWith('child-a', 4);
    for (const area of ['table', 'tree']) {
      expect(
        wrapper
          .findAll(`.menu-${area} [data-menu-id^="child-"]`)
          .map((row) => row.attributes('data-menu-id')),
      ).toEqual(['child-b', 'child-a']);
    }
    expect(api.getMenuAdminTreeApi).toHaveBeenCalledTimes(1);
  });

  it('单字段切换展示端并局部更新，不丢失子菜单', async () => {
    const wrapper = await mountPage();
    await select(wrapper, parentId);
    api.updateMenuVisibleClientsApi.mockResolvedValue({ ...menu(parentId), visibleClients: 2 });
    wrapper.findComponent(Checkbox.Group).vm.$emit('change', [2]);
    await flushPromises();
    expect(api.updateMenuVisibleClientsApi).toHaveBeenCalledWith(parentId, 2);
    const parent = wrapper.findComponent(Table).props('dataSource')?.[0];
    expect(parent?.visibleClients).toBe(2);
    expect(parent?.children).toHaveLength(2);
    expect(parent?.children?.[0]?.children?.[0]?.id).toBe('grandchild');
    expect(api.getMenuAdminTreeApi).toHaveBeenCalledTimes(1);
  });

  it('保存展示端时禁用当前选项组，保留原选择直到请求成功', async () => {
    const wrapper = await mountPage();
    await select(wrapper, parentId);
    let resolve!: (value: SysMenuAdminItem) => void;
    api.updateMenuVisibleClientsApi.mockReturnValue(new Promise(yes => { resolve = yes; }));
    const choices = wrapper.findComponent(Checkbox.Group);
    choices.vm.$emit('change', [1]);
    await flushPromises();
    expect(choices.props('disabled')).toBe(true);
    expect(choices.props('value')).toEqual([1, 2]);
    resolve({ ...menu(parentId), visibleClients: 1 });
    await flushPromises();
    expect(choices.props('value')).toEqual([1]);
    expect(choices.props('disabled')).toBe(false);
    expect(wrapper.findComponent(Table).props('dataSource')?.[0]?.children).toHaveLength(2);
  });

  it('切换失败后重新读取权威位掩码', async () => {
    const wrapper = await mountPage();
    await select(wrapper, parentId);
    api.updateMenuVisibleClientsApi.mockRejectedValue(new Error('failed'));
    wrapper.findComponent(Checkbox.Group).vm.$emit('change', []);
    await flushPromises();
    expect(wrapper.findComponent(Table).props('dataSource')?.[0]?.visibleClients).toBe(3);
    expect(api.getMenuAdminTreeApi).toHaveBeenCalledTimes(2);
  });

  it('删除选中的叶子节点后返回父节点，并从树中移除该菜单', async () => {
    const wrapper = await mountPage();
    await select(wrapper, 'child-b');
    api.deleteMenuApi.mockResolvedValue(undefined);
    wrapper.findComponent(Popconfirm).vm.$emit('confirm');
    await flushPromises();
    expect(api.deleteMenuApi).toHaveBeenCalledWith('child-b');
    expect(wrapper.findComponent(Tree).props('selectedKeys')).toEqual([
      parentId,
    ]);
    const parent = wrapper.findComponent(Table).props('dataSource')?.[0];
    expect(parent?.children?.map((item: SysMenuAdminItem) => item.id)).toEqual([
      'child-a',
    ]);
    expect(api.getMenuAdminTreeApi).toHaveBeenCalledTimes(1);
  });

  it('排序部分失败时等待所有请求结束后恢复服务端数据', async () => {
    api.getMenuAdminTreeApi.mockImplementation(async () => {
      const data = fixture();
      data[0]!.children![1]!.sortOrder = 8;
      return data;
    });
    let finish: (() => void) | undefined;
    api.updateMenuSortApi.mockImplementation(async (id: string) => {
      if (id === 'child-b') throw new Error('test failure');
      await new Promise<void>((resolve) => {
        finish = resolve;
      });
      return {};
    });
    const wrapper = await mountPage();
    await select(wrapper, parentId);
    await drag(wrapper);
    await flushPromises();
    expect(api.getMenuAdminTreeApi).toHaveBeenCalledTimes(1);
    finish?.();
    await flushPromises();
    expect(api.getMenuAdminTreeApi).toHaveBeenCalledTimes(2);
    expect(
      wrapper.findComponent(Table).props('dataSource')?.[0]?.children?.[0]?.id,
    ).toBe('child-a');
    expect(wrapper.findComponent(Tree).props('selectedKeys')).toEqual([
      parentId,
    ]);
  });
});

describe('菜单搜索关键词', () => {
  it('回显关键词，编辑后可用空数组清空', async () => {
    const row = { ...menu('expense'), searchKeywords: ['记账'] };
    api.getMenuAdminTreeApi.mockResolvedValueOnce([row]);
    api.updateMenuApi.mockImplementation(async (id, payload) => ({ ...row, ...payload, id }));
    const wrapper = await mountPage();
    await select(wrapper, 'expense');
    for (const [before, after] of [[['记账'], ['记一笔']], [['记一笔'], []]]) {
      await wrapper.get('[aria-label="编辑菜单"]').trigger('click');
      const tags = wrapper.findAllComponents(Select).find(item => item.props('mode') === 'tags')!;
      expect(tags.props('value')).toEqual(before);
      tags.vm.$emit('update:value', after);
      await wrapper.vm.$nextTick();
      wrapper.findComponent(AppModal).vm.$emit('ok');
      await flushPromises();
      expect(api.updateMenuApi).toHaveBeenLastCalledWith('expense', expect.objectContaining({ searchKeywords: after }));
    }
  });
});

describe('菜单图标颜色', () => {
  it('编辑时回显独立颜色，保存并清空，不写入 meta', async () => {
    const row = {
      ...menu('colored'),
      searchKeywords: ['图书馆'],
      iconColor: '#427bea',
      meta: { icon: 'lucide:book', title: '图书' },
    };
    api.getMenuAdminTreeApi.mockResolvedValueOnce([row]);
    api.updateMenuApi.mockImplementation(async (id, payload) => ({
      ...row,
      ...payload,
      id,
    }));
    const wrapper = await mountPage();
    await select(wrapper, 'colored');
    await wrapper.get('[aria-label="编辑菜单"]').trigger('click');
    const input = wrapper
      .findAllComponents(Input)
      .find((item) => item.attributes('aria-label') === '图标颜色值')!;
    expect(input.props('value')).toBe('#427bea');
    input.vm.$emit('update:value', '#abcdef');
    await wrapper.vm.$nextTick();
    wrapper.findComponent(AppModal).vm.$emit('ok');
    await flushPromises();
    expect(api.updateMenuApi.mock.calls.at(-1)?.[1]).not.toHaveProperty('searchKeywords');
    expect(api.updateMenuApi).toHaveBeenLastCalledWith(
      'colored',
      expect.objectContaining({ iconColor: '#abcdef', meta: row.meta }),
    );
    await wrapper.get('[aria-label="编辑菜单"]').trigger('click');
    input.vm.$emit('update:value', '');
    await wrapper.vm.$nextTick();
    wrapper.findComponent(AppModal).vm.$emit('ok');
    await flushPromises();
    expect(api.updateMenuApi).toHaveBeenLastCalledWith(
      'colored',
      expect.objectContaining({
        component: null,
        iconColor: null,
        meta: row.meta,
        redirect: null,
        roles: null,
      }),
    );
  });
});


describe('菜单展示端', () => {
  it('回显展示端并保存位掩码，清空选项不会停用路由', async () => {
    const row = { ...menu('visible'), visibleClients: 1 };
    api.getMenuAdminTreeApi.mockResolvedValueOnce([row]);
    api.updateMenuApi.mockImplementation(async (id, payload) => ({ ...row, ...payload, id }));
    const wrapper = await mountPage();
    await select(wrapper, 'visible');
    await wrapper.get('[aria-label="编辑菜单"]').trigger('click');
    const choices = wrapper.findAllComponents(Checkbox.Group).find(item => item.attributes('aria-label') === '展示端')!;
    expect(choices.props('value')).toEqual([1]);
    choices.vm.$emit('update:value', [1, 2]);
    await wrapper.vm.$nextTick();
    wrapper.findComponent(AppModal).vm.$emit('ok');
    await flushPromises();
    expect(api.updateMenuApi).toHaveBeenLastCalledWith('visible', expect.objectContaining({ visibleClients: 3 }));
    await wrapper.get('[aria-label="编辑菜单"]').trigger('click');
    wrapper.findAllComponents(Checkbox.Group).find(item => item.attributes('aria-label') === '展示端')!.vm.$emit('update:value', []);
    await wrapper.vm.$nextTick();
    wrapper.findComponent(AppModal).vm.$emit('ok');
    await flushPromises();
    expect(api.updateMenuApi).toHaveBeenLastCalledWith('visible', expect.objectContaining({ visibleClients: 0 }));
  });
});
