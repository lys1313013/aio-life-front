<script setup lang="ts">
import type { DailyStatus } from './useDailyStatus';

import { DownOutlined, UpOutlined } from '@ant-design/icons-vue';

const props = defineProps<{ state: DailyStatus }>();
const ds = props.state;
</script>

<template>
  <section class="distribution" aria-label="状态分布">
    <div class="breakdown" :class="{ empty: !ds.summary.total }">
      <div class="wheel">
        <svg viewBox="0 0 160 160" aria-hidden="true">
          <circle
            v-if="!ds.summary.total"
            cx="80"
            cy="80"
            r="66"
            fill="none"
            stroke="var(--fill)"
            stroke-width="18"
          />
          <path
            v-for="item in ds.summary.rows"
            :key="item.text"
            :d="item.path"
            :fill="item.color"
            :opacity="ds.filter && ds.filter !== item.text ? 0.18 : 1"
            @click="ds.selectFilter(item.text)"
          >
            <title>
              {{ item.text }} · {{ item.count }} 天 · {{ item.percent }}
            </title>
          </path>
        </svg>
        <div class="wheel-label">
          <div>
            <strong>{{
              ds.filter ? (ds.filtered?.count ?? 0) : ds.summary.total
            }}</strong>
            天
          </div>
          <span>{{ ds.filter || '已记录' }}</span>
        </div>
      </div>
      <div v-if="ds.summary.total" class="legend">
        <button
          v-for="row in ds.legend"
          :key="row.text"
          type="button"
          class="stat-button"
          :title="row.text"
          :aria-pressed="ds.filter === row.text"
          @click="ds.selectFilter(row.text)"
        >
          <span class="stat-word">
            <i :style="{ background: row.color }"></i>
            <span>{{ row.text }}</span>
          </span>
          <span class="stat-count">
            <span
              ><b>{{ row.count }}</b> 天</span
            >
            <small>{{ row.percent }}</small>
          </span>
        </button>
      </div>
    </div>
    <button
      v-if="ds.summary.rows.length > 6"
      type="button"
      class="expand"
      :aria-expanded="ds.expanded"
      @click="ds.expanded = !ds.expanded"
    >
      {{ ds.expanded ? '收起' : `全部 ${ds.summary.rows.length} 种` }}
      <UpOutlined v-if="ds.expanded" />
      <DownOutlined v-else />
    </button>
  </section>
</template>

<style scoped>
.distribution {
  container-type: inline-size;
}

.breakdown {
  display: flex;
  align-items: flex-start;
  gap: 4%;
  padding: 18px 0 4px;
}

.breakdown.empty {
  justify-content: center;
}

.wheel {
  width: 38%;
  max-width: 192px;
  position: relative;
  flex: none;
  align-self: flex-start;
}

svg {
  display: block;
  width: 100%;
}

path {
  cursor: pointer;
  transition: opacity 150ms;
}

path:hover {
  opacity: 0.78;
}

.wheel-label {
  pointer-events: none;
  position: absolute;
  inset: 19%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  line-height: 1.2;
  font-size: clamp(12px, 3cqw, 14px);
}

.wheel-label strong {
  font-size: clamp(22px, 8.4cqw, 40px);
  font-weight: 650;
  letter-spacing: -0.045em;
}

.wheel-label span {
  margin-top: 4px;
  max-width: 100%;
  color: var(--sub);
}

.legend {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  flex: 1;
  gap: 8px 4px;
  min-width: 0;
  align-self: center;
}

.stat-button {
  padding: 7px 8px;
  text-align: left;
  border-radius: 10px;
  line-height: 1.6;
}

.stat-button:hover {
  background: var(--fill);
}

.stat-button[aria-pressed='true'] {
  box-shadow: inset 0 0 0 1px var(--ink);
}

.stat-word,
.stat-count,
.expand {
  display: flex;
  align-items: center;
}

.stat-word {
  gap: 6px;
}

.stat-word i {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex: none;
}

.stat-word span,
.wheel-label span {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.stat-count {
  justify-content: space-between;
  font-size: 12px;
}

.stat-count b {
  font-size: 16px;
  font-weight: 600;
}

.stat-count small {
  font-size: 12px;
  color: var(--sub);
}

.expand {
  gap: 5px;
  margin: 10px auto 0;
  padding: 6px 10px;
  font-size: 13px;
  color: var(--sub);
}

@container (max-width: 390px) {
  .breakdown {
    gap: 2%;
    align-items: center;
  }

  .wheel {
    width: 37%;
    align-self: center;
  }

  .legend {
    gap: 5px 2px;
  }

  .stat-button {
    padding: 5px;
    font-size: 13px;
  }

  .stat-count small {
    font-size: 11px;
  }

  .stat-count b {
    font-size: 14px;
  }
}

@container (max-width: 306px) {
  .breakdown {
    flex-direction: column;
  }

  .wheel {
    width: 118px;
  }

  .legend {
    width: 100%;
  }
}
</style>
