<script setup lang="ts">
import { computed } from 'vue';

import BusinessCardSkeleton, {
  businessSkeleton,
} from './BusinessCardSkeleton.vue';

const props = defineProps<{ kind: string; retry?: () => void }>();
const calendar = computed(() =>
  ['expense', 'finance', 'income'].includes(props.kind),
);
const fixed = computed(() =>
  ['links', 'weread', 'weread-stats'].includes(props.kind),
);
const media = computed(
  () => props.kind === 'reading' || props.kind === 'movie',
);
const rows = computed(() => businessSkeleton(props.kind));
</script>

<template>
  <div
    class="relative flex min-w-0 flex-col"
    :class="[
      kind === 'time'
        ? 'size-full'
        : 'rounded-xl border border-border bg-card px-2.5 pb-2.5 sm:px-3 sm:pb-3',
      calendar
        ? 'h-[250px] lg:h-[280px]'
        : fixed
          ? 'h-[240px] sm:h-[250px] lg:h-[280px]'
          : kind !== 'time' && 'md:h-[250px] lg:h-[280px]',
    ]"
    :aria-busy="!retry"
  >
    <div
      v-if="kind !== 'time'"
      class="flex h-11 shrink-0 items-center justify-between"
      :class="{ invisible: retry }"
      aria-hidden="true"
    >
      <span class="h-4 w-20 rounded bg-muted"></span>
      <span class="size-5 rounded-full bg-muted"></span>
    </div>
    <div
      class="flex min-h-0 flex-col"
      :class="[
        { invisible: retry },
        kind === 'time' || fixed || calendar ? 'flex-1' : 'md:flex-1',
      ]"
      aria-hidden="true"
    >
      <div
        v-if="kind === 'time'"
        class="flex h-full items-center justify-around gap-4 p-2"
      >
        <span class="h-full w-2 rounded-full bg-muted"></span>
        <span
          class="size-20 rounded-full border-[14px] border-muted sm:size-28"
        ></span>
        <span class="grid h-full w-2/5 grid-rows-4 gap-3 py-2">
          <span v-for="i in 4" :key="i" class="rounded bg-muted"></span>
        </span>
      </div>
      <div v-else-if="calendar" class="grid flex-1 grid-cols-7 gap-1 pt-6">
        <span v-for="i in 35" :key="i" class="rounded bg-muted"></span>
      </div>
      <div
        v-else-if="kind === 'links'"
        class="grid flex-1 grid-cols-5 grid-rows-3 place-items-center"
      >
        <span
          v-for="i in 15"
          :key="i"
          class="size-8 rounded-xl bg-muted"
        ></span>
      </div>
      <div
        v-else-if="kind === 'weread-stats'"
        class="flex flex-1 items-end gap-1 py-3"
      >
        <span
          v-for="i in 14"
          :key="i"
          class="flex-1 rounded bg-muted"
          :style="{ height: `${25 + ((i * 17) % 60)}%` }"
        ></span>
      </div>
      <div
        v-else-if="media || kind === 'weread'"
        class="flex gap-2 overflow-hidden pt-2"
        :class="
          media
            ? 'my-auto h-[152px] md:h-[188px] lg:h-[218px]'
            : 'h-36 justify-around'
        "
      >
        <span
          v-for="i in media ? 6 : 3"
          :key="i"
          class="aspect-[2/3] rounded bg-muted"
          :class="{ 'shrink-0': media }"
        ></span>
      </div>
      <BusinessCardSkeleton
        v-else
        :count="rows.count"
        :row-height="
          kind === 'membership'
            ? 'var(--pending-member-height)'
            : rows.rowHeight
        "
        :class="{ 'member-placeholder': kind === 'membership' }"
        :goal="kind === 'goal'"
      />
    </div>
    <button
      v-if="retry"
      type="button"
      class="absolute inset-0 text-sm text-muted-foreground"
      @click="retry"
    >
      加载失败，重试
    </button>
  </div>
</template>

<style scoped>
.member-placeholder {
  --pending-member-height: 56px;
}

@media (min-width: 640px) {
  .member-placeholder {
    /* 与会员列表共用卡面高度，扣除标题、边框和底部内边距后均分四行。 */
    --pending-member-height: calc((280px - 46px - 12px) / 4);
  }
}

@media (min-width: 768px) and (max-width: 1023px) {
  .member-placeholder {
    --pending-member-height: 48px;
  }
}
</style>
