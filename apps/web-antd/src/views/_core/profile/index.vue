<script setup lang="ts">
import type { ExRouteRecordRaw } from '@vben/types';

import { computed, ref, watch } from 'vue';
import { RouterLink, useRoute } from 'vue-router';

import { Profile, VbenIcon } from '@vben/common-ui';
import { useAccessStore, useUserStore } from '@vben/stores';

import { normalizeMenuVisual } from '#/store/menu-visuals';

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
import UserBindSetting from './user-bind.vue';

const route = useRoute();
const userStore = useUserStore();
const accessStore = useAccessStore();

// 图鉴是隐藏路由，从授权路由取菜单配置，点击时沿用路由的二级锁检查。
const achievement = computed(() => {
  const menu: ExRouteRecordRaw | undefined = accessStore.accessRoutes.find(
    (entry) => entry.path === '/profile/achievement',
  );
  if (!menu) return;
  const icon = menu.meta?.icon;
  return {
    path: menu.path,
    title: menu.meta?.title || '成就图鉴',
    ...normalizeMenuVisual({
      icon: typeof icon === 'string' ? icon : undefined,
      iconColor: menu.iconColor,
    }),
  };
});

const firstPassword = computed(
  () =>
    userStore.userInfo?.wechatBound === true &&
    userStore.userInfo.hasPassword === false,
);
const tabs = computed(() => [
  { label: '隐私与账号', value: 'privacy' },
  { label: '数据导出', value: 'data-export' },
  { label: '分类管理', value: 'categories' },
  {
    label: '基本设置',
    value: 'basic',
  },
  {
    label: '账号绑定',
    value: 'bind',
  },
  {
    label: firstPassword.value ? '设置密码' : '修改密码',
    value: 'password',
  },
  {
    label: '菜单显示',
    value: 'menu-display',
  },
  {
    label: '首页卡片',
    value: 'home-cards',
  },
  {
    label: '菜单锁',
    value: 'secondary-password',
  },
  {
    label: 'MBTI测试',
    value: 'mbti',
  },
  {
    label: 'CBTI测试',
    value: 'cbti',
  },
  {
    label: '通知设置',
    value: 'notice',
  },
]);
const requestedTab = route.query.tab;
const tabsValue = ref(
  tabs.value.find((tab) => tab.value === requestedTab)?.value || 'basic',
);

watch(
  () => route.query.tab,
  (requested) => {
    const tab = tabs.value.find((entry) => entry.value === requested);
    if (tab) tabsValue.value = tab.value;
  },
);

watch(
  tabsValue,
  (val) => {
    if (route.query.tab !== val) {
      const url = new URL(window.location.href);
      url.searchParams.set('tab', val);
      window.history.replaceState({}, '', url.toString());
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
    <template #actions>
      <RouterLink
        v-if="achievement"
        :to="achievement.path"
        class="hover:bg-accent mx-4 mb-4 flex min-h-12 items-center gap-2 rounded-md px-4"
      >
        <VbenIcon
          :icon="achievement.icon"
          class="size-5"
          :style="{ color: achievement.iconColor }"
        />
        {{ achievement.title }}
      </RouterLink>
    </template>
    <template #content>
      <PrivacySetting
        v-if="tabsValue === 'privacy'"
        @export-data="tabsValue = 'data-export'"
      />
      <DataExportSetting v-if="tabsValue === 'data-export'" />
      <CategoryManagementSetting v-if="tabsValue === 'categories'" />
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
