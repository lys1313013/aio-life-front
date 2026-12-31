<script setup lang="ts">
import type { Collection } from './engine/collection';
import type { Start } from './engine/editor';
import type { Filters, Look } from './engine/model';

import { computed, ref } from 'vue';

import { EllipsisOutlined, SearchOutlined } from '@ant-design/icons-vue';
import {
  Dropdown,
  Empty,
  Input,
  Menu,
  MenuItem,
  Popconfirm,
  Select,
  Spin,
} from 'ant-design-vue';

import { outfitApi } from '#/api/wardrobe/outfits';
import ItemOrderButton from '#/components/ItemOrderButton.vue';
import ItemPreferenceStatus from '#/components/ItemPreferenceStatus.vue';
import { itemRating } from '#/constants/item-rating';

import {
  outfitOrderRow,
  readLook,
  seasonNames,
  summary,
  toggle,
} from './engine/model';
import OutfitBoard from './OutfitBoard.vue';

const props = defineProps<{ related: string; shelf: Collection }>();
const emit = defineEmits<{ clear: []; open: [start: Start] }>();
const confirming = ref('');
const orderRows = computed(() =>
  props.shelf.rows.map((look) => outfitOrderRow(look)),
);
async function loadOrderPage(page: number) {
  const result = await outfitApi.page({
    ...props.shelf.filters,
    page,
    pageSize: props.shelf.pageSize,
  });
  if (!Array.isArray(result.items)) throw new Error('搭配列表异常');
  return {
    items: result.items.map((row) => outfitOrderRow(readLook(row))),
    total: result.total,
  };
}
function applyOrder(rows: ReturnType<typeof outfitOrderRow>[]) {
  props.shelf.ordered(rows.map((row) => row.look));
}
const sortOptions = [
  { value: 'RATING_DESC', label: '喜爱度从高到低' },
  { value: 'RATING_ASC', label: '喜爱度从低到高' },
];
function sort(value: unknown) {
  const choice = sortOptions.find((row) => row.value === value);
  props.shelf.filter({ sort: choice?.value as Filters['sort'] });
}
async function remove(row: Look) {
  confirming.value = '';
  try {
    await props.shelf.remove(row);
  } catch {
    /* 请求客户端显示错误，保留卡片供重试。 */
  }
}
</script>
<template>
  <div class="shelf">
    <div class="filters">
      <button
        v-if="shelf.filters.itemId"
        type="button"
        class="related"
        aria-label="清除关联衣物"
        @click="emit('clear')"
      >
        {{ related }} ×
      </button>
      <div class="options">
        <button
          v-for="s in seasonNames"
          :key="s"
          type="button"
          :aria-pressed="!!shelf.filters.season?.includes(s)"
          @click="
            shelf.filter({ season: toggle(shelf.filters.season ?? [], s) })
          "
        >
          {{ s }}
        </button>
      </div>
      <Select
        aria-label="搭配排序"
        class="sort"
        :options="sortOptions"
        :value="shelf.filters.sort"
        allow-clear
        placeholder="列表顺序"
        @update:value="sort"
      />
      <ItemOrderButton
        label="搭配"
        resource="/wardrobe/outfits"
        :items="orderRows"
        :last-page="shelf.page"
        :page-size="shelf.pageSize"
        :total="shelf.total"
        :load-page="loadOrderPage"
        :disabled="
          shelf.pending || !!shelf.failure || shelf.removing.length > 0
        "
        :temporary-sort="!!shelf.filters.sort"
        @ordered="applyOrder"
      >
        <template #cover="{ row }">
          <span class="size-11 shrink-0" aria-hidden="true">
            <OutfitBoard :look="row.look" />
          </span>
        </template>
        <template #default="{ row }">{{ row.detail }}</template>
      </ItemOrderButton>
      <Input
        class="search"
        allow-clear
        :maxlength="100"
        placeholder="搜索搭配、场景或衣物"
        :value="shelf.filters.keyword"
        @update:value="shelf.filter({ keyword: $event }, true)"
      >
        <template #prefix><SearchOutlined /></template>
      </Input>
    </div>
    <div
      v-if="shelf.scenes.length > 0"
      class="scenes"
      role="group"
      aria-label="场景筛选"
    >
      <button
        v-for="s in ['', ...shelf.scenes]"
        :key="s"
        type="button"
        :aria-pressed="
          s ? !!shelf.filters.scene?.includes(s) : !shelf.filters.scene?.length
        "
        @click="shelf.toggleScene(s)"
      >
        {{ s || '全部' }}
      </button>
    </div>
    <div class="results" :aria-busy="shelf.pending">
      <div
        v-if="!shelf.loaded && (shelf.pending || shelf.failure)"
        class="looks"
        :class="{ invisible: shelf.failure }"
        aria-hidden="true"
      >
        <div
          v-for="i in 4"
          :key="i"
          class="skeleton image-loading-shimmer"
        ></div>
      </div>
      <Spin v-else-if="shelf.pending" class="indicator" size="small" />
      <Empty
        v-if="shelf.loaded && shelf.rows.length === 0"
        description="暂无搭配"
        class="py-20"
      />
      <div v-if="shelf.rows.length > 0" class="looks">
        <article v-for="row in shelf.rows" :key="row.id" class="look">
          <button
            type="button"
            class="open"
            :aria-label="`打开搭配${row.name}`"
            :aria-description="
              row.rating > 0
                ? `${itemRating.label} ${row.rating} 颗红心`
                : undefined
            "
            :disabled="shelf.removing.includes(row.id)"
            @click="emit('open', { id: row.id })"
          >
            <OutfitBoard :look="row" />
            <strong v-if="row.name">{{ row.name }}</strong>
            <span
              class="summary"
              :title="summary(row)"
              :class="{ 'mt-3': !row.name }"
              >{{ summary(row) }}</span
            >
            <ItemPreferenceStatus :rating="row.rating" />
          </button>
          <Popconfirm
            :open="confirming === row.id"
            :title="row.name ? `删除「${row.name}」？` : '删除这套搭配？'"
            ok-text="删除"
            cancel-text="取消"
            @cancel="confirming = ''"
            @confirm="remove(row)"
            @open-change="!$event && (confirming = '')"
          >
            <Dropdown :trigger="['click']" placement="bottomRight">
              <button
                type="button"
                class="more"
                :aria-label="`${row.name || '搭配'}更多操作`"
                :disabled="shelf.removing.includes(row.id)"
              >
                <Spin
                  v-if="shelf.removing.includes(row.id)"
                  size="small"
                /><EllipsisOutlined v-else />
              </button>
              <template #overlay>
                <Menu>
                  <MenuItem key="edit" @click="emit('open', { id: row.id })">
                    编辑
                  </MenuItem>
                  <MenuItem
                    key="copy"
                    @click="emit('open', { id: row.id, copy: true })"
                  >
                    复制为新搭配
                  </MenuItem>
                  <MenuItem key="delete" danger @click="confirming = row.id">
                    删除
                  </MenuItem>
                </Menu>
              </template>
            </Dropdown>
          </Popconfirm>
        </article>
      </div>
      <div
        :class="
          shelf.loaded
            ? 'py-5 text-center'
            : 'absolute inset-0 flex items-center justify-center'
        "
      >
        <button v-if="shelf.failure" type="button" @click="shelf.retry">
          重试加载
        </button>
        <button
          v-else-if="shelf.hasMore"
          type="button"
          :disabled="shelf.pending"
          @click="shelf.more"
        >
          加载更多
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.shelf {
  padding-bottom: 72px;
}
.filters,
.options,
.scenes {
  display: flex;
  align-items: center;
  gap: 9px;
  flex-wrap: wrap;
}
.filters {
  margin: 0 0 14px;
  gap: 14px;
}
.search {
  width: min(280px, 100%);
  margin-left: auto;
}
.sort {
  width: 152px;
}
.options button,
.related {
  padding: 6px 14px;
  border-radius: 10px;
  background: hsl(var(--card));
}
.related {
  max-width: 190px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.options button[aria-pressed='true'] {
  color: hsl(var(--background));
  background: hsl(var(--foreground));
}
.scenes {
  flex-wrap: nowrap;
  overflow: auto;
  gap: 22px;
  margin-bottom: 14px;
}
.scenes button {
  white-space: nowrap;
  padding: 7px 3px;
  color: hsl(var(--muted-foreground));
  border-bottom: 2px solid transparent;
}
.scenes button[aria-pressed='true'] {
  color: hsl(var(--foreground));
  border-color: currentColor;
  font-weight: 600;
}
.results,
.look {
  position: relative;
}
.indicator {
  position: absolute;
  top: 8px;
  right: 8px;
  z-index: 5;
}
.looks {
  display: grid;
  gap: 18px;
  grid-template-columns: repeat(auto-fill, minmax(min(228px, 46%), 1fr));
}
.look,
.skeleton {
  min-width: 0;
  border-radius: 18px;
  background: hsl(var(--card));
  padding: 10px;
}
.skeleton {
  aspect-ratio: 1 / 1.2;
}
.look:hover {
  box-shadow: 0 4px 14px #0000000d;
}
.open {
  width: 100%;
  text-align: left;
  display: block;
}
.open strong,
.open .summary {
  display: block;
  padding-left: 3px;
  padding-right: 34px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.open strong {
  margin: 11px 0 3px;
}
.open .summary {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  white-space: normal;
  overflow-wrap: anywhere;
  font-size: 12px;
  color: hsl(var(--muted-foreground));
}
.more {
  display: grid;
  place-items: center;
  position: absolute;
  right: 5px;
  bottom: 12px;
  width: 36px;
  height: 36px;
  font-size: 21px;
}
@media (max-width: 740px) {
  .search {
    margin-left: 0;
    flex: 1;
    min-width: 180px;
  }
  .looks {
    gap: 10px;
  }
  .look {
    padding: 7px;
  }
  .filters {
    gap: 9px;
  }
}
</style>
