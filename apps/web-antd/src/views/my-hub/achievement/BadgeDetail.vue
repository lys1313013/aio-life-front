<script setup lang="ts">
import type { Badge } from './model';

import {
  ShareAltOutlined,
  StarFilled,
  StarOutlined,
} from '@ant-design/icons-vue';
import { Button } from 'ant-design-vue';

import { AppModal } from '#/components/app-modal';

import BadgeArt from './BadgeArt.vue';
import { earned, label, subtitle } from './model';
import { useBadgeShare } from './share';

const props = defineProps<{
  badge: Badge;
  favorite: boolean;
  savingWear: boolean;
  worn: boolean;
}>();
defineEmits<{ close: []; favorite: []; wear: [] }>();
const { busy, share } = useBadgeShare(() => props.badge);
</script>

<template>
  <AppModal
    open
    :title="label(badge)"
    :width="420"
    :footer="null"
    :submit-on-enter="false"
    @cancel="$emit('close')"
  >
    <div class="detail text-foreground">
      <span class="text-muted-foreground">{{ badge.category }}</span>
      <BadgeArt :badge="badge" large />
      <strong>{{ label(badge) }}</strong>
      <p>{{ badge.condition }}</p>
      <span class="text-muted-foreground">{{ subtitle(badge) }}</span>
      <small
        v-if="badge.trackingSince"
        class="text-muted-foreground"
        >自 {{ badge.trackingSince }} 起统计</small
      >
      <Button
        v-if="earned(badge)"
        shape="round"
        :loading="savingWear"
        :aria-label="worn ? '摘下' : '佩戴'"
        :aria-pressed="worn"
        @click="$emit('wear')"
      >
        {{ worn ? '摘下' : '佩戴' }}
      </Button>
    </div>
    <template #footer-leading>
      <template v-if="earned(badge)">
        <Button
          :aria-label="favorite ? '取消收藏' : '收藏到本机'"
          :title="favorite ? '取消收藏' : '收藏到本机'"
          :aria-pressed="favorite"
          @click="$emit('favorite')"
        >
          <StarFilled v-if="favorite" class="text-amber-600 dark:text-amber-400" />
          <StarOutlined v-else />
        </Button>
        <Button
          :loading="busy"
          aria-label="分享"
          title="分享"
          @click="share"
        >
          <ShareAltOutlined />
        </Button>
      </template>
    </template>
  </AppModal>
</template>

<style scoped>
.detail {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
  overflow-wrap: anywhere;
  text-align: center;
}

.detail strong {
  font-size: 22px;
}

.detail p {
  margin: 0;
}

@media (prefers-reduced-motion: no-preference) {
  .detail .badge-art {
    animation: badge-pop 460ms ease-out;
  }

  .detail strong,
  .detail p,
  .detail p ~ span,
  .detail small {
    animation: reveal 240ms ease-out 180ms backwards;
  }

  .detail p {
    animation-delay: 230ms;
  }

  .detail p ~ span,
  .detail small {
    animation-delay: 280ms;
  }
}

@keyframes badge-pop {
  from {
    opacity: 0;
    transform: scale(0.72);
  }

  60% {
    transform: scale(1.06);
  }

  to {
    opacity: 1;
    transform: scale(1);
  }
}

@keyframes reveal {
  from {
    opacity: 0;
    transform: translateY(6px);
  }
}
</style>
