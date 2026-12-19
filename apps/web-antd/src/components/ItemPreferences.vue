<script setup lang="ts">
import { HeartFilled, HeartOutlined } from '@ant-design/icons-vue';
import { Switch } from 'ant-design-vue';

const rating = defineModel<number>('rating', { default: 0 });
const isPinned = defineModel<number>('isPinned', { default: 0 });
</script>

<template>
  <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
    <div role="group" aria-label="喜爱度" class="flex items-center">
      <span class="mr-1">喜爱度</span>
      <button
        v-for="heart in 5"
        :key="heart"
        type="button"
        :aria-label="`喜爱度 ${heart} 颗红心`"
        :aria-pressed="rating === heart"
        class="flex h-11 w-8 items-center justify-center rounded-md text-lg hover:bg-muted"
        @click="rating = rating === heart ? 0 : heart"
      >
        <HeartFilled v-if="heart <= rating" class="text-rose-500" />
        <HeartOutlined v-else class="text-muted-foreground" />
      </button>
    </div>
    <div class="flex min-h-11 items-center gap-2">
      固定到首页
      <Switch
        :checked="isPinned === 1"
        aria-label="固定到首页"
        @update:checked="isPinned = $event ? 1 : 0"
      />
    </div>
  </div>
</template>
