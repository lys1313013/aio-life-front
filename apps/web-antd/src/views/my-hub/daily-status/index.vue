<script setup lang="ts">
import { onActivated, onMounted } from 'vue';

import { usePreferences } from '@vben/preferences';

import {
  BarChartOutlined,
  CalendarOutlined,
  CloseOutlined,
  LeftOutlined,
  LoadingOutlined,
  ReloadOutlined,
  RightOutlined,
} from '@ant-design/icons-vue';
import { message } from 'ant-design-vue';

import { shortDate, weekdays } from './model';
import StatusDistribution from './StatusDistribution.vue';
import StatusEditor from './StatusEditor.vue';
import StatusSticker from './StatusSticker.vue';
import { useDailyStatus } from './useDailyStatus';

defineOptions({ name: 'DailyStatus' });

const { isDark } = usePreferences();
const ds = useDailyStatus(isDark, (note) => message.info(note));
onMounted(ds.refresh);
onActivated(() => {
  if (ds.ready && !ds.loading && !ds.saving) void ds.refresh();
});
</script>

<template>
  <main class="daily">
    <header class="toolbar">
      <div class="heading">
        <button
          v-if="ds.stats"
          type="button"
          class="back"
          aria-label="返回月历"
          @click="ds.toggleStats"
        >
          <LeftOutlined />
        </button>
        <h1>{{ ds.stats ? '状态统计' : '每日状态' }}</h1>
      </div>
      <div v-if="ds.stats" class="switcher">
        <button
          type="button"
          :aria-pressed="!ds.annual"
          @click="ds.setAnnual(false)"
        >
          月
        </button>
        <button
          type="button"
          :aria-pressed="ds.annual"
          @click="ds.setAnnual(true)"
        >
          年
        </button>
      </div>
      <div v-else class="actions">
        <span v-if="ds.batch" class="range-label" aria-live="polite">
          <LoadingOutlined v-if="ds.previewing" />
          {{
            ds.start
              ? `${shortDate(
                  ds.start,
                  ds.start.slice(0, 4) !== ds.year,
                )} 起 · 选择结束日`
              : '选择开始日'
          }}
        </span>
        <button v-else type="button" aria-label="统计" @click="ds.toggleStats">
          <BarChartOutlined />统计
        </button>
        <button
          type="button"
          :aria-label="ds.batch ? '取消批量' : '批量'"
          :aria-pressed="ds.batch"
          @click="ds.toggleBatch"
        >
          <CloseOutlined v-if="ds.batch" />
          <CalendarOutlined v-else />
          {{ ds.batch ? '取消' : '批量' }}
        </button>
      </div>
    </header>
    <div class="panels" :class="{ statistics: ds.stats }">
      <section class="panel main-panel">
        <header class="panel-title">
          <div>
            <h2>{{ ds.periodTitle }}</h2>
            <small v-if="!ds.annual">{{ ds.year }}年</small>
          </div>
          <div class="controls">
            <LoadingOutlined
              v-if="ds.loading && ds.ready"
              aria-label="刷新中"
            />
            <button
              v-if="ds.error && ds.ready"
              type="button"
              aria-label="重试"
              @click="ds.refresh"
            >
              <ReloadOutlined />
            </button>
            <button type="button" class="today" @click="ds.goToday">
              {{ ds.annual ? '今年' : ds.stats ? '本月' : '今天' }}
            </button>
            <button
              type="button"
              :aria-label="ds.annual ? '上一年' : '上个月'"
              @click="ds.move(-1)"
            >
              <LeftOutlined />
            </button>
            <button
              type="button"
              :aria-label="ds.annual ? '下一年' : '下个月'"
              @click="ds.move(1)"
            >
              <RightOutlined />
            </button>
          </div>
        </header>
        <template v-if="ds.stats">
          <StatusDistribution v-if="ds.ready" :state="ds" />
          <div
            v-else
            class="distribution-placeholder"
            :class="{ pulse: ds.loading }"
          ></div>
        </template>
        <div v-else class="calendar" :aria-busy="ds.loading" aria-label="月历">
          <div class="weekdays">
            <span v-for="day in weekdays" :key="day">{{ day }}</span>
          </div>
          <div class="dates" :style="{ '--rows': ds.cells.length / 7 }">
            <div v-for="cell in ds.cells" :key="cell.value" class="date-cell">
              <button
                v-if="!cell.outside"
                type="button"
                class="day"
                :class="{
                  weekend: cell.weekend,
                  active: cell.active,
                  now: cell.today,
                }"
                :aria-label="cell.label"
                :aria-pressed="cell.active"
                :aria-current="cell.today ? 'date' : undefined"
                :title="cell.label"
                :disabled="!ds.ready"
                @click="ds.pickDay(cell.value)"
              >
                <span class="number">{{ cell.day }}</span>
                <span
                  v-if="ds.loading && !ds.ready"
                  class="placeholder pulse"
                ></span>
                <template v-else-if="cell.record">
                  <StatusSticker
                    v-if="cell.record.stickerKey"
                    :code="cell.record.stickerKey"
                  />
                  <span class="word">{{ cell.record.statusText }}</span>
                </template>
              </button>
            </div>
          </div>
        </div>
        <div v-if="!ds.ready && ds.error" class="failure">
          <span>{{ ds.error }}</span>
          <button type="button" @click="ds.refresh">
            <ReloadOutlined />重试
          </button>
        </div>
      </section>
      <section v-if="ds.stats" class="panel detail">
        <header class="panel-title">
          <h3>{{ ds.annual ? '每月分布' : '日期分布' }}</h3>
          <button
            v-if="ds.filter"
            type="button"
            class="reset"
            @click="ds.selectFilter('')"
          >
            <span>{{ ds.filter }}</span> · 全部 <CloseOutlined />
          </button>
          <small v-else>{{ ds.summary.rows.length }} 种状态</small>
        </header>
        <div v-if="ds.annual" class="year-grid" :class="{ pulse: !ds.ready }">
          <button
            v-for="tile in ds.yearTiles"
            :key="tile.month"
            type="button"
            class="tile"
            :class="{
              current:
                ds.year === ds.today.slice(0, 4) &&
                tile.month === Number(ds.today.slice(5, 7)),
            }"
            :aria-label="`${tile.month}月，${ds.filter || '已记录'} ${
              tile.count
            } 天`"
            @click="ds.drillMonth(tile.month)"
          >
            <span class="tile-label">
              <small>{{ tile.month }}月</small>
              <span
                ><b>{{ tile.count }}</b> 天</span
              >
            </span>
            <span class="track">
              <i
                v-for="bar in tile.bars"
                :key="bar.text"
                :style="{ width: bar.width, background: bar.color }"
              ></i>
            </span>
          </button>
        </div>
        <template v-else>
          <div class="weekdays">
            <span v-for="day in weekdays" :key="day">{{ day }}</span>
          </div>
          <div class="map" :class="{ pulse: !ds.ready }">
            <div v-for="cell in ds.cells" :key="cell.value">
              <button
                v-if="!cell.outside"
                type="button"
                :title="cell.label"
                :aria-label="cell.label"
                :class="{ hit: cell.hit, now: cell.today }"
                :disabled="!ds.ready"
                @click="ds.pickDay(cell.value)"
              >
                <span
                  :style="
                    !cell.hit && cell.color
                      ? { backgroundColor: `${cell.color}45` }
                      : {}
                  "
                  >{{ cell.day }}</span
                >
              </button>
            </div>
          </div>
        </template>
      </section>
    </div>
    <StatusEditor :state="ds" />
  </main>
</template>

<style scoped src="./calendar.css"></style>
