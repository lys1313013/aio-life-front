<script setup lang="ts">
import type { EchartsUIType } from '@vben/plugins/echarts';

import type { CbtiDimensionScore } from '#/api/core/cbti';

import { computed, ref, watch } from 'vue';

import { EchartsUI, useEcharts } from '@vben/plugins/echarts';
import { usePreferences } from '@vben/preferences';
import { convertToRgb } from '@vben/utils';

interface Props {
  dimensions: CbtiDimensionScore[];
}

const props = defineProps<Props>();

const chartRef = ref<EchartsUIType>();
const { renderEcharts } = useEcharts(chartRef);
const { isDark } = usePreferences();

const modelMeta = [
  { key: 'C', name: '代码信仰' },
  { key: 'B', name: 'Bug应对' },
  { key: 'T', name: '团队协作' },
  { key: 'D', name: '驱动引擎' },
  { key: 'A', name: 'AI共处' },
] as const;

const modelScores = computed(() => {
  const grouped = new Map<string, number[]>();
  for (const d of props.dimensions || []) {
    const arr = grouped.get(d.model) ?? [];
    arr.push(d.percentage ?? 0);
    grouped.set(d.model, arr);
  }
  return modelMeta.map((m) => {
    const arr = grouped.get(m.key) ?? [];
    const avg =
      arr.length > 0
        ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length)
        : 0;
    return { ...m, value: avg };
  });
});

watch(
  modelScores,
  () => {
    // useEcharts reapplies this callback when the theme changes.
    void renderEcharts(() => {
      const styles = getComputedStyle(document.documentElement);
      const themeColor = (token: string) =>
        convertToRgb(`hsl(${styles.getPropertyValue(token)})`);
      const border = themeColor('--border');
      const accent = isDark.value ? '#fb923c' : '#c2410c';

      return {
        tooltip: {
          trigger: 'item',
          backgroundColor: themeColor('--popover'),
          borderColor: border,
          textStyle: { color: themeColor('--popover-foreground') },
        },
        radar: {
          indicator: modelScores.value.map(({ name }) => ({ name, max: 100 })),
          radius: '70%',
          splitNumber: 4,
          axisName: {
            color: themeColor('--foreground'),
            fontSize: 12,
            fontWeight: 700,
          },
          splitLine: { lineStyle: { color: border } },
          splitArea: {
            areaStyle: {
              color: [themeColor('--card'), themeColor('--secondary')],
            },
          },
          axisLine: { lineStyle: { color: border } },
        },
        series: [
          {
            type: 'radar',
            data: [
              {
                value: modelScores.value.map(({ value }) => value),
                name: 'CBTI',
                areaStyle: { color: accent, opacity: 0.2 },
                lineStyle: { color: accent, width: 2 },
                itemStyle: { color: accent },
              },
            ],
          },
        ],
      };
    });
  },
  { immediate: true },
);
</script>

<template>
  <div class="w-full">
    <EchartsUI ref="chartRef" />
  </div>
</template>
