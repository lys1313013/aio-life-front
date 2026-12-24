<script setup lang="ts">
import { computed, watch } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';

import { Profile } from '@vben/common-ui';
import { useAccessStore, useUserStore } from '@vben/stores';

import {
  LeftOutlined,
  LockOutlined,
  ReloadOutlined,
  RightOutlined,
} from '@ant-design/icons-vue';

import { adminCategoryPaths, apiKeysPath, mcpToolsPath } from '#/router/profile-entries';
import { useMenuVisualsStore } from '#/store/menu-visuals';
import { findMenuChain } from '#/utils/menu-chain';
import BadgeArt from '#/views/my-hub/achievement/BadgeArt.vue';
import BadgeDetail from '#/views/my-hub/achievement/BadgeDetail.vue';

import ProfileBase from './base-setting.vue';
import CategoryManagementSetting from './category-management-setting.vue';
import CbtiSetting from './cbti-setting.vue';
import DataExportSetting from './data-export/index.vue';
import HomeCardSetting from './home-card-setting.vue';
import InitialPasswordSetting from './initial-password-setting.vue';
import MbtiSetting from './mbti-setting.vue';
import MenuDisplaySetting from './menu-display-setting.vue';
import ProfileNotificationSetting from './notification-setting.vue';
import ProfilePasswordSetting from './password-setting.vue';
import PrivacySetting from './privacy-setting.vue';
import SecondaryPasswordSetting from './secondary-password-setting.vue';
import { useProfileBadges } from './useProfileBadges';
import UserBindSetting from './user-bind.vue';

const route = useRoute();
const router = useRouter();
const userStore = useUserStore();
const {
  achievement, badges, failed, locked, retry, selected, detail,
  openWorn, favorites, savingWear, toggleFavorite, toggleWear,
} = useProfileBadges();
const badgeDescription = computed(() => {
  if (locked.value) return '需要解锁';
  if (failed.value) return '数量加载失败';
  return badges.value ? `已解锁 ${badges.value.count} 枚` : '加载中';
});

