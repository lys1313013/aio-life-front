<script setup lang="ts">
import type { ExerciseType } from '#/api/core/exerciseRecord';

import { computed, onMounted, ref } from 'vue';

import { CloseCircleFilled, DownOutlined } from '@ant-design/icons-vue';

import { useExerciseTypes } from '#/utils/exercise-types';

import ExerciseTypePicker from './ExerciseTypePicker.vue';

const props = defineProps<{
  allowClear?: boolean;
  allowGroups?: boolean;
  disabled?: boolean;
  history?: boolean;
  label?: string;
  placeholder?: string;
  types?: ExerciseType[];
  value?: string;
}>();
const emit = defineEmits<{ 'update:value': [id: string | undefined] }>();
const open = ref(false);
const { types: ownTypes, load, loading, failed } = useExerciseTypes();
const options = computed(() => props.types ?? ownTypes.value);
const selected = computed(
  () => options.value.find((item) => item.id === props.value)?.dictLabel,
);
onMounted(() => {
  if (!props.types) void load();
});
function select(id?: string) {
  open.value = false;
  emit('update:value', id);
}
</script>

<template>
  <div class="exercise-field">
    <button
      type="button"
      class="field-choice"
      aria-haspopup="dialog"
      :aria-expanded="open"
      :aria-label="label || '选择运动类型'"
      :disabled="disabled"
      :title="selected"
      @click="open = true"
    >
      <span class="truncate">{{
        selected || (loading ? '加载中…' : placeholder || '请选择')
      }}</span>
      <DownOutlined
        v-if="!allowClear || !value"
        class="text-xs text-muted-foreground"
      />
    </button>
    <button
      v-if="allowClear && value"
      class="field-clear"
      type="button"
      aria-label="清除运动筛选"
      @click="select()"
    >
      <CloseCircleFilled />
    </button>
    <ExerciseTypePicker
      v-if="open"
      :types="options"
      :selected-id="value"
      :loading="loading"
      :failed="failed"
      :allow-groups="allowGroups"
      :history="history"
      @retry="load()"
      @select="select"
      @close="open = false"
    />
  </div>
</template>

<style scoped>
.exercise-field {
  display: flex;
  min-width: 0;
  align-items: stretch;
  color: hsl(var(--foreground));
  background: hsl(var(--background));
  border: 1px solid hsl(var(--border));
  border-radius: 6px;
}

.exercise-field:focus-within,
.exercise-field:hover {
  border-color: hsl(var(--primary));
}

.exercise-field button {
  min-width: 0;
  min-height: 30px;
  padding: 4px 10px;
  font: inherit;
  line-height: 1.5;
  color: inherit;
  cursor: pointer;
  background: none;
  border: 0;
}

.field-choice {
  display: flex;
  flex: 1;
  gap: 6px;
  align-items: center;
  justify-content: space-between;
  text-align: left;
}

.exercise-field .field-clear {
  color: hsl(var(--muted-foreground));
}
</style>
