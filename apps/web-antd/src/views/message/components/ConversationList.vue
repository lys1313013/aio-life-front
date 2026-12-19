<script setup lang="ts">
import { nextTick, watch } from 'vue';

import { formatDate } from '@vben/utils';

import { DeleteOutlined } from '@ant-design/icons-vue';
import { Avatar, Button, List, ListItem, Popconfirm } from 'ant-design-vue';

interface Conversation {
  userId: string;
  username: string;
  avatar?: string;
  lastMessage: string;
  time: string;
  unreadCount: number;
}

const props = defineProps<{
  conversations: Conversation[];
  deleting?: ReadonlySet<string>;
  hasMore?: boolean;
  loadError?: boolean;
  loading?: boolean;
  selectedUserId?: string;
}>();

const emit = defineEmits<{
  (e: 'select', userId: string): void;
  (e: 'delete', userId: string): void;
  (e: 'load-more'): void;
}>();

// Scroll to selected user
watch(
  () => props.selectedUserId,
  (newId) => {
    if (newId) {
      nextTick(() => {
        const el = document.getElementById(`conversation-${newId}`);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
      });
    }
  },
  { immediate: true },
);
</script>

<template>
  <div class="flex h-full flex-col">
    <div class="border-b border-border p-4 text-lg font-medium text-foreground">
      我的消息
    </div>
    <div class="min-h-0 flex-1 overflow-y-auto">
      <List item-layout="horizontal" :data-source="conversations">
        <template #renderItem="{ item }">
          <ListItem
            :id="`conversation-${item.userId}`"
            class="group !flex gap-1 !py-1 pl-2 pr-2 transition-colors hover:bg-accent"
            :class="{ 'bg-accent': selectedUserId === item.userId }"
          >
            <button
              type="button"
              class="flex min-w-0 flex-1 items-center gap-3 rounded px-2 py-2 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
              :aria-current="
                selectedUserId === item.userId ? 'true' : undefined
              "
              @click="emit('select', item.userId)"
            >
              <Avatar :src="item.avatar" :size="40" class="shrink-0">
                {{ item.username?.[0]?.toUpperCase() }}
              </Avatar>
              <span class="min-w-0 flex-1">
                <span class="flex items-center justify-between gap-1.5">
                  <span class="truncate font-medium text-foreground">{{
                    item.username
                  }}</span>
                  <span class="shrink-0 text-xs text-muted-foreground">{{
                    formatDate(item.time, 'MM-DD HH:mm')
                  }}</span>
                </span>
                <span class="flex items-center justify-between gap-1">
                  <span class="truncate text-xs text-muted-foreground">{{
                    item.lastMessage
                  }}</span>
                  <span
                    v-if="item.unreadCount > 0"
                    class="min-w-[18px] rounded-full bg-destructive px-1.5 py-0.5 text-center text-xs text-destructive-foreground"
                  >
                    {{ item.unreadCount }}
                  </span>
                </span>
              </span>
            </button>
            <Popconfirm
              :title="`从我的消息中删除「${item.username}」会话及全部记录？`"
              ok-text="删除"
              :ok-button-props="{ danger: true }"
              @confirm="emit('delete', item.userId)"
            >
              <Button
                type="text"
                size="small"
                danger
                :aria-label="`删除与${item.username}的会话`"
                :loading="deleting?.has(item.userId)"
              >
                <template #icon><DeleteOutlined /></template>
              </Button>
            </Popconfirm>
          </ListItem>
        </template>
      </List>
      <div v-if="hasMore || loadError" class="p-2 text-center">
        <Button type="text" :loading="loading" @click="emit('load-more')">
          {{ loadError ? '重试' : '更多会话' }}
        </Button>
      </div>
    </div>
  </div>
</template>
