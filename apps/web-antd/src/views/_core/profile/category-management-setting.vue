<script setup lang="ts">
import { computed, defineAsyncComponent, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';

import { VbenIcon } from '@vben/common-ui';
import { useAccessStore, useUserStore } from '@vben/stores';

import { Button, Empty, Spin } from 'ant-design-vue';

import { adminCategoryPaths } from '#/router/profile-entries';
import { useMenuVisualsStore } from '#/store/menu-visuals';
import { useSecondaryLockStore } from '#/store/secondary-lock';
import { findMenuChain, lockedMenuForRoute } from '#/utils/menu-chain';

const props = defineProps<{ admin?: boolean }>();
const AdminGeneralCategories = defineAsyncComponent(
  () => import('#/views/system/user-dict/index.vue'),
);
const AdminMembershipProviders = defineAsyncComponent(
  () => import('#/views/system/membership-providers/index.vue'),
);
const AdminTimeCategories = defineAsyncComponent(
  () => import('#/views/time/time-tracker/admin/index.vue'),
);
const AdminWardrobeCategories = defineAsyncComponent(
  () => import('#/views/system/wardrobe-categories/index.vue'),
);
const GeneralCategories = defineAsyncComponent(
  () => import('#/views/my-hub/exercise/category-config/CategoryList.vue'),
);
const TimeCategories = defineAsyncComponent(
  () => import('#/views/time/time-tracker/category-config/index.vue'),
);
const WardrobeCategories = defineAsyncComponent(
  () => import('#/views/wardrobe/categories/index.vue'),
);
const access = useAccessStore();
const user = useUserStore();
const locks = useSecondaryLockStore();
const visuals = useMenuVisualsStore();
const router = useRouter();
const paths = props.admin
  ? adminCategoryPaths
  : {
      general: '/my-hub/exercise/category-config',
      time: '/time/my-categories',
      wardrobe: '/wardrobe',
    };
const selected = ref('');
const sections = [
  {
    title: '日常记录',
    entries: [
      {
        key: 'time',
        title: '时迹分类',
        path: paths.time,
        icons: ['/time/time-tracker', '/time/my-categories'],
        fallback: 'mdi:clock-outline',
      },
      {
        key: 'exercise_type',
        title: '运动分类',
        path: paths.general,
        icons: ['/record/exercise', '/my-hub/exercise'],
        fallback: 'mdi:run',
      },
    ],
  },
  {
    title: '财务',
    entries: [
      {
        key: 'exp_type',
        title: '支出分类',
        path: paths.general,
        icons: ['/finance/expense', '/finance-management/expense'],
        fallback: 'mdi:cash-minus',
      },
      {
        key: 'income_type',
        title: '收入分类',
        path: paths.general,
        icons: ['/finance/income', '/finance-management/income'],
        fallback: 'mdi:cash-plus',
      },
      {
        key: 'pay_type',
        title: '支付方式',
        path: paths.general,
        icons: ['/finance/bank-cards', '/finance-management/bank-cards'],
        fallback: 'mdi:wallet',
      },
    ],
  },
  {
    title: '物品',
    entries: [
      {
        key: 'device_type',
        title: '设备分类',
        path: paths.general,
        icons: ['/record/device', '/my-hub/device'],
        fallback: 'lucide:monitor-smartphone',
      },
      {
        key: 'household_type',
        title: '生活用品分类',
        path: paths.general,
        icons: ['/household'],
        fallback: 'lucide:package',
      },
      {
        key: 'wardrobe',
        title: '衣橱分类',
        path: paths.wardrobe,
        icons: ['/wardrobe'],
        fallback: 'lucide-lab:coat-hanger',
      },
      ...(props.admin
        ? [
            {
              key: 'membership-providers',
              title: '会员平台',
              path: adminCategoryPaths.general,
              icons: ['/membership'],
              fallback: 'lucide:crown',
            },
          ]
        : []),
    ],
  },
];

// 隐藏侧栏入口不影响授权。分类共用的权限与各业务菜单的图标分开解析。
const groups = computed(() => {
  if (access.loginExpired) return [];
  return sections
    .map(({ title, entries }) => ({
      title,
      entries: entries.flatMap((entry) => {
        if (
          visuals.requiresBinding(entry.path) ||
          !findMenuChain(access.accessRoutes, [entry.path]).length
        )
          return [];
        const visual = visuals.snapshot.menus.find(
          (menu) => menu.path && entry.icons.includes(menu.path),
        );
        return [
          {
            ...entry,
            icon: visual?.icon || entry.fallback,
            color: visual?.iconColor || undefined,
          },
        ];
      }),
    }))
    .filter((group) => group.entries.length);
});
const current = computed(() => {
  const entries = groups.value.flatMap((group) => group.entries);
  return entries.find((entry) => entry.key === selected.value) ?? entries[0];
});
const lockedPath = computed(() =>
  current.value
    ? lockedMenuForRoute(router.resolve(current.value.path), locks)
    : undefined,
);
const checking = ref(false);
async function checkLocks() {
  checking.value = true;
  try {
    await locks.loadLockedMenus();
  } finally {
    checking.value = false;
  }
}
function unlock() {
  if (lockedPath.value) locks.triggerUnlock(lockedPath.value, false);
}
onMounted(() => {
  void visuals.load();
  if (!locks.loaded) void checkLocks();
});
</script>

<template>
  <div v-if="current" class="category-container">
    <div class="category-layout">
      <nav
        :aria-label="admin ? '分类管理（管理员）' : '分类管理'"
        class="category-navigation"
      >
        <section
          v-for="group in groups"
          :key="group.title"
          :aria-label="group.title"
        >
          <h3 class="mb-1 px-3 text-xs font-medium text-muted-foreground">
            {{ group.title }}
          </h3>
          <div class="category-options">
            <button
              v-for="entry in group.entries"
              :key="entry.key"
              type="button"
              :aria-pressed="entry.key === current.key"
              class="flex min-h-11 items-center gap-2 rounded-lg px-3 text-left text-sm"
              :class="
                entry.key === current.key
                  ? 'bg-primary/10 font-medium text-primary'
                  : 'text-foreground hover:bg-muted'
              "
              @click="selected = entry.key"
            >
              <VbenIcon
                :icon="entry.icon"
                :style="{ color: entry.color }"
                class="size-4 shrink-0"
                aria-hidden="true"
              />
              {{ entry.title }}
            </button>
          </div>
        </section>
      </nav>
      <section
        :key="user.userInfo?.userId ?? user.userInfo?.id"
        class="min-w-0"
        :aria-label="current.key === 'wardrobe' ? undefined : current.title"
      >
        <div
          v-if="!locks.loaded || lockedPath"
          class="flex justify-center py-8"
        >
          <Spin v-if="checking" />
          <Button v-else-if="!locks.loaded" @click="checkLocks"
            >重新加载菜单锁</Button
          >
          <Button v-else @click="unlock"
            >解锁{{
              !admin && current.key === 'wardrobe' ? '衣橱' : current.title
            }}</Button
          >
        </div>
        <template v-else-if="admin">
          <AdminTimeCategories v-if="current.key === 'time'" embedded />
          <AdminWardrobeCategories v-else-if="current.key === 'wardrobe'" />
          <AdminMembershipProviders
            v-else-if="current.key === 'membership-providers'"
          />
          <AdminGeneralCategories
            v-else
            :key="current.key"
            :dict-type="current.key"
          />
        </template>
        <TimeCategories v-else-if="current.key === 'time'" embedded />
        <WardrobeCategories v-else-if="current.key === 'wardrobe'" />
        <GeneralCategories
          v-else
          :dict-type="current.key"
          :title="current.title"
        />
      </section>
    </div>
  </div>
  <Empty v-else description="暂无可用分类" />
</template>

<style scoped>
.category-container {
  container-type: inline-size;
}

.category-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 1rem;
}

.category-navigation {
  display: grid;
  align-content: start;
  gap: 1rem;
}

.category-options {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(8.5rem, 100%), 1fr));
  gap: 0.25rem;
}

@container (min-width: 44rem) {
  .category-layout {
    grid-template-columns: 10rem minmax(0, 1fr);
  }

  .category-options {
    grid-template-columns: 1fr;
  }
}
</style>
