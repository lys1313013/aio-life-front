<script setup lang="ts">
import { onMounted, ref } from 'vue';

import { ArrowLeftOutlined } from '@ant-design/icons-vue';
import { Button } from 'ant-design-vue';

import { getWeeklyAnalysisApi } from '#/api/core/message';

import { analysisView } from './weekly-analysis';

const props = defineProps<{ id: string }>();
defineEmits<{ back: [] }>();
const report = ref<ReturnType<typeof analysisView>>();
const failed = ref(false);
const selected = ref(0);
const showTime = ref(false);
const showExercise = ref(false);

async function load() {
  failed.value = false;
  try {
    const view = analysisView(await getWeeklyAnalysisApi(props.id));
    selected.value = view.peakIndex;
    report.value = view;
  } catch {
    failed.value = true;
  }
}
onMounted(load);
</script>

<template>
  <main class="weekly text-foreground">
    <Button type="text" class="justify-self-start" @click="$emit('back')">
      <ArrowLeftOutlined />系统通知
    </Button>
    <template v-if="report">
      <header class="panel hero">
        <p>{{ report.period }}</p>
        <h1>一周生活分析</h1>
        <p>对比 {{ report.previousPeriod }}</p>
      </header>
      <div class="metrics">
        <div
          v-for="metric in report.metrics"
          :key="metric.label ?? ''"
          class="panel metric"
        >
          <p>{{ metric.label }}</p>
          <strong>{{ metric.value }}</strong>
          <p :aria-label="metric.comparison ?? undefined">
            {{ metric.change }}
          </p>
        </div>
      </div>
      <section v-if="report.time" class="panel">
        <h2>时间花在哪了</h2>
        <p>{{ report.time.metric?.insight }}</p>
        <table
          v-if="report.categories.length > 0"
          class="usage"
          aria-label="时迹分类对比"
        >
          <thead>
            <tr>
              <th>分类 · 占比</th>
              <th>上期</th>
              <th>本期</th>
              <th>变化</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="(row, index) in showTime
                ? report.categories
                : report.leading"
              :key="index"
            >
              <th scope="row">
                {{ row.name }} <span>{{ row.share }}</span>
                <i class="track"><i :style="{ width: `${row.width}%` }"></i></i>
              </th>
              <td>{{ row.previousValue }}</td>
              <td>{{ row.value }}</td>
              <td>{{ row.change }}</td>
            </tr>
          </tbody>
        </table>
        <button
          v-if="report.categories.length > report.leading.length"
          class="toggle"
          :aria-expanded="showTime"
          @click="showTime = !showTime"
        >
          {{
            showTime
              ? '收起分类'
              : `查看全部 ${report.categories.length} 个分类`
          }}
        </button>
      </section>
      <div class="lower">
        <section v-if="report.exercise" class="panel">
          <h2>运动</h2>
          <div class="days">
            <div v-for="day in report.activity" :key="day.label">
              周{{ day.label }}
              <div class="dot" :class="{ active: day.active }">
                {{ day.active ? '✓' : '·' }}
              </div>
            </div>
          </div>
          <p>{{ report.exercise.metric?.insight }}</p>
          <button
            v-if="report.workouts.length > 0"
            class="toggle"
            :aria-expanded="showExercise"
            @click="showExercise = !showExercise"
          >
            {{ showExercise ? '收起运动记录' : '查看运动记录' }}
          </button>
          <template v-if="showExercise">
            <div
              v-for="day in report.workouts"
              :key="day.weekday"
              class="detail"
            >
              <span>{{ day.date }}</span
              ><span>{{ day.types }}</span>
            </div>
          </template>
        </section>
        <section v-if="report.reading" class="panel">
          <h2>微信读书</h2>
          <template v-if="report.days.length > 0">
            <div class="days">
              <button
                v-for="(day, index) in report.days"
                :key="index"
                :aria-label="day.description"
                :aria-pressed="selected === index"
                @click="selected = index"
              >
                <span class="column"
                  ><i :style="{ height: `${day.height}%` }"></i
                ></span>
                周{{ day.label }}
              </button>
            </div>
            <p aria-live="polite">{{ report.days[selected]?.description }}</p>
          </template>
          <p v-else>阅读统计暂不可用</p>
        </section>
      </div>
    </template>
    <div v-else-if="failed" class="panel error" role="alert">
      暂时无法查看本期分析
      <Button @click="load">重试</Button>
    </div>
    <div v-else class="placeholder" aria-label="加载中" aria-busy="true">
      <div class="panel hero"></div>
      <div class="metrics">
        <div v-for="i in 3" :key="i" class="panel metric"></div>
      </div>
      <div class="panel distribution"></div>
      <div class="lower"><div v-for="i in 2" :key="i" class="panel"></div></div>
    </div>
  </main>