const firstPassword = computed(
  () =>
    userStore.userInfo?.wechatBound === true &&
    userStore.userInfo.hasPassword === false,
);
const access = useAccessStore();
const visuals = useMenuVisualsStore();
const showAdminCategories = computed(() =>
  !access.loginExpired && userStore.userInfo?.roles?.includes('admin') &&
  Object.values(adminCategoryPaths).some((path) =>
    !visuals.requiresBinding(path) && findMenuChain(access.accessRoutes, [path]).length > 0,
  ),
);
const tabs = computed(() => [
  { label: '数据导出', value: 'data-export' },
  { label: '分类管理', value: 'categories' },
  ...(showAdminCategories.value
    ? [{ label: '分类管理（管理员）', value: 'admin-categories' }]
    : []),
  { label: '基本设置', value: 'basic' },
  { label: '菜单显示', value: 'menu-display' },
  { label: '首页卡片', value: 'home-cards' },
  { label: 'MBTI测试', value: 'mbti' },
  { label: 'CBTI测试', value: 'cbti' },
  { label: '通知设置', value: 'notice' },
]);
const accountSettings = computed(() => [
  { label: '账号绑定', value: 'bind' },
  { label: firstPassword.value ? '设置密码' : '修改密码', value: 'password' },
  { label: '菜单锁', value: 'secondary-password' },
]);
const activeSetting = computed(() =>
  accountSettings.value.find((entry) => entry.value === route.query.tab),
);
const tabsValue = computed({
  get: () => {
    const tab = route.query.tab;
    if (tab === 'privacy') return tab;
    if (activeSetting.value) return activeSetting.value.value;
    return tabs.value.find((entry) => entry.value === tab)?.value ?? 'basic';
  },
  set: (tab: string) => {
    void router.replace({ query: { ...route.query, tab } });
  },
});
// 通过路由保留返回位置，未指定分区或分区无效时打开基本设置。
watch(
  () => route.query.tab,
  (tab) => {
    if (route.path === '/profile' && tab !== tabsValue.value) {
      tabsValue.value = 'basic';
    }
  },
  { immediate: true },
);
</script>
<template>
  <Profile
    v-model:model-value="tabsValue"
    title="个人中心"
    :user-info="userStore.userInfo"
    :tabs="tabs"
  >
    <template #avatar-accessory>
      <button
        v-if="achievement && badges?.worn"
        type="button"
        @click.stop="openWorn"
        class="worn-badge absolute -bottom-2 -right-2 grid size-11 place-items-center rounded-full"
        aria-label="查看佩戴的徽章"
        :title="badges.worn.name || '查看佩戴的徽章'"
      >
        <BadgeArt :badge="badges.worn" />
      </button>
      <BadgeDetail
        v-if="detail"
        :key="detail.code"
        :badge="detail"
        :favorite="favorites.has(detail.code)"
        :worn="badges?.worn?.code === detail.code"
        :saving-wear="savingWear"
        @close="selected = ''"
        @favorite="toggleFavorite(detail)"
        @wear="toggleWear(detail)"
      />
    </template>
    <template v-if="achievement" #after-name>
      <RouterLink
        :to="achievement.path"
        :aria-label="achievement.title"
        :aria-description="badgeDescription"
        :title="`${achievement.title} · ${badgeDescription}`"
        class="achievement-count -my-2 inline-flex h-11 min-w-11 shrink-0 items-center gap-1 rounded-md text-sm font-semibold tabular-nums"
      >
        <!-- 与移动端一致的公开解锁数标识，独立于用户佩戴的徽章。 -->
        <svg width="21" height="21" viewBox="0 0 30 30" aria-hidden="true">
          <path
            d="M6.9 18.6 4.7 28l5.2-2.1 3.1 3.3 1.35-7.6a11.2 11.2 0 0 1-7.45-3Z"
            fill="var(--ribbon)"
          />
          <path
            d="M23.1 18.6 25.3 28l-5.2-2.1-3.1 3.3-1.35-7.6a11.2 11.2 0 0 0 7.45-3Z"
            fill="var(--rim)"
          />
          <circle
            cx="15"
            cy="11.7"
            r="10.1"
            stroke="var(--rim)"
            stroke-width="2.15"
            fill="none"
          />
          <path
            d="m15 5.45 1.9 4.05 4.4.5-3.23 3.1.83 4.4-3.9-2.17-3.9 2.17.83-4.4L8.7 10l4.4-.5Z"
            fill="var(--star)"
            stroke="var(--star)"
            stroke-linejoin="round"
            stroke-width=".6"
          />
        </svg>
        <LockOutlined v-if="locked" />
        <span v-else>{{ badges?.count ?? '–' }}</span>
      </RouterLink>
      <button
        v-if="failed"
        type="button"
        class="-my-2 grid size-11 shrink-0 place-items-center rounded-full text-muted-foreground hover:text-foreground"
        aria-label="重试加载成就数量"
        title="重试加载成就数量"
        @click="retry++"
      >
        <ReloadOutlined />
      </button>
    </template>
    <template #actions>
      <nav
        aria-label="个人账号"
        class="mx-4 mb-3 grid grid-cols-2 gap-1 px-1 lg:grid-cols-1"
      >
        <button
          type="button"
          class="profile-entry"
          :aria-pressed="tabsValue === 'privacy' || !!activeSetting"
          @click="tabsValue = 'privacy'"
        >
          账号与安全
        </button>
        <RouterLink :to="mcpToolsPath" class="profile-entry">
          AI 接入
          <RightOutlined
            class="text-xs text-muted-foreground"
            aria-hidden="true"
          />
        </RouterLink>
      </nav>
    </template>
    <template #content>
      <PrivacySetting
        v-if="tabsValue === 'privacy'"
        @export-data="tabsValue = 'data-export'"
      >
        <template #account-settings>
          <nav aria-label="账号与安全" class="divide-y divide-border">
            <button
              v-for="setting in accountSettings"
              :key="setting.value"
              type="button"
              class="account-entry"
              @click="tabsValue = setting.value"
            >
              {{ setting.label }} <RightOutlined aria-hidden="true" />
            </button>
            <RouterLink :to="apiKeysPath" class="account-entry">
              API Key 管理 <RightOutlined aria-hidden="true" />
            </RouterLink>
          </nav>
        </template>
      </PrivacySetting>
      <div v-if="activeSetting" class="mb-4 flex items-center gap-3">
        <button
          type="button"
          aria-label="返回账号与安全"
          class="inline-flex min-h-11 items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
          @click="tabsValue = 'privacy'"
        >
          <LeftOutlined aria-hidden="true" /> 账号与安全
        </button>
        <h2 v-if="tabsValue !== 'secondary-password'" class="font-semibold">
          {{ activeSetting.label }}
        </h2>
      </div>
      <DataExportSetting v-if="tabsValue === 'data-export'" />
      <CategoryManagementSetting v-if="tabsValue === 'categories'" />
      <CategoryManagementSetting v-if="tabsValue === 'admin-categories'" admin />
      <ProfileBase v-if="tabsValue === 'basic'" />
      <UserBindSetting v-if="tabsValue === 'bind'" />
      <template v-if="tabsValue === 'password'">
        <InitialPasswordSetting
          v-if="firstPassword"
          :key="userStore.userInfo?.id"
        />
        <ProfilePasswordSetting v-else />
      </template>
      <SecondaryPasswordSetting v-if="tabsValue === 'secondary-password'" />
      <MenuDisplaySetting v-if="tabsValue === 'menu-display'" />
      <HomeCardSetting v-if="tabsValue === 'home-cards'" />
      <MbtiSetting v-if="tabsValue === 'mbti'" />
      <CbtiSetting v-if="tabsValue === 'cbti'" />
      <ProfileNotificationSetting v-if="tabsValue === 'notice'" />
    </template>
  </Profile>
</template>

<style scoped>
.profile-entry {
  display: flex;
  min-height: 44px;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 0 16px;
  border-radius: 6px;
  color: hsl(var(--foreground));
  font-size: 14px;
  font-weight: 500;
}

.profile-entry:hover,
.profile-entry[aria-pressed='true'] {
  background: hsl(var(--secondary));
}

.account-entry {
  display: flex;
  width: 100%;
  min-height: 48px;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  color: hsl(var(--foreground));
  font-size: 14px;
}

.account-entry :deep(.anticon) {
  color: hsl(var(--muted-foreground));
  font-size: 12px;
}

.account-entry:hover,
.account-entry:hover :deep(.anticon) {
  color: hsl(var(--primary));
}

.worn-badge .badge-art {
  width: 36px;
}

.achievement-count {
  --ribbon: #b69361;
  --rim: #a47433;
  --star: #c49453;

  color: #6d522f;
}

.dark .achievement-count {
  --ribbon: #ba9a6e;
  --rim: #eac58c;
  --star: #f1d9b4;

  color: #ecd7b8;
}

.achievement-count:hover {
  text-decoration: underline;
  text-underline-offset: 4px;
}

@media (prefers-reduced-motion: no-preference) {
  .worn-badge:hover .badge-art,
  .worn-badge:focus-visible .badge-art {
    transform: scale(1.1);
  }
}
</style>
