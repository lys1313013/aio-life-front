<script setup lang="ts">
import type { RankingBadgeVO } from '#/api/payload';
import type { RankingMedia } from '#/api/rankings';

import { computed } from 'vue';
import { RouterLink, useRoute } from 'vue-router';

import { getTabKey } from '@vben/stores';

import { top250Names } from '#/api/rankings';

const props = defineProps<{
  media: RankingMedia;
  rankings?: null | RankingBadgeVO[];
  workId?: null | string;
  wrapName?: boolean;
}>();

const route = useRoute();
const badges = computed(() =>
  (props.rankings ?? []).map((badge) => ({
    ...badge,
    to:
      badge.name === top250Names[props.media] &&
      badge.rankingListId &&
      props.workId
        ? {
            path: route.path,
            query: {
              ...route.query,
              pageKey: getTabKey(route),
              top250: badge.rankingListId,
              workId: props.workId,
            },
          }
        : undefined,
  })),
);
</script>

<template>
  <component
    :is="badge.to ? RouterLink : 'span'"
    v-for="badge in badges"
    :key="badge.rankingListId ?? badge.name ?? ''"
    :to="badge.to"
    class="ranking-badge"
    :class="{
      'ranking-badge-link': badge.to,
      'ranking-badge-wrap-name': wrapName,
    }"
    :title="badge.name ?? ''"
    @click="badge.to && $event.stopPropagation()"
  >
    <strong v-if="badge.rank != null">No.{{ badge.rank }}</strong>
    <span>{{ badge.name }}</span>
  </component>
</template>

<style scoped>
.ranking-badge {
  display: inline-flex;
  align-items: center;
  max-width: 100%;
  margin-top: 4px;
  border-radius: 3px;
  background: #ffe298;
  color: #624407;
  font-size: var(--ranking-badge-font-size, 10px);
  line-height: 16px;
}

.ranking-badge strong {
  flex: none;
  padding: 0 4px;
  background: #ffd365;
  border-radius: 3px;
}

.ranking-badge span {
  padding: 0 4px;
}

.ranking-badge-link:hover span {
  text-decoration: underline;
}

.ranking-badge-link:focus-visible {
  outline: 2px solid hsl(var(--ring));
  outline-offset: 2px;
}

.dark .ranking-badge {
  background: #46381e;
  color: #ffdc96;
}

.dark .ranking-badge strong {
  background: #624407;
}

.ranking-badge:not(.ranking-badge-wrap-name) span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ranking-badge-wrap-name {
  align-items: stretch;
}

.ranking-badge-wrap-name strong {
  display: flex;
  align-items: center;
}

.ranking-badge-wrap-name span {
  min-width: 0;
  overflow-wrap: anywhere;
}
</style>
