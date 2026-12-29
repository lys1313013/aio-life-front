<script setup lang="ts">
import type { WardrobeItemVO } from '#/api/wardrobe';

import {
  AppstoreOutlined,
  DeleteOutlined,
  EditOutlined,
} from '@ant-design/icons-vue';
import {
  Button,
  Card,
  CardMeta,
  Dropdown,
  Image,
  Menu,
  MenuItem,
  Popconfirm,
} from 'ant-design-vue';

import ItemPin from '#/components/ItemPin.vue';
import ItemPreferenceStatus from '#/components/ItemPreferenceStatus.vue';
import { useAuthImageUrl } from '#/composables/useAuthImageUrl';

import { wardrobeStatusLabel } from './item-status';

const props = defineProps<{
  deleting: boolean;
  item: WardrobeItemVO;
  syncing: boolean;
}>();

const emit = defineEmits<{
  compose: [];
  delete: [id: string];
  edit: [item: WardrobeItemVO];
  related: [];
}>();

const { blobUrl: coverImage, loading: imageLoading } = useAuthImageUrl(
  () => props.item?.fileId,
);
</script>

<template>
  <Card
    class="wardrobe-item-card"
    hoverable
    @click="!deleting && !syncing && emit('edit', item)"
  >
    <template #cover>
      <div class="card-image">
        <Image v-if="coverImage" :src="coverImage" :preview="false" />
        <div
          v-else-if="imageLoading"
          class="image-loading-shimmer h-full w-full bg-secondary"
          aria-label="loading"
        ></div>
        <div v-else class="no-image">
          <span>无图片</span>
        </div>
        <ItemPin v-if="item.isPinned === 1" />
      </div>
    </template>
    <CardMeta>
      <template #title>
        <div class="card-title">
          <span class="item-name" :title="item.name">{{ item.name }}</span>
        </div>
      </template>
      <template #description>
        <div class="card-desc">
          <div
            v-if="item.purchasePrice != null || (item.rating ?? 0) > 0"
            class="flex w-full flex-wrap items-center gap-1"
          >
            <span v-if="item.purchasePrice != null"
              >¥ {{ item.purchasePrice }}</span
            >
            <ItemPreferenceStatus
              class="ml-auto"
              compact
              :rating="item.rating"
            />
          </div>
          <span>{{ wardrobeStatusLabel(item.status) }}</span>
          <span v-if="item.categoryName" class="tag">{{
            item.categoryName
          }}</span>
          <span
            v-if="item.color"
            class="color-dot"
            :style="{ background: item.color }"
          >
            {{ item.color }}
          </span>
        </div>
      </template>
    </CardMeta>
    <div class="card-actions" @click.stop>
      <Dropdown :trigger="['click']">
        <Button
          class="compose"
          type="text"
          size="small"
          :aria-label="`搭配：${item.name}`"
          :disabled="deleting || syncing"
        >
          <template #icon><AppstoreOutlined /></template>搭配
        </Button>
        <template #overlay>
          <Menu>
            <MenuItem key="compose" @click="emit('compose')">用它搭配</MenuItem>
            <MenuItem key="related" @click="emit('related')">相关搭配</MenuItem>
          </Menu>
        </template>
      </Dropdown>
      <Button
        type="text"
        size="small"
        :aria-label="`编辑衣物：${item.name}`"
        :disabled="deleting || syncing"
        @click="emit('edit', item)"
      >
        <template #icon><EditOutlined /></template>
      </Button>
      <Popconfirm
        :title="`删除「${item.name}」？`"
        @confirm="emit('delete', item.id)"
      >
        <Button
          type="text"
          size="small"
          danger
          :aria-label="`删除衣物：${item.name}`"
          :loading="deleting"
        >
          <template #icon><DeleteOutlined /></template>
        </Button>
      </Popconfirm>
    </div>
  </Card>
</template>

<style scoped>
.wardrobe-item-card {
  cursor: pointer;
}

.card-image {
  position: relative;
  height: 180px;
  overflow: hidden;
  background: hsl(var(--secondary, 210 10% 96%));
  border-radius: 6px 6px 0 0;
}

.card-image :deep(.ant-image) {
  display: block;
  width: 100%;
  height: 100%;
}

.card-image :deep(.ant-image-img) {
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: 0;
  animation: img-fade-in 0.35s ease-out;
}

@keyframes img-fade-in {
  from {
    opacity: 0;
  }

  to {
    opacity: 1;
  }
}

.no-image {
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: hsl(var(--muted-foreground));
}

.card-title {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.item-name {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.wardrobe-item-card :deep(.ant-card-body) {
  padding: 14px 14px 8px;
}
.card-actions .compose {
  margin-right: auto;
}
.card-actions {
  margin-top: 8px;
  display: flex;
  flex-shrink: 0;
}
.card-actions :deep(.ant-btn) {
  min-width: 32px;
  min-height: 32px;
}

.card-desc {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.tag {
  font-size: 12px;
  color: hsl(var(--muted-foreground));
}

.color-dot {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 12px;
  color: #fff;
}
</style>
