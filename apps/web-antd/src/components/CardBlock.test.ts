import { enableAutoUnmount, mount } from '@vue/test-utils';
import { nextTick } from 'vue';

import { afterEach, expect, it, vi } from 'vitest';

import { cardBlocks } from '#/utils/card-blocks';

import CardBlock from './CardBlock.vue';

enableAutoUnmount(afterEach);
afterEach(() => vi.unstubAllGlobals());

function renderBlock(initial = false, reveal = false) {
  let notify!: (
    entries: {
      boundingClientRect: { height: number };
      isIntersecting: boolean;
    }[],
  ) => void;
  const disconnect = vi.fn();
  const observe = vi.fn();
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      disconnect = disconnect;
      observe = observe;
      unobserve = vi.fn();
      constructor(callback: typeof notify) {
        notify = callback;
      }
    },
  );
  const wrapper = mount(CardBlock, {
    attachTo: document.body,
    props: { estimate: 600, initial, reveal },
    slots: { default: '<button>编辑记录</button>' },
  });
  const visibility = async (isIntersecting: boolean, height: number) => {
    notify([{ isIntersecting, boundingClientRect: { height } }]);
    await nextTick();
  };
  return { disconnect, observe, visibility, wrapper };
}

it('只挂载近屏区块，离屏保留实际高度，重排后可重新测量', async () => {
  const { disconnect, visibility, wrapper } = renderBlock();
  expect(wrapper.find('button').exists()).toBe(false);
  expect(wrapper.element.style.height).toBe('600px');
  await visibility(true, 600);
  expect(wrapper.get('button').text()).toBe('编辑记录');
  expect(wrapper.element.style.height).toBe('');
  await visibility(false, 732);
  expect(wrapper.find('button').exists()).toBe(false);
  expect(wrapper.element.style.height).toBe('732px');
  await visibility(true, 732);
  await visibility(false, 418);
  expect(wrapper.element.style.height).toBe('418px');
  wrapper.unmount();
  expect(disconnect).toHaveBeenCalledOnce();
});

it('保留键盘焦点所在区块，焦点离开后重新检查', async () => {
  const { observe, visibility, wrapper } = renderBlock(true);
  const button = wrapper.get('button').element;
  button.focus();
  await visibility(false, 540);
  expect(document.activeElement).toBe(button);
  button.blur();
  expect(observe).toHaveBeenCalledTimes(2);
  await visibility(false, 540);
  expect(wrapper.find('button').exists()).toBe(false);
});

it('定位新项目中的远处任务时同步挂载，定位后恢复正常回收', async () => {
  const { visibility, wrapper } = renderBlock(false, true);
  expect(wrapper.get('button').text()).toBe('编辑记录');
  await visibility(false, 680);
  expect(wrapper.find('button').exists()).toBe(true);
  await wrapper.setProps({ reveal: false });
  await visibility(false, 680);
  expect(wrapper.find('button').exists()).toBe(false);
  await wrapper.setProps({ reveal: true });
  expect(wrapper.find('button').exists()).toBe(true);
});

it('分段不改变顺序或 ID，追加时首个完整区块保持不变', () => {
  const records = Array.from({ length: 19 }, (_, i) => ({
    id: String(9_007_199_254_740_993n + BigInt(i)),
  }));
  const before = cardBlocks(records.slice(0, 10));
  const after = cardBlocks(records);
  expect(after[0]).toEqual(before[0]);
  expect(after.at(-1)?.rows).toHaveLength(3);
  expect(after.flatMap((block) => block.rows)).toEqual(records);
});
