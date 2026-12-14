import type { WeeklyAnalysisVO } from '#/api/payload';

import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { getWeeklyAnalysisApi } from '#/api/core/message';

import { analysisView } from './weekly-analysis';
import WeeklyAnalysis from './WeeklyAnalysis.vue';

vi.mock('#/api/core/message', () => ({ getWeeklyAnalysisApi: vi.fn() }));
vi.mock('@ant-design/icons-vue', () => ({
  ArrowLeftOutlined: { template: '<span />' },
}));
vi.mock('ant-design-vue', () => ({
  Button: { template: '<button><slot /></button>' },
}));

enableAutoUnmount(afterEach);

const empty: WeeklyAnalysisVO = {
  period: '2026年12月7日—12月13日',
  previousPeriod: '2026年11月30日—12月6日',
  time: null,
  exercise: null,
  reading: null,
};

describe('一周生活分析', () => {
  it('使用原始消息 ID 重试，隐藏无权访问的业务，区分阅读不可用和零分钟', async () => {
    const id = '9223372036854775601';
    vi.mocked(getWeeklyAnalysisApi)
      .mockRejectedValueOnce(new Error('网络中断'))
      .mockResolvedValueOnce({
        ...empty,
        reading: {
          metric: {
            label: '微信读书',
            value: '暂不可用',
            insight: '',
            change: '',
            comparison: '',
          },
          days: [],
        },
      });
    const wrapper = mount(WeeklyAnalysis, { props: { id } });
    expect(wrapper.find('[aria-busy=true]').exists()).toBe(true);
    await flushPromises();
    await wrapper.get('[role=alert] button').trigger('click');
    await flushPromises();
    expect(getWeeklyAnalysisApi).toHaveBeenLastCalledWith(id);
    expect(wrapper.text()).toContain('阅读统计暂不可用');
    expect(wrapper.text()).not.toMatch(/运动|时迹|0分钟/);
    await wrapper.get('button').trigger('click');
    expect(wrapper.emitted('back')).toHaveLength(1);
  });

  it('按本期占比显示前三项，展开后保留仅上期存在的分类', () => {
    const view = analysisView({
      ...empty,
      time: {
        metric: null,
        minutes: 50,
        previousMinutes: 100,
        previousValue: '1小时40分',
        categories: [25, 15, 8, 2, 0].map((minutes, index) => ({
          name: String(index),
          minutes,
          previousMinutes: 20,
          value: null,
          previousValue: null,
          share: null,
          change: null,
        })),
      },
    });
    expect(view.leading.map((row) => row.width)).toEqual([50, 30, 16]);
    expect(view.categories.at(-1)).toMatchObject({
      width: 0,
      previousMinutes: 20,
    });
    expect(view.categories).toHaveLength(5);
  });

  it('按最高阅读时长定位，整周零分钟时不标记最多', () => {
    const reading = (seconds: number[]) =>
      analysisView({
        ...empty,
        reading: {
          metric: null,
          days: seconds.map((value, index) => ({
            weekday: `周${'一二三四五六日'[index]}`,
            value: `${value / 60}分钟`,
            seconds: value,
          })),
        },
      });
    expect(reading([0, 60, 120, 60, 0, 0, 0]).peakIndex).toBe(2);
    const blank = reading([0, 0, 0, 0, 0, 0, 0]);
    expect(blank.days[0]?.description).toBe('周一 · 0分钟');
    expect(blank.days.every((day) => day.height === 0)).toBe(true);
  });
});
