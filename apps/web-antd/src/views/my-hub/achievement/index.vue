<script setup lang="ts">
import type { Filter } from './model';

import { computed, ref, watch } from 'vue';

import {
  ReloadOutlined,
  SearchOutlined,
  StarFilled,
} from '@ant-design/icons-vue';
import { Button, Empty, Input, Select } from 'ant-design-vue';

import BadgeArt from './BadgeArt.vue';
import BadgeDetail from './BadgeDetail.vue';
import {
  earned,
  groupBadges,
  label,
  nearing,
  progress,
  recent,
  subtitle,
} from './model';
import { useAchievements } from './useAchievements';

const {
  albumLock,
  unlockAlbum,
  data,
  items,
  loading,
  warning,
  selected,
  detail,
  toggleFavorite,
  toggleWear,
  savingWear,
  favorites,
  show,
  load,
} = useAchievements();
const history = ref(false);
const category = ref('');
const filter = ref<Filter>('all');
const query = ref('');
const categories = computed(() => [
  { label: '全部分类', value: '' },
  ...[...new Set(items.value.map((b) => b.category))].map((value) => ({
    value,
    label: value,
  })),
]);
watch(categories, (options) => {
  if (data.value && !options.some((option) => option.value === category.value)) {
    category.value = '';
  }
});
const filters = [
  { label: '全部状态', value: 'all' },
  { label: '已解锁', value: 'unlocked' },
  { label: '未解锁', value: 'locked' },
  { label: '已收藏', value: 'favorite' },
];
const regular = computed(() => items.value.filter((item) => !item.hidden));
const unlocked = computed(() => recent(regular.value));
const upcoming = computed(() => nearing(regular.value));
const groups = computed(() =>
  groupBadges(
    items.value,
    history.value,
    category.value,
    history.value ? 'all' : filter.value,
    favorites.value,
    query.value,
  ),
);
const highlights = computed(() => [
  { title: '最近解锁', badges: unlocked.value.slice(0, 3), empty: '暂无解锁' },
  { title: '即将达成', badges: upcoming.value, empty: '暂无进度' },
]);
const overall = computed(() =>
  regular.value.length > 0 ? unlocked.value.length / regular.value.length : 0,
);
const hasContent = computed(() => !!data.value && items.value.length > 0);
const syncPending = computed(
  () => loading.value || (!!data.value?.refreshing && !warning.value),
);
</script>

