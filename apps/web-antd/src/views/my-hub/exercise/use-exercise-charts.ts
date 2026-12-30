import type { Ref } from 'vue';

import type { EchartsUIType } from '@vben/plugins/echarts';

import type { ExerciseStatisticsPoint } from '#/api/core/exerciseRecord';

import { useEcharts } from '@vben/plugins/echarts';

export function useExerciseCharts({
  lineChartRef,
  pieChartRef,
  dailyChartRef,
  monthlyStats,
  exerciseTypeStats,
  dailyStats,
  statisticsData,
  isMobile,
}: {
  dailyChartRef: Ref<EchartsUIType | undefined>;
  dailyStats: Ref<{ counts: number[]; dates: string[] }>;
  exerciseTypeStats: Ref<{ id: string; name: string; value: number }[]>;
  isMobile: Ref<boolean>;
  lineChartRef: Ref<EchartsUIType | undefined>;
  monthlyStats: Ref<Record<string, Record<string, number>>>;
  pieChartRef: Ref<EchartsUIType | undefined>;
  statisticsData: Ref<ExerciseStatisticsPoint[]>;
}) {
  const { renderEcharts: renderLineChart } = useEcharts(lineChartRef);
  const { renderEcharts: renderPieChart } = useEcharts(pieChartRef);
  const { renderEcharts: renderDailyChart } = useEcharts(dailyChartRef);
  // 更新图表
  const updateCharts = () => {
    const monthlyData = monthlyStats.value;
    const typeData = exerciseTypeStats.value;

    // 两张图使用相同顺序，确保相同类型分配到相同颜色。
    const allTypes = typeData.map((item) => item.name);

    // 准备柱状图数据，按类型分组
    const monthKeys = Object.keys(monthlyData).sort();

    // 计算每月总计
    const monthlyTotals = monthKeys.map((monthKey) => {
      let total = 0;
      Object.values(monthlyData[monthKey] || {}).forEach((count) => {
        total += count;
      });
      return total;
    });

    const seriesData = typeData.map(({ id, name }) => {
      return {
        name,
        type: 'bar',
        stack: '总量', // 堆叠显示
        data: monthKeys.map((monthKey) => {
          return monthlyData[monthKey]?.[id] || 0;
        }),
        label: {
          show: true,
          position: 'inside',
          formatter: (params: any) => {
            return params.value > 0 ? params.value : '';
          },
          fontSize: 10,
          color: '#fff',
        },
        labelLayout: { hideOverlap: true },
        emphasis: {
          focus: 'series',
        },
      };
    });

    // 添加一个系列显示每月总数（放在柱子顶部）
    seriesData.push({
      name: '本月合计',
      type: 'bar',
      data: monthlyTotals,
      barGap: '-100%', // 覆盖在柱子顶部
      z: 10,
      label: {
        show: true,
        position: 'top',
        formatter: (params: any) => {
          return params.value > 0 ? `${params.value}` : '';
        },
        fontSize: 12,
        color: '#666',
      },
      itemStyle: {
        color: 'transparent', // 透明柱子，只显示label
      },
      emphasis: {
        disabled: true,
      } as any,
    } as any);

    const shortTypeName = (name: string) => {
      const chars = Array.from(name);
      return chars.length > 7 ? `${chars.slice(0, 6).join('')}…` : name;
    };
    const typeLegend = {
      data: allTypes,
      bottom: '2%',
      type: 'scroll',
      orient: 'horizontal',
      tooltip: { show: true },
      formatter: shortTypeName,
      itemWidth: 20,
      pageButtonGap: 16,
      animationDurationUpdate: 250,
    } as const;

    // 渲染柱状图（按类型分类显示）
    renderLineChart({
      tooltip: {
        trigger: 'axis',
        axisPointer: {
          type: 'shadow',
        },
        formatter: (params: any) => {
          const month = params[0].name;
          let result = `<div style="font-weight:bold;margin-bottom:5px;">${month}</div>`;
          let total = 0;
          // 按值排序，大的显示在前面
          const sortedParams = [...params].sort((a, b) => b.value - a.value);
          sortedParams.forEach((item: any) => {
            // 排除本月合计这个透明系列
            if (item.seriesName !== '本月合计' && item.value > 0) {
              result += `<div style="display:flex;align-items:center;gap:4px;">
              <span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${item.color};"></span>
              <span style="flex:1;">${item.seriesName}:</span>
              <span style="font-weight:bold;">${item.value}次</span>
            </div>`;
              total += item.value;
            }
          });
          result += `<div style="border-top:1px solid #eee;margin-top:5px;padding-top:5px;font-weight:bold;">
          本月合计: ${total}次
        </div>`;
          return result;
        },
      },
      legend: typeLegend,
      grid: {
        left: '3%',
        right: '4%',
        bottom: 44,
        top: 36,
        containLabel: true,
      },
      xAxis: {
        type: 'category',
        data: monthKeys,
        axisLabel: {
          rotate: 45,
          interval: isMobile.value ? 0 : 'auto',
        },
      },
      yAxis: {
        type: 'value',
        name: '运动次数',
        axisLabel: {
          formatter: '{value}次',
        },
        splitLine: {
          lineStyle: {
            type: 'dashed',
          },
        },
      },
      series: seriesData as any,
    });

    // 底部留给分页图例，圆环周围只常驻次数最高的六项。
    const totalTimes = statisticsData.value.length;
    const legendHeightPercent = totalTimes > 0 ? 16 : 0;
    const pieData = typeData.map(({ name, value }, index) => {
      const show = index < 6;
      const percent = ((value / totalTimes) * 100).toFixed(2);
      return {
        name,
        value,
        percent,
        label: { show },
        labelLine: { show },
        tooltip: { formatter: `{b}: {c}次 (${percent}%)` },
      };
    });
    const formatPieLabel =
      (compact: boolean) =>
      ({ dataIndex }: { dataIndex: number }) => {
        const item = pieData[dataIndex];
        if (!item) return '';
        const detail = compact
          ? `${item.percent}%`
          : `${item.value}次 (${item.percent}%)`;
        return `${shortTypeName(item.name)}\n${detail}`;
      };
    renderPieChart({
      title: {
        text: `{value|${totalTimes}}\n{label|总次数}`,
        left: '50%',
        top: `${(100 - legendHeightPercent) / 2}%`,
        textAlign: 'center',
        textVerticalAlign: 'middle',
        padding: 0,
        textStyle: {
          rich: {
            value: { fontSize: 20, fontWeight: 'bold', lineHeight: 26 },
            label: { fontSize: 12, fontWeight: 'normal', lineHeight: 18 },
          },
        },
      },
      tooltip: { trigger: 'item' },
      legend: { ...typeLegend, show: totalTimes > 0 },
      series: [
        {
          name: '运动类型分布',
          type: 'pie',
          bottom: `${legendHeightPercent}%`,
          label: {
            position: 'outside',
            lineHeight: 16,
            bleedMargin: 4,
          },
          labelLayout: { hideOverlap: true },
          data: pieData,
        },
      ],
      media: [
        {
          query: { maxWidth: 419 },
          option: {
            series: [
              {
                radius: ['36%', '56%'],
                label: { fontSize: 11, formatter: formatPieLabel(true) },
                labelLine: { length: 10, length2: 5 },
              },
            ],
          },
        },
        {
          option: {
            series: [
              {
                radius: ['48%', '75%'],
                label: { fontSize: 12, formatter: formatPieLabel(false) },
                labelLine: { length: 10, length2: 10 },
              },
            ],
          },
        },
      ],
    });
  };

  // 更新按天统计图表
  const updateDailyChart = () => {
    const dailyData = dailyStats.value;

    // 渲染按天统计柱状图
    renderDailyChart({
      tooltip: {
        trigger: 'axis',
        axisPointer: {
          type: 'line',
        },
        formatter: (params: any) => {
          const data = params[0];
          return `<div style="font-weight:bold;margin-bottom:5px;">${data.name}</div>
                <div style="display:flex;align-items:center;gap:4px;">
                  <span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${data.color};"></span>
                  <span>运动量:</span>
                  <span style="font-weight:bold;">${data.value}</span>
                </div>`;
        },
      },
      dataZoom: [
        {
          type: 'inside',
          // 电脑端默认显示最近60天，手机端默认显示最近15天
          startValue:
            dailyData.dates.length > (isMobile.value ? 15 : 60)
              ? dailyData.dates.length - (isMobile.value ? 15 : 60)
              : 0,
          endValue: dailyData.dates.length > 0 ? dailyData.dates.length - 1 : 0,
          zoomOnMouseWheel: false, // 禁用滚轮缩放，只允许平移
          moveOnMouseWheel: true,
          moveOnMouseMove: true,
        },
      ],
      grid: {
        left: '3%',
        right: '4%',
        bottom: 10,
        top: 30,
        containLabel: true,
      },
      xAxis: {
        type: 'category',
        data: dailyData.dates,
        axisLabel: {
          rotate: 45,
          interval:
            (isMobile.value && dailyData.dates.length <= 15) ||
            (!isMobile.value && dailyData.dates.length <= 60)
              ? 0
              : 'auto',
          formatter: (value: string) => {
            // 只显示月-日
            return value.slice(5);
          },
        },
      },
      yAxis: {
        type: 'value',
        name: '运动量',
        axisLabel: {
          formatter: '{value}',
        },
        splitLine: {
          lineStyle: {
            type: 'dashed',
          },
        },
      },
      series: [
        {
          type: 'line',
          data: dailyData.counts,
          smooth: true,
          itemStyle: {
            color: '#4ecdc4',
          },
          areaStyle: {
            color: {
              type: 'linear',
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: 'rgba(78, 205, 196, 0.5)' },
                { offset: 1, color: 'rgba(78, 205, 196, 0.05)' },
              ],
            },
          },
          label: {
            show: true,
            position: 'top',
            formatter: (params: any) => {
              return params.value > 0 ? `${params.value}` : '';
            },
            fontSize: 10,
            color: '#666',
          },
        },
      ],
    });
  };

  return { updateCharts, updateDailyChart };
}
