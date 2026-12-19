<script setup lang="ts">
import type { Message } from '#/api/core/message';

import { ref, watch } from 'vue';

import { formatDate, formatDateTime } from '@vben/utils';

import { ArrowLeftOutlined, DeleteOutlined } from '@ant-design/icons-vue';
import { Avatar, Button, Input, Popconfirm } from 'ant-design-vue';

const props = defineProps<{
  deleting?: ReadonlySet<string>;
  draft?: string;
  hasOlder?: boolean;
  isMobile?: boolean;
  loadError?: boolean;
  loading?: boolean;
  loadingOlder?: boolean;
  messages: Message[];
  myAvatar?: string;
  myId: string;
  readOnly?: boolean;
  sending?: boolean;
  targetAvatar?: string;
  targetId: string;
  targetName?: string;
}>();

const emit = defineEmits<{
  (e: 'send', peer: string, content: string): void;
  (e: 'update-draft', peer: string, content: string): void;
  (e: 'delete', peer: string, id: string): void;
  (e: 'back'): void;
  (e: 'load-older'): void;
  (e: 'retry'): void;
  (e: 'weekly', id: string): void;
}>();

const listRef = ref<HTMLDivElement>();

const handleSend = () => {
  if (!props.draft?.trim() || props.sending || props.readOnly) return;
  emit('send', props.targetId, props.draft);
};

function handleEnter(event: KeyboardEvent) {
  if (
    event.isComposing ||
    event.keyCode === 229 ||
    event.shiftKey ||
    event.repeat
  )
    return;
  event.preventDefault();
  handleSend();
}

let previousHeight: number | undefined;
function loadOlder() {
  previousHeight = listRef.value?.scrollHeight;
  emit('load-older');
}
watch(
  [
    listRef,
    () => props.targetId,
    () => props.loading,
    () => props.messages,
    () => props.loadingOlder,
  ],
  ([list, target], [, previousTarget]) => {
    if (!list || props.loading || props.loadingOlder) return;
    if (previousHeight !== undefined && target === previousTarget) {
      list.scrollTop += list.scrollHeight - previousHeight;
    } else {
      list.scrollTop = list.scrollHeight;
    }
    previousHeight = undefined;
  },
  { deep: true, flush: 'post' },
);
</script>

<template>
  <div class="flex h-full flex-col bg-card">
    <!-- Header -->
    <div
      class="flex items-center justify-between border-b border-border px-6 py-4"
    >
      <div class="flex items-center gap-3">
        <Button
          v-if="isMobile"
          aria-label="返回会话列表"
          type="text"
          class="mr-2 !px-0"
          @click="emit('back')"
        >
          <ArrowLeftOutlined class="text-lg" />
        </Button>
        <span class="text-lg font-medium text-foreground">{{
          targetName || `User ${targetId}`
        }}</span>
      </div>
      <div class="text-sm text-muted-foreground">
        {{ formatDateTime(new Date()) }}
      </div>
    </div>

    <!-- Messages -->
    <div ref="listRef" class="flex-1 overflow-y-auto bg-muted p-6">
      <div v-if="hasOlder || loadError" class="flex justify-center">
        <Button
          type="text"
          :loading="loadingOlder"
          @click="hasOlder ? loadOlder() : emit('retry')"
        >
          {{ loadError ? '重试' : '查看更早消息' }}
        </Button>
      </div>
      <div v-if="loading" class="flex justify-center py-4">
        <span class="text-muted-foreground">加载中</span>
      </div>
      <div
        v-else-if="messages.length === 0"
        class="flex h-full flex-col items-center justify-center gap-2 text-muted-foreground"
      >
        <span>暂无消息</span>
      </div>

      <div v-else class="space-y-6">
        <div
          v-for="msg in messages"
          :key="msg.id"
          class="flex w-full"
          :class="
            String(msg.senderId) === String(myId)
              ? 'justify-end'
              : 'justify-start'
          "
        >
          <!-- Other User Avatar -->
          <Avatar
            v-if="String(msg.senderId) !== String(myId)"
            :src="targetAvatar || msg.avatar"
            class="mr-3 mt-1 flex-shrink-0"
            :size="40"
          >
            {{ targetName?.[0]?.toUpperCase() || targetId }}
          </Avatar>

          <div
            class="flex max-w-[70%] flex-col"
            :class="
              String(msg.senderId) === String(myId)
                ? 'items-end'
                : 'items-start'
            "
          >
            <!-- Message Content -->
            <div
              class="max-w-full break-words rounded-2xl px-4 py-2.5 text-sm leading-relaxed shadow-sm"
              :class="
                String(msg.senderId) === String(myId)
                  ? 'border border-primary/20 bg-primary/10 text-foreground'
                  : 'border border-border bg-card text-foreground'
              "
            >
              <template v-if="msg.type === 0 && msg.weeklyStart">
                <div class="font-semibold">{{ msg.title }}</div>
                <div class="my-3 whitespace-pre-line">{{ msg.content }}</div>
                <Button type="primary" block @click="emit('weekly', msg.id)">
                  查看本期分析
                </Button>
              </template>
              <template v-else>{{ msg.content }}</template>
            </div>
            <div
              class="mt-1 flex items-center gap-1 px-1 text-xs text-muted-foreground"
            >
              <span>{{ formatDate(msg.createTime, 'MM-DD HH:mm') }}</span>
              <Popconfirm
                :title="
                  msg.type === 0 || targetId === myId
                    ? '删除这条消息？'
                    : '删除这条消息？对方仍可查看。'
                "
                ok-text="删除"
                :ok-button-props="{ danger: true }"
                @confirm="emit('delete', targetId, msg.id)"
              >
                <Button
                  type="text"
                  size="small"
                  danger
                  aria-label="删除消息"
                  :loading="deleting?.has(msg.id)"
                >
                  <template #icon><DeleteOutlined /></template>
                </Button>
              </Popconfirm>
            </div>
          </div>

          <!-- My Avatar -->
          <Avatar
            v-if="String(msg.senderId) === String(myId)"
            :src="myAvatar || msg.avatar"
            class="ml-3 mt-1 flex-shrink-0"
            :size="40"
          >
            Me
          </Avatar>
        </div>
      </div>
    </div>

    <!-- Input Area -->
    <div
      v-if="!readOnly"
      class="border-t border-border bg-card"
      :class="isMobile ? 'p-2' : 'p-4'"
    >
      <div class="relative">
        <Input.TextArea
          :value="draft ?? ''"
          :maxlength="500"
          :rows="4"
          placeholder="请输入消息内容..."
          :bordered="false"
          class="resize-none rounded-xl !bg-muted !p-3 text-foreground transition-all focus:!bg-card focus:!shadow-none"
          @update:value="emit('update-draft', targetId, $event)"
          @press-enter="handleEnter"
        />
        <div class="absolute bottom-3 right-3 flex items-center gap-2">
          <span class="text-xs text-muted-foreground"
            >{{ draft?.length ?? 0 }}/500</span
          >
          <Button
            type="primary"
            @click="handleSend"
            :disabled="!draft?.trim() || sending"
            :loading="sending"
          >
            发送
          </Button>
        </div>
      </div>
    </div>
  </div>
</template>