<template>
  <section
    class="album text-foreground"
    aria-label="成就图鉴"
    :aria-busy="syncPending"
  >
    <div class="head">
      <h1>成就图鉴</h1>
      <div
        class="update text-muted-foreground"
        role="status"
        :title="warning || undefined"
      >
        <span v-if="warning" class="text-destructive">{{ warning }}</span>
        <span v-else-if="data?.updatedAt">{{ data.updatedAt }}</span>
      </div>
      <Button
        v-if="!albumLock"
        type="text"
        :title="warning ? '重试' : '刷新'"
        :aria-label="warning ? '重试' : '刷新'"
        :loading="syncPending"
        @click="load()"
      >
        <template #icon><ReloadOutlined /></template>
      </Button>
    </div>

    <div v-if="albumLock" class="blank bg-card">
      <Button @click="unlockAlbum">解锁图鉴</Button>
    </div>
    <div v-else-if="!data && warning" class="blank bg-card">
      <Empty description="暂时无法获取成就">
        <Button @click="load()">重试</Button>
      </Empty>
    </div>
    <div v-else-if="data && !hasContent" class="blank bg-card">
      <Empty description="暂无可展示的成就" />
    </div>
    <template v-else>
      <div v-if="!data || regular.length > 0" class="overview bg-card">
        <div class="summary">
          <div class="numbers">
            <strong>{{ data ? unlocked.length : '—' }}</strong
            ><span class="text-muted-foreground">
              / {{ data ? regular.length : '—' }} 枚</span
            >
          </div>
          <div class="bar">
            <span :style="{ width: `${overall * 100}%` }"></span>
          </div>
          <small class="text-muted-foreground"
            >已解锁 {{ data ? `${Math.floor(overall * 100)}%` : '—' }}</small
          >
        </div>
        <div v-for="row in highlights" :key="row.title" class="highlights">
          <h2>{{ row.title }}</h2>
          <div v-if="!data" class="strip" aria-hidden="true">
            <span v-for="n in 3" :key="n" class="mock-mini bg-muted"></span>
          </div>
          <div v-else-if="row.badges.length > 0" class="strip">
            <button
              v-for="badge in row.badges"
              :key="badge.code"
              type="button"
              class="mini"
              :aria-label="label(badge)"
              :title="`${label(badge)} · ${subtitle(badge)}`"
              @click="show(badge)"
            >
              <BadgeArt :badge="badge" />
              <StarFilled
                v-if="earned(badge) && favorites.has(badge.code)"
                class="favorite"
                aria-label="已收藏"
              />
            </button>
          </div>
          <div v-else class="strip text-muted-foreground">{{ row.empty }}</div>
        </div>
      </div>
      <div class="toolbar">
        <div class="tabs bg-muted">
          <button
            type="button"
            :aria-pressed="!history"
            @click="history = false"
          >
            图鉴
          </button>
          <button type="button" :aria-pressed="history" @click="history = true">
            历程
          </button>
        </div>
        <Input
          v-model:value="query"
          placeholder="搜索成就"
          aria-label="搜索成就"
          allow-clear
          class="search"
        >
          <template #prefix>
            <SearchOutlined class="text-muted-foreground" />
          </template>
        </Input>
        <Select
          v-model:value="category"
          aria-label="分类"
          :options="categories"
          class="categories"
        />
        <Select
          v-if="!history"
          v-model:value="filter"
          aria-label="状态"
          :options="filters"
          class="statuses"
        />
      </div>

      <div v-if="!data" class="group bg-card" aria-label="加载成就">
        <div class="heading"><span class="mock-heading bg-muted"></span></div>
        <div class="pins" aria-hidden="true">
          <div v-for="n in 10" :key="n" class="pin">
            <span class="mock-art bg-muted"></span>
            <span class="mock-title bg-muted"></span>
            <span class="mock-subtitle bg-muted"></span>
          </div>
        </div>
      </div>
      <div v-else-if="groups.length === 0" class="blank bg-card">
        <Empty
          :description="history ? '暂无匹配的解锁记录' : '暂无匹配的成就'"
        />
      </div>
      <section
        v-for="group in groups"
        v-else
        :key="group.title"
        :aria-label="group.title"
        class="group bg-card"
      >
        <div class="heading">
          <h2>{{ group.title }}</h2>
          <span class="text-muted-foreground">{{
            group.earnedCount === null
              ? `${group.rows.length} 枚`
              : `${group.earnedCount} / ${group.rows.length}`
          }}</span>
        </div>
        <div class="pins">
          <button
            v-for="badge in group.rows"
            :key="badge.code"
            class="pin"
            type="button"
            :data-code="badge.code"
            @click="show(badge)"
          >
            <span class="badge-frame">
              <BadgeArt :badge="badge" />
              <StarFilled
                v-if="earned(badge) && favorites.has(badge.code)"
                class="favorite"
                aria-label="已收藏"
              />
            </span>
            <span class="name">
              {{ label(badge) }}
              <span v-if="earned(badge)" class="sr-only">已解锁</span>
            </span>
            <span class="sub text-muted-foreground">
              <span
                v-if="earned(badge) && data?.wornCode === badge.code"
                class="text-primary"
                >佩戴中 · </span
              >
              {{ history && badge.hidden ? '隐藏成就 · ' : '' }}{{ subtitle(badge) }}
            </span>
            <span v-if="!earned(badge) && progress(badge) !== null" class="bar"
              ><span
                :style="{ width: `${(progress(badge) ?? 0) * 100}%` }"
              ></span
            ></span>
          </button>
        </div>
      </section>
    </template>
    <BadgeDetail
      v-if="detail"
      :key="detail.code"
      :badge="detail"
      :favorite="favorites.has(detail.code)"
      :worn="data?.wornCode === detail.code"
      :saving-wear="savingWear"
      @close="selected = ''"
      @favorite="toggleFavorite(detail)"
      @wear="toggleWear(detail)"
    />
  </section>
</template>

<style scoped>
.album {
  max-width: 1360px;
  padding: 16px 24px 32px;
  margin: auto;
  container-type: inline-size;
}

.head,
.heading,
.toolbar,
.strip,
.tabs {
  display: flex;
  align-items: center;
  gap: 12px;
}

h1,
h2 {
  margin: 0;
  font-weight: 600;
}

h1 {
  font-size: 21px;
  white-space: nowrap;
}

h2 {
  font-size: 16px;
}

.head {
  margin-bottom: 16px;
}

.update {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  margin-left: auto;
  text-align: right;
  font-size: 12px;
}

.overview,
.blank,
.group {
  border-radius: 18px;
}

.overview {
  display: grid;
  grid-template-columns: minmax(175px, 0.85fr) 1fr 1fr;
  align-items: center;
  gap: 24px;
  padding: 18px 28px;
  background-image: linear-gradient(
    110deg,
    rgb(220 160 56 / 12%),
    transparent 60%
  );
}

.summary {
  max-width: 280px;
}

.numbers {
  display: flex;
  align-items: baseline;
  gap: 8px;
  line-height: 1.1;
}

.numbers strong {
  font:
    600 40px/1.2 Georgia,
    serif;
  color: hsl(var(--foreground));
}

