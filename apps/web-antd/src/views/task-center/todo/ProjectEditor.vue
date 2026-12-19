<script setup lang="ts">
import type { TaskProject } from '#/api/core/todo';

import { ref } from 'vue';

import { Check } from '@vben/icons';

import { createTaskProject, updateTaskProject } from '#/api/core/todo';
import { AppModal } from '#/components/app-modal';

import { colors, glyph, glyphs, image } from './artwork';
import CoverPicker from './CoverPicker.vue';

const props = defineProps<{ project?: TaskProject }>();
const emit = defineEmits<{ close: []; saved: [project: TaskProject] }>();
const original = props.project;
const form = ref({
  name: original?.name ?? '',
  icon: original?.icon ?? 'panels-top-left',
  color: original?.color ?? '#8162d4',
  coverKey: original?.coverKey ?? null,
});
const error = ref('');
const saving = ref(false);
async function save() {
  if (saving.value) return;
  const data = { ...form.value, name: form.value.name.trim() };
  if (!data.name) {
    error.value = '请填写项目名称';
    return;
  }
  saving.value = true;
  try {
    emit(
      'saved',
      original
        ? await updateTaskProject(original.id, {
            ...data,
            version: original.version,
          })
        : await createTaskProject(data),
    );
  } catch {
    error.value =
      '操作失败，已保留编辑内容。若版本冲突，请取消后刷新并重新编辑。';
  } finally {
    saving.value = false;
  }
}
</script>
<template>
  <AppModal
    open
    :title="original ? '编辑项目' : '新建项目'"
    :ok-text="original ? '保存修改' : '创建项目'"
    :width="484"
    :confirm-loading="saving"
    @cancel="emit('close')"
    @ok="save"
  >
    <div class="space-y-4" :style="{ '--project': form.color }">
      <div class="preview">
        <img
          v-if="image(form.coverKey)"
          :src="image(form.coverKey)"
          class="absolute right-0 h-full w-3/5 object-cover"
          alt=""
        />
        <component
          :size="72"
          :is="glyph(form.icon)"
          v-else
          class="absolute right-8 rotate-12 text-7xl opacity-25"
        />
        <span
          class="relative z-10 flex max-w-[65%] items-center gap-2 rounded-lg bg-card/95 p-3 font-semibold"
          ><component :size="14" :is="glyph(form.icon)" /><span
            class="truncate text-foreground"
            >{{ form.name || '项目名称' }}</span
          ></span
        >
      </div>
      <label class="block"
        >项目名称<input
          v-model="form.name"
          autofocus
          aria-label="项目名称"
          maxlength="40"
          placeholder="例如，春季旅行计划"
          class="mt-1 w-full rounded-lg border border-border bg-card p-2"
      /></label>
      <div>
        项目图标
        <div class="picker">
          <button
            v-for="g in glyphs"
            :key="g.key"
            :aria-label="`图标${g.label}`"
            :aria-pressed="form.icon === g.key"
            class="bg-muted"
            @click="form.icon = g.key"
          >
            <component :size="17" :is="g.icon" />
          </button>
        </div>
      </div>
      <div>
        项目标识色
        <div class="picker">
          <button
            v-for="[color, name] in colors"
            :key="color"
            :aria-label="name"
            :aria-pressed="form.color === color"
            @click="form.color = color"
          >
            <span
              class="grid size-6 place-items-center rounded-full"
              :style="{ background: color }"
              ><Check
                v-if="form.color === color"
                class="text-primary-foreground"
                :size="16"
            /></span>
          </button>
        </div>
      </div>
      <CoverPicker
        v-model="form.coverKey"
        label="项目封面"
        :disabled="saving"
      />
      <div v-if="error" role="alert" class="text-destructive">{{ error }}</div>
    </div>
  </AppModal>
</template>
<style scoped>
.preview {
  position: relative;
  display: flex;
  align-items: center;
  height: 108px;
  padding: 18px;
  overflow: hidden;
  color: var(--project);
  background: color-mix(in srgb, var(--project) 15%, hsl(var(--card)));
  border-radius: 14px;
}

.picker {
  display: grid;
  grid-template-columns: repeat(8, minmax(0, 1fr));
  gap: 6px;
  margin-top: 8px;
}

.picker button {
  display: grid;
  place-items: center;
  min-height: 34px;
  font-size: 17px;
  border-radius: 7px;
}

.picker button[aria-pressed='true'] {
  outline: 2px solid hsl(var(--primary));
}
</style>
