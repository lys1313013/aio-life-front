<script setup lang="ts">
import { computed, ref, watch } from 'vue';

import { RotateCw } from '@vben/icons';

import { coverGroups, covers } from './cover-catalog';

defineProps<{ disabled?: boolean; label: string }>();
const value = defineModel<null | string>({ required: true });
const selected = computed(() =>
  covers.find((item) => item.key === value.value),
);
const group = ref(selected.value?.group ?? coverGroups[0]);
const visible = computed(() =>
  covers.filter((item) => item.group === group.value),
);
watch(selected, (item) => {
  if (item) group.value = item.group;
});

function shuffle() {
  const choices = covers.filter((item) => item.key !== value.value);
  const next = choices[Math.floor(Math.random() * choices.length)];
  if (next) value.value = next.key;
}
</script>
<template>
  <fieldset class="space-y-2" :disabled="disabled" :aria-label="label">
    <div class="flex items-center gap-2">
      <span>{{ label }}</span>
      <button
        v-if="selected"
        type="button"
        class="flex items-center gap-1 text-xs text-muted-foreground"
        :aria-label="`定位封面${selected.name}`"
        @click="group = selected.group"
      >
        <img :src="selected.src" alt="" class="h-4 w-7 rounded object-cover" />
        {{ selected.name }}
      </button>
      <button
        type="button"
        class="ml-auto text-xs text-muted-foreground"
        :aria-pressed="!value"
        @click="value = null"
      >
        无封面
      </button>
      <button
        type="button"
        class="flex items-center gap-1 text-xs text-primary"
        aria-label="随机封面"
        @click="shuffle"
      >
        <RotateCw :size="13" />随机
      </button>
    </div>
    <div class="grid grid-cols-4 gap-1 rounded-lg bg-muted p-1 text-xs">
      <button
        v-for="name in coverGroups"
        :key="name"
        type="button"
        :aria-pressed="group === name"
        class="rounded-md py-1.5"
        :class="
          group === name
            ? 'bg-card font-medium text-primary shadow-sm'
            : 'text-muted-foreground hover:text-foreground'
        "
        @click="group = name"
      >
        {{ name }}
      </button>
    </div>
    <div class="grid grid-cols-4 gap-2 pt-1">
      <button
        v-for="item in visible"
        :key="item.key"
        type="button"
        :aria-label="item.name"
        :aria-pressed="value === item.key"
        class="choice text-xs text-muted-foreground"
        @click="value = item.key"
      >
        <img
          :src="item.src"
          alt=""
          class="mb-1 h-11 w-full rounded-md object-cover"
        />
        {{ item.name }}
      </button>
    </div>
  </fieldset>
</template>
<style scoped>
button[aria-pressed='true'] {
  color: hsl(var(--primary));
}

.choice[aria-pressed='true'] img {
  outline: 2px solid hsl(var(--primary));
  outline-offset: 2px;
}
</style>
