<script lang="ts" setup>
import { computed, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import { AuthenticationLoginExpiredModal } from '@vben/common-ui';
import { useWatermark } from '@vben/hooks';
import { createIconifyIcon } from '@vben/icons';
import {
  BasicLayout,
  LockScreen,
  Notification,
  UserDropdown,
} from '@vben/layouts';
import { preferences } from '@vben/preferences';
import { useAccessStore, useUserStore } from '@vben/stores';

import { $t } from '#/locales';
import { useAuthStore } from '#/store';
import { useSecondaryLockStore } from '#/store/secondary-lock';
import { lockedMenuForRoute } from '#/utils/menu-chain';
import LoginForm from '#/views/_core/authentication/login.vue';
import SecondaryLockModal from '#/views/_core/secondary-lock/secondary-lock-modal.vue';

import { useMenuSearch } from './useMenuSearch';
import { useHeaderNotifications } from './useHeaderNotifications';

useMenuSearch();
const router = useRouter();
const route = useRoute();
const pageLocks = useSecondaryLockStore();
const lockedPage = computed(() => lockedMenuForRoute(route, pageLocks));
const hidePage = computed(() => !pageLocks.loaded || Boolean(lockedPage.value));
const userStore = useUserStore();
const authStore = useAuthStore();
const accessStore = useAccessStore();
const { destroyWatermark, updateWatermark } = useWatermark();
const { markRead, notifications, refreshNotifications, remove, showDot } =
  useHeaderNotifications();

const menus = computed(() => [
  {
    handler: () => {
      router.push({ name: 'Profile' });
    },
    icon: 'lucide:user',
    text: $t('page.auth.profile'),
  },
  // {
  //   handler: () => {
  //     openWindow(VBEN_DOC_URL, {
  //       target: '_blank',
  //     });
  //   },
  //   icon: BookOpenText,
  //   text: $t('ui.widgets.document'),
  // },
  // {
  //   handler: () => {
  //     openWindow(VBEN_GITHUB_URL, {
  //       target: '_blank',
  //     });
  //   },
  //   icon: SvgGithubIcon,
  //   text: 'GitHub',
  // },
  // {
  //   handler: () => {
  //     openWindow(`${VBEN_GITHUB_URL}/issues`, {
  //       target: '_blank',
  //     });
  //   },
  //   icon: CircleHelp,
  //   text: $t('ui.widgets.qa'),
  // },
]);

const avatar = computed(() => {
  return userStore.userInfo?.avatar ?? preferences.app.defaultAvatar;
});

async function handleLogout() {
  await authStore.logout(false);
}

const FeedbackIcon = createIconifyIcon('mdi:message-alert-outline');

function handleFeedback() {
  router.push({ name: 'Feedback' });
}

watch(
  () => ({
    enable: preferences.app.watermark,
    content: preferences.app.watermarkContent,
  }),
  async ({ enable, content }) => {
    if (enable) {
      await updateWatermark({
        content:
          content ||
          `${userStore.userInfo?.username} - ${userStore.userInfo?.realName}`,
      });
    } else {
      destroyWatermark();
    }
  },
  {
    immediate: true,
  },
);
</script>

<template>
  <BasicLayout
    :hide-page="hidePage"
    @clear-preferences-and-logout="handleLogout"
  >
    <template #hidden-page>
      <div class="flex h-full items-center justify-center p-4">
        <button
          v-if="lockedPage"
          type="button"
          class="rounded-md bg-secondary px-4 py-2 text-secondary-foreground"
          @click="pageLocks.triggerUnlock(lockedPage, false)"
        >
          解锁页面
        </button>
        <button v-else type="button" @click="pageLocks.loadLockedMenus()">
          重新加载菜单锁
        </button>
      </div>
    </template>
    <template #user-dropdown>
      <UserDropdown
        :avatar
        :menus
        :text="userStore.userInfo?.realName"
        :description="userStore.userInfo?.email"
        tag-text="Pro"
        @logout="handleLogout"
      >
        <template #after-lock-screen>
          <div
            class="mx-1 flex cursor-pointer items-center rounded-sm px-2 py-1.5 text-sm leading-8 hover:bg-accent hover:text-accent-foreground"
            @click="handleFeedback"
          >
            <FeedbackIcon class="mr-2 size-4" />
            反馈
          </div>
        </template>
      </UserDropdown>
    </template>
    <template #notification>
      <Notification
        :dot="showDot"
        :notifications="notifications"
        @clear="markRead()"
        @make-all="markRead()"
        @read="(item) => item.id && markRead(item.id)"
        @refresh="refreshNotifications"
        @remove="(item) => item.id && remove(item.id)"
        @view-all="() => router.push('/message')"
      />
    </template>
    <template #extra>
      <AuthenticationLoginExpiredModal
        v-model:open="accessStore.loginExpired"
        :avatar
      >
        <LoginForm />
      </AuthenticationLoginExpiredModal>
      <SecondaryLockModal />
    </template>
    <template #lock-screen>
      <LockScreen :avatar @to-login="handleLogout" />
    </template>
  </BasicLayout>
</template>