</template>

<style scoped>
.weekly {
  display: grid;
  gap: 12px;
  max-width: 960px;
  margin: auto;
  padding: 16px;
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
}
.panel {
  min-width: 0;
  padding: 18px;
  border-radius: 14px;
  background: hsl(var(--card));
  border: 1px solid hsl(var(--border));
}
.hero {
  isolation: isolate;
  position: relative;
  overflow: hidden;
  padding: 22px;
  min-height: 144px;
}
.hero::before {
  position: absolute;
  z-index: -1;
  content: '';
  inset: 0 0 0 42%;
  background: repeating-radial-gradient(
    circle at 85% 155%,
    transparent 0 29px,
    hsl(var(--border)) 30px 31px
  );
  mask-image: linear-gradient(90deg, transparent, black);
}
h1 {
  font-size: clamp(24px, 3vw, 34px);
  margin: 6px 0;
  font-weight: 700;
}
h2 {
  font-size: 16px;
  font-weight: 600;
  margin-bottom: 14px;
}
p,
.days {
  color: hsl(var(--muted-foreground));
  font-size: 13px;
}
p {
  margin: 0;
}
.metrics,
.lower {
  display: flex;
  gap: 12px;
}
.metrics > *,
.lower > * {
  flex: 1;
}
.metric {
  min-height: 108px;
}
.metric strong {
  display: block;
  margin: 4px 0;
  font-size: clamp(16px, 2.25vw, 24px);
}
.usage {
  width: 100%;
  margin-top: 14px;
  table-layout: fixed;
  font-size: 13px;
  text-align: right;
}
.usage th,
.usage td {
  padding: 7px 0;
  text-align: right;
  font-weight: 400;
}
.usage th:first-child {
  width: 36%;
  text-align: left;
}
.usage thead,
.usage td:nth-child(2),
.usage span {
  color: hsl(var(--muted-foreground));
}
.usage span {
  font-size: 12px;
  margin-left: 4px;
}
.usage td:nth-child(3),
.usage tbody th {
  font-weight: 600;
}
.track,
.track i {
  display: block;
  height: 5px;
  border-radius: 4px;
}
.track {
  margin-top: 5px;
  background: hsl(var(--muted));
}
.track i {
  background: #5279bd;
}
@media (max-width: 600px) {
  .usage {
    font-size: 12px;
  }
  .usage th:first-child {
    width: 27%;
  }
  .usage th:last-child {
    width: 26%;
  }
}
.days {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  text-align: center;
  margin-bottom: 10px;
}
.dot {
  width: 30px;
  line-height: 30px;
  border-radius: 8px;
  margin: 8px auto 0;
  background: hsl(var(--muted));
}
.active {
  color: #b76813;
  background: #e9a03830;
}
.column {
  display: flex;
  align-items: end;
  height: 58px;
  margin-bottom: 6px;
}
.column i {
  width: 54%;
  background: #7396d393;
  margin: 0 auto;
  border-radius: 4px 4px 0 0;
}
button[aria-pressed='true'] i {
  background: #497cd4;
}
.toggle {
  color: hsl(var(--primary));
  min-height: 44px;
}
.detail {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding: 8px 0;
  border-top: 1px solid hsl(var(--border));
  font-size: 13px;
}
.placeholder,
.error {
  display: grid;
  gap: 12px;
}
.placeholder .panel {
  background: hsl(var(--muted));
}
.distribution {
  height: 305px;
}
.placeholder .lower .panel {
  min-height: 208px;
}
.error {
  min-height: 520px;
  place-content: center;
}
@media (max-width: 820px) {
  .lower {
    flex-direction: column;
  }
  .weekly {
    padding: 10px;
  }
  .panel {
    padding: 14px;
  }
  .metrics {
    gap: 6px;
  }
  .metric {
    padding: 10px 6px;
    min-height: 96px;
  }
  .metric p,
  .days {
    font-size: 12px;
  }
}
</style>