.bar {
  display: block;
  overflow: hidden;
  height: 6px;
  border-radius: 8px;
  background: hsl(var(--muted-foreground) / 16%);
}

.bar span {
  display: block;
  height: 100%;
  background: linear-gradient(90deg, #b4742b, #e7b550);
  border-radius: inherit;
}

.summary .bar {
  margin: 10px 0 6px;
}

.highlights {
  min-width: 0;
}

.highlights h2 {
  font-size: 14px;
}

.strip {
  gap: clamp(6px, 1vw, 18px);
  height: 80px;
  margin-top: 6px;
  font-size: 13px;
}

.mini,
.mock-mini {
  position: relative;
  width: min(28%, 74px);
  aspect-ratio: 1;
}

.mini .badge-art,
.badge-frame .badge-art {
  width: 100%;
}

.toolbar {
  margin: 20px 0;
  flex-wrap: wrap;
}

.tabs {
  padding: 3px;
  border-radius: 10px;
  gap: 0;
}

.tabs button {
  padding: 5px 18px;
  font-size: 14px;
  border-radius: 8px;
}

.tabs button[aria-pressed='true'] {
  font-weight: 600;
  color: #875511;
  background: #faeacd;
}

.dark .tabs button[aria-pressed='true'] {
  color: #f7c77d;
  background: #503716;
}

.search {
  width: 210px;
  margin-left: auto;
}

.categories {
  width: 174px;
}

.statuses {
  width: 120px;
}

.group {
  padding: 20px 24px;
  margin-bottom: 16px;
}

.heading {
  margin-bottom: 12px;
  gap: 10px;
  min-height: 24px;
  font-size: 13px;
}

.pins {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(135px, 1fr));
  gap: 10px;
}

.pin {
  display: flex;
  align-items: center;
  flex-direction: column;
  gap: 6px;
  padding: 12px 4px 20px;
  border-radius: 14px;
  overflow-wrap: anywhere;
  min-width: 0;
}

.pin:hover,
.pin:focus-visible {
  background: hsl(var(--muted) / 68%);
}

@media (prefers-reduced-motion: no-preference) {
  .mini:hover .badge-art,
  .pin:hover .badge-art {
    transform: translateY(-3px);
  }
}

.badge-frame {
  position: relative;
}

.favorite {
  position: absolute;
  top: 0;
  right: 0;
  padding: 2px;
  font-size: 14px;
  color: #bf7b18;
  background: hsl(var(--card));
  border-radius: 50%;
}

.name,
.mock-title {
  font-size: 14px;
  line-height: 20px;
  font-weight: 500;
}

.sub,
.mock-subtitle {
  font-size: 12px;
  line-height: 18px;
}

.pin .bar {
  width: 62%;
  height: 4px;
  margin-bottom: -10px;
}

.blank {
  display: grid;
  place-content: center;
  min-height: 260px;
}

.mock-art,
.mock-mini {
  border-radius: 50%;
}

.badge-frame,
.mock-art {
  width: clamp(74px, 7vw, 94px);
  max-width: 100%;
  aspect-ratio: 1;
}

.mock-heading,
.mock-title,
.mock-subtitle {
  width: 66px;
  height: 20px;
  border-radius: 5px;
}

.mock-subtitle {
  width: 52px;
  height: 18px;
}

@container (max-width:760px) {
  .toolbar {
    display: grid;
    grid-template-columns: auto 1fr;
  }

  .categories,
  .statuses,
  .search {
    width: 100%;
    min-width: 0;
  }

  .overview {
    gap: 18px;
    padding: 18px;
  }

  .pins {
    grid-template-columns: repeat(auto-fill, minmax(108px, 1fr));
  }
}

@container (max-width:600px) {
  .summary {
    grid-column: 1/-1;
    display: flex;
    align-items: center;
    gap: 12px;
    max-width: none;
  }

  .summary .bar {
    flex: 1;
  }

  .numbers strong {
    font-size: 30px;
  }

  .overview {
    grid-template-columns: 1fr 1fr;
    padding: 14px;
    gap: 14px;
  }

  .strip {
    height: 55px;
    gap: 5px;
  }

  .mini,
  .mock-mini {
    width: min(31%, 54px);
  }

  .tabs button {
    padding: 5px 13px;
  }

  .pins {
    gap: 8px;
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .group {
    padding: 14px 10px;
  }

  .heading {
    padding-left: 4px;
  }

  .toolbar {
    margin: 14px 0;
    gap: 8px;
  }

  .name,
  .mock-title {
    font-size: 13px;
  }

  .pin {
    padding-inline: 1px;
  }

  .sub {
    font-size: 11px;
  }
}

@media (max-width: 768px) {
  .album {
    padding: 12px;
  }
}
</style>
