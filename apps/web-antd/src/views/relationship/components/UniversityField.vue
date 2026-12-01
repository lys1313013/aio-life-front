<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue';

import { AutoComplete, Input } from 'ant-design-vue';

import { searchUniversities } from '#/api/relationship';

const props = defineProps<{
  label: string;
  school?: null | string;
}>();
const emit = defineEmits<{
  change: [school: string, universityId: null | string];
}>();

const options = ref<Array<{ label: string; value: string }>>([]);
const error = ref(false);
let revision = 0;
let timer: ReturnType<typeof setTimeout> | undefined;
const value = computed(() => props.school ?? undefined);

function invalidate() {
  clearTimeout(timer);
  revision++;
}

function changeSchool(value: unknown) {
  const next = typeof value === 'string' ? value : '';
  if (next !== (props.school ?? '')) emit('change', next, null);
}

function search(value: string) {
  invalidate();
  options.value = [];
  error.value = false;
  const keyword = value.trim();
  if (!keyword) return;
  const request = revision;
  timer = setTimeout(async () => {
    try {
      const results = await searchUniversities(keyword);
      if (request !== revision) return;
      options.value = results.flatMap(({ id, name }) =>
        id && name ? [{ label: name, value: id }] : [],
      );
    } catch {
      if (request === revision) error.value = true;
    }
  }, 250);
}

function select(value: unknown) {
  const option = options.value.find((option) => option.value === value);
  if (!option) return;
  invalidate();
  options.value = [];
  error.value = false;
  emit('change', option.label, option.value);
}

onBeforeUnmount(invalidate);
</script>

<template>
  <AutoComplete
    :value="value"
    :options="options"
    :filter-option="false"
    :default-active-first-option="false"
    :status="error ? 'error' : undefined"
    allow-clear
    @change="changeSchool"
    @search="search"
    @select="select"
  >
    <Input :aria-label="label" placeholder="搜索高校或填写名称" />
  </AutoComplete>
  <button
    v-if="error"
    class="mt-1 text-primary underline"
    type="button"
    @click="search(school ?? '')"
  >
    重试搜索
  </button>
</template>
