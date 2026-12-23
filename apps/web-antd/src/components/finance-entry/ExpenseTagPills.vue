<script setup lang="ts">
import type { ExpenseTag } from '#/api/core/expense-tag';
import { Tag, Tooltip } from 'ant-design-vue';
import { getCategoryIcon } from '#/utils/dict-icon';
defineProps<{ tags?: ExpenseTag[] }>();
</script>
<template>
  <div v-if="tags?.length" class="flex min-w-0 items-center gap-1">
    <Tag
      v-for="tag in tags.slice(0, 2)"
      :key="tag.id"
      :color="tag.color || undefined"
      class="!m-0 inline-flex min-w-0 items-center gap-1"
      :title="tag.name"
    >
      <component
        :is="getCategoryIcon(tag.icon)"
        v-if="tag.icon"
        class="shrink-0"
      />
      <span class="truncate">{{ tag.name }}</span>
    </Tag>
    <Tooltip
      v-if="tags.length > 2"
      :title="
        tags
          .slice(2)
          .map((tag) => tag.name)
          .join('、')
      "
    >
      <span class="cursor-help text-xs text-muted-foreground"
        >+{{ tags.length - 2 }}</span
      >
    </Tooltip>
  </div>
</template>
