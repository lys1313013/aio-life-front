<script setup lang="ts">
import type { Rule } from 'ant-design-vue/es/form';

import type { VariableValue } from './query-variables';

import type { GoalEntity } from '#/api/core/goal';
import type { View } from '#/api/core/statistics';
import type { ApiRequests } from '#/api/payload';

import { computed, ref, watch } from 'vue';

import {
  Button as AButton,
  DatePicker as ADatePicker,
  Form as AForm,
  FormItem as AFormItem,
  Input as AInput,
  InputNumber as AInputNumber,
  Select as ASelect,
  SelectOption as ASelectOption,
  Switch as ASwitch,
  message,
} from 'ant-design-vue';

import {
  createGoal,
  deleteGoals,
  previewGoalProgress,
  previewPeriod,
  refreshGoalRows,
  updateGoal,
} from '#/api/core/goal';
import { cycleSummary } from '#/api/core/goal-progress';
import { PROGRESS_STATUS } from '#/api/core/progress-status';
import { getStatisticViews } from '#/api/core/statistics';
import { changedFields } from '#/api/payload';
import { AppModalDelete, AppModal as Modal } from '#/components/app-modal';

import { cycleTarget, measureUnit } from './cycle';
import { goalForm, useGoalDrafts } from './goal-drafts';
import GoalCycleForm from './GoalCycleForm.vue';
import GoalMeasure from './GoalMeasure.vue';
import GoalPeriod from './GoalPeriod.vue';
import {
  queryVariables,
  readVariableValues,
  variableKind,
  variableSources,
  writeVariableValues,
} from './query-variables';

const emit = defineEmits<{
  deleted: [id: string];
  saved: [record: GoalEntity];
}>();
const progressSources = [
  { id: 'manual', label: '手动填写' },
  { id: 'view', label: '自动统计' },
  { id: 'graphql', label: 'GraphQL 查询' },
] as const;

const cycleSources = [
  { id: 'manual', label: '手动记录' },
  { id: 'view', label: '自动统计' },
] as const;
// Modal & Form
const modalVisible = ref(false);
const formRef = ref();
const submitLoading = ref(false);
const previewLoading = ref(false);
const recording = ref(false);
const previewText = ref('');
const queryError = ref('');
const variableValues = ref<Record<string, VariableValue>>({});
const variableDefinition = computed(() => {
  try {
    return { fields: queryVariables(formState.value.progressQuery), error: '' };
  } catch (error) {
    return { fields: [], error: (error as Error).message };
  }
});
function resetVariables() {
  try {
    variableValues.value = readVariableValues(
      formState.value.progressQuery,
      formState.value.progressVariables,
      formState.value.progressVariableBindings,
    );
  } catch (error) {
    variableValues.value = {};
    queryError.value = (error as Error).message;
  }
}
function queryPayload(opening = false) {
  const form = formState.value;
  const mode = {
    progressMode: form.progressMode,
    targetOperator: form.targetOperator,
    viewMeasure:
      form.progressMode === 'view' && !form.cycleRule && form.viewMeasure
        ? JSON.parse(JSON.stringify(form.viewMeasure))
        : null,
  };
  if (form.progressMode !== 'graphql') return mode;
  const query = {
    ...mode,
    progressQuery: form.progressQuery,
    progressVariables: form.progressVariables,
    progressVariableBindings: form.progressVariableBindings,
    progressValuePath: form.progressValuePath,
  };
  try {
    if (!form.progressQuery.trim() || !form.progressValuePath.trim())
      throw new Error('请填写查询和结果路径');
    return {
      ...query,
      ...writeVariableValues(form.progressQuery, variableValues.value),
    };
  } catch (error) {
    // 无效的已存查询仍可打开修正，预览、保存时照常校验。
    if (opening) return query;
    throw error;
  }
}
type GoalDraft = Omit<ApiRequests['GoalUpdateReq'], 'id'>;
let original: GoalDraft = {};
function goalDraft(opening = false): GoalDraft {
  const form = formState.value;
  return {
    isPinned: form.isPinned,
    title: form.title,
    type: form.type,
    status: form.status,
    cycleRule: form.cycleRule
      ? JSON.parse(JSON.stringify(form.cycleRule))
      : null,
    targetValue: form.cycleRule
      ? cycleTarget(form.cycleRule, form.targetValue)
      : (form.targetValue ?? null),
    // 切回手动模式时仅提交用户确实修改过的当前值。
    currentValue:
      !form.cycleRule && (opening || form.progressMode === 'manual')
        ? (form.currentValue ?? null)
        : undefined,
    ...queryPayload(opening),
    startDate: form.startDate?.format('YYYY-MM-DD HH:mm:ss') ?? null,
    endDate: form.endDate?.format('YYYY-MM-DD HH:mm:ss') ?? null,
    description: form.description,
    tags: form.tags
      .split(/[,，]/)
      .map((tag) => tag.trim())
      .filter(Boolean),
  };
}

let revision = 0;
async function previewQuery() {
  if (
    previewLoading.value ||
    submitLoading.value ||
    recording.value ||
    unavailable.value
  )
    return;
  const tag = revision;
  previewLoading.value = true;
  previewText.value = '';
  queryError.value = '';
  try {
    validatePeriod(views.value);
    if (formState.value.cycleRule) {
      const result = await previewPeriod(goalDraft(), formState.value.id);
      if (tag === revision) previewText.value = cycleSummary(result);
      return;
    }
    const result = await previewGoalProgress({
      ...queryPayload(),
      targetValue: formState.value.targetValue,
      startDate: formState.value.startDate?.format('YYYY-MM-DD HH:mm:ss'),
      endDate: formState.value.endDate?.format('YYYY-MM-DD HH:mm:ss'),
    });
    if (tag !== revision) return;
    previewText.value = `当前值 ${result.currentValue} · ${result.progressPercent}% · ${result.achieved ? '已达标' : '未达标'}`;
  } catch (error) {
    if (tag === revision)
      queryError.value = error instanceof Error ? error.message : '预览失败';
  } finally {
    if (tag === revision) previewLoading.value = false;
  }
}

const formState = ref(goalForm());
const {
  customStart,
  chooseMode,
  chooseProgress,
  chooseScope,
  chooseType,
  resetDrafts,
  toggleCycle,
  validatePeriod,
} = useGoalDrafts(formState);

const views = ref<View[]>([]);
const loadingViews = ref(false);
const viewError = ref('');
let catalogVersion = 0;
const usesView = computed(
  () => modalVisible.value && formState.value.progressMode === 'view',
);
const unavailable = computed(
  () => usesView.value && (loadingViews.value || views.value.length === 0),
);
async function loadViews() {
  if (loadingViews.value) return;
  const tag = ++catalogVersion;
  loadingViews.value = true;
  viewError.value = '';
  try {
    const catalog = await getStatisticViews();
    if (tag === catalogVersion) views.value = catalog;
  } catch (error) {
    if (tag === catalogVersion)
      viewError.value =
        error instanceof Error ? error.message : '数据源加载失败';
  } finally {
    if (tag === catalogVersion) loadingViews.value = false;
  }
}
watch(
  usesView,
  (active) => {
    if (active && views.value.length === 0) void loadViews();
  },
  { flush: 'sync' },
);
watch(
  [formState, variableValues, modalVisible],
  () => {
    revision++;
    previewLoading.value = false;
    previewText.value = '';
    queryError.value = '';
  },
  { deep: true, flush: 'sync' },
);
watch(variableDefinition, ({ fields }) => {
  for (const variable of fields) {
    variableValues.value[variable.name] ??= {
      source: 'fixed',
      value: '',
    };
  }
});

const rules: Record<string, Rule[]> = {
  title: [{ required: true, message: '请输入标题', trigger: 'blur' }],
  type: [{ required: true, message: '请选择类型', trigger: 'change' }],
  status: [{ required: true, message: '请选择状态', trigger: 'change' }],
};

const deleteGoal = async (id: string) => {
  try {
    await deleteGoals([id]);
    message.success('删除成功');
    modalVisible.value = false;
    emit('deleted', id);
  } catch (error) {
    console.error('Failed to delete goal:', error);
  }
};
const handleSave = async () => {
  if (
    submitLoading.value ||
    previewLoading.value ||
    recording.value ||
    unavailable.value
  )
    return;
  submitLoading.value = true;
  try {
    await formRef.value.validate();
    validatePeriod(views.value);

    const { id } = formState.value;
    const draft = goalDraft();
    const payload = id ? changedFields(original, draft) : draft;
    if (id && Object.keys(payload).length === 0) {
      modalVisible.value = false;
      return;
    }
    const saved = id
      ? await updateGoal({ ...payload, id })
      : await createGoal(payload);
    const [refreshed] = await refreshGoalRows([saved]);
    emit('saved', refreshed!);

    modalVisible.value = false;
  } catch (error) {
    queryError.value =
      error instanceof Error ? error.message : '请检查目标配置';
  } finally {
    submitLoading.value = false;
  }
};

defineExpose({
  open(item?: GoalEntity, defaultPinned = false) {
    if (recording.value || submitLoading.value) return;
    modalVisible.value = false;
    catalogVersion++;
    views.value = [];
    loadingViews.value = false;
    viewError.value = '';
    resetDrafts();
    formState.value = goalForm(item, defaultPinned);
    resetVariables();
    original = item ? goalDraft(true) : {};
    modalVisible.value = true;
  },
});
</script>
<template>
  <Modal
    v-model:open="modalVisible"
    :confirm-loading="submitLoading"
    :closable="!previewLoading && !recording"
    :ok-button-props="{ disabled: previewLoading || recording || unavailable }"
    :cancel-button-props="{ disabled: recording }"
    @ok="handleSave"
    width="600px"
  >
    <template #footer-leading>
      <AppModalDelete
        v-if="formState.id"
        :disabled="submitLoading || recording || previewLoading"
        title="确定删除这个目标吗？"
        :action="() => deleteGoal(formState.id!)"
      />
    </template>
    <AForm ref="formRef" :model="formState" :rules="rules" layout="vertical">
      <AFormItem label="标题" name="title">
        <AInput v-model:value="formState.title" allow-clear />
      </AFormItem>

      <GoalPeriod
        v-if="original.cycleRule && formState.id && modalVisible"
        :key="formState.id"
        :id="formState.id"
        :start="original.startDate?.slice(0, 10)"
        :end="original.endDate?.slice(0, 10)"
        :disabled="previewLoading || submitLoading"
        @busy="recording = $event"
        @saved="emit('saved', $event)"
      />
      <div class="flex gap-4">
        <AFormItem label="周期目标">
          <ASwitch
            aria-label="周期目标"
            :checked="!!formState.cycleRule"
            :disabled="!!original.cycleRule || submitLoading || previewLoading"
            @change="toggleCycle(Boolean($event))"
          />
        </AFormItem>
        <AFormItem
          :label="formState.cycleRule ? '考核周期' : '类型'"
          name="type"
          class="flex-1"
        >
          <ASelect
            :value="formState.type"
            @change="chooseType(Number($event))"
            placeholder="请选择"
            aria-label="目标类型"
          >
            <ASelectOption :value="1">日</ASelectOption>
            <ASelectOption :value="2">周</ASelectOption>
            <ASelectOption :value="3">月</ASelectOption>
            <ASelectOption :value="4">季度</ASelectOption>
            <ASelectOption :value="5">半年</ASelectOption>
            <ASelectOption :value="6">年度</ASelectOption>
            <template v-if="!formState.cycleRule">
              <ASelectOption :value="7">三年</ASelectOption>
              <ASelectOption :value="8">五年</ASelectOption>
              <ASelectOption :value="9">十年</ASelectOption>
              <ASelectOption :value="10">终生</ASelectOption>
            </template>
          </ASelect>
        </AFormItem>

        <AFormItem label="状态" name="status" class="flex-1">
          <ASelect v-model:value="formState.status" placeholder="请选择">
            <ASelectOption :value="PROGRESS_STATUS.NOT_STARTED">
              <span class="inline-flex items-center gap-2">
                <span class="h-2 w-2 rounded-full bg-gray-400"></span>
                待开始
              </span>
            </ASelectOption>
            <ASelectOption :value="PROGRESS_STATUS.IN_PROGRESS">
              <span class="inline-flex items-center gap-2">
                <span class="h-2 w-2 rounded-full bg-blue-500"></span>
                进行中
              </span>
            </ASelectOption>
            <ASelectOption :value="PROGRESS_STATUS.COMPLETED">
              <span class="inline-flex items-center gap-2">
                <span class="h-2 w-2 rounded-full bg-green-500"></span>
                已完成
              </span>
            </ASelectOption>
            <ASelectOption :value="PROGRESS_STATUS.ON_HOLD">
              <span class="inline-flex items-center gap-2">
                <span class="h-2 w-2 rounded-full bg-orange-500"></span>
                搁置
              </span>
            </ASelectOption>
          </ASelect>
        </AFormItem>
      </div>

      <AFormItem label="进度来源">
        <div
          class="flex gap-1 rounded-xl bg-muted p-1"
          role="group"
          aria-label="进度来源"
        >
          <button
            v-for="option in formState.cycleRule
              ? cycleSources
              : progressSources"
            :key="option.id"
            type="button"
            class="min-h-11 flex-1 rounded-lg px-1 text-sm font-medium"
            :class="
              formState.progressMode === option.id
                ? 'bg-primary text-primary-foreground'
                : 'bg-muted text-foreground'
            "
            :disabled="submitLoading || previewLoading"
            :aria-pressed="formState.progressMode === option.id"
            @click="chooseProgress(option.id)"
          >
            {{ option.label }}
          </button>
        </div>
      </AFormItem>

      <div
        v-if="usesView && !loadingViews && views.length === 0"
        class="mb-3 flex items-center justify-between text-sm"
        role="alert"
      >
        {{ viewError || '暂无可用数据源，请联系管理员发布统计视图' }}
        <AButton type="link" @click="loadViews">重试</AButton>
      </div>
      <template v-if="formState.cycleRule">
        <GoalCycleForm
          v-model="formState.cycleRule"
          :automatic="formState.progressMode === 'view'"
          :views="views"
          :pending="loadingViews"
          @mode="chooseMode"
          @scope="chooseScope"
          v-model:target="formState.targetValue"
          :type="formState.type"
        />
        <div class="grid grid-cols-2 gap-3">
          <AFormItem label="生效日期" required>
            <ADatePicker
              v-model:value="formState.startDate"
              class="w-full"
              aria-label="生效日期"
              @change="customStart = true"
              :allow-clear="false"
            />
          </AFormItem>
          <AFormItem label="结束日期">
            <ADatePicker
              v-model:value="formState.endDate"
              class="w-full"
              aria-label="结束日期"
              placeholder="长期有效"
            />
          </AFormItem>
        </div>
        <div class="mb-4 flex flex-wrap items-center gap-2">
          <AButton
            v-if="formState.progressMode === 'view'"
            :loading="previewLoading"
            :disabled="submitLoading || recording || unavailable"
            @click="previewQuery"
          >
            预览本期
          </AButton>
          <span v-if="previewText" role="status">{{ previewText }}</span>
          <span
            v-else-if="formState.progressMode === 'manual'"
            class="text-muted-foreground"
            >保存后可按日期记录完成量</span
          >
        </div>
      </template>
      <template v-else>
        <GoalMeasure
          v-if="
            formState.progressMode === 'view' &&
            formState.viewMeasure &&
            modalVisible
          "
          :key="formState.id"
          :index="1"
          :catalog="views"
          :pending="loadingViews"
          v-model="formState.viewMeasure"
        />
        <div class="flex flex-wrap gap-x-3">
          <AFormItem
            v-if="formState.progressMode === 'manual'"
            label="当前值"
            name="currentValue"
            class="flex-1"
          >
            <AInputNumber
              v-model:value="formState.currentValue"
              :min="0"
              placeholder="当前值"
              class="w-full"
            />
          </AFormItem>
          <AFormItem label="目标值" name="targetValue" class="flex-1">
            <AInputNumber
              v-model:value="formState.targetValue"
              :min="0"
              placeholder="目标值"
              :addon-after="
                usesView ? measureUnit(views, formState.viewMeasure) : undefined
              "
              class="w-full"
            />
          </AFormItem>
          <AFormItem
            label="达标条件"
            :class="
              formState.progressMode === 'manual' ? 'w-full' : 'min-w-0 flex-1'
            "
          >
            <ASelect
              v-model:value="formState.targetOperator"
              aria-label="达标条件"
            >
              <ASelectOption value="gte">达到（≥）</ASelectOption>
              <ASelectOption value="gt">超过（＞）</ASelectOption>
            </ASelect>
          </AFormItem>
        </div>
        <template v-if="formState.progressMode === 'graphql'">
          <AFormItem label="GraphQL 查询">
            <AInput.TextArea
              v-model:value="formState.progressQuery"
              aria-label="GraphQL 查询"
              :rows="7"
              placeholder="query { ... }"
            />
          </AFormItem>
          <p
            v-if="variableDefinition.error"
            role="alert"
            class="text-destructive"
          >
            {{ variableDefinition.error }}
          </p>
          <AFormItem
            v-for="variable in variableDefinition.fields"
            :key="variable.name"
            :label="variable.name"
            :required="variable.required"
          >
            <div
              class="flex flex-col gap-2"
              v-if="variableValues[variable.name]"
            >
              <ASelect
                v-if="variable.type.replaceAll('!', '') === 'String'"
                v-model:value="variableValues[variable.name]!.source"
                :aria-label="`${variable.name}来源`"
                :options="variableSources"
              />
              <template
                v-if="variableValues[variable.name]!.source === 'fixed'"
              >
                <ASelect
                  v-if="variableKind(variable) === 'boolean'"
                  v-model:value="variableValues[variable.name]!.value"
                  :aria-label="variable.name"
                  :options="[
                    { label: '是', value: 'true' },
                    { label: '否', value: 'false' },
                  ]"
                />
                <AInput.TextArea
                  v-else-if="variableKind(variable) === 'json'"
                  v-model:value="variableValues[variable.name]!.value"
                  :aria-label="variable.name"
                  :rows="3"
                  placeholder="填写对象或列表"
                />
                <AInput
                  v-else
                  v-model:value="variableValues[variable.name]!.value"
                  :aria-label="variable.name"
                  :type="
                    variableKind(variable) === 'number' ? 'number' : 'text'
                  "
                  :placeholder="`请输入${variable.name}`"
                />
              </template>
            </div>
          </AFormItem>
          <AFormItem
            label="结果路径"
            help="相对于 data，例如 progress.exerciseCount.max；已存在字段的 null 按空集合计为 0"
          >
            <AInput
              v-model:value="formState.progressValuePath"
              aria-label="结果路径"
            />
          </AFormItem>
        </template>
        <div class="flex gap-4">
          <AFormItem
            label="开始"
            name="startDate"
            class="min-w-0 flex-1"
            :required="usesView"
          >
            <ADatePicker
              v-model:value="formState.startDate"
              class="w-full"
              :placeholder="usesView ? '请选择日期' : '可选'"
              :show-time="!usesView"
            />
          </AFormItem>

          <AFormItem
            label="结束"
            name="endDate"
            class="min-w-0 flex-1"
            :required="usesView"
          >
            <ADatePicker
              v-model:value="formState.endDate"
              class="w-full"
              :placeholder="usesView ? '请选择日期' : '可选'"
              :show-time="!usesView"
            />
          </AFormItem>
        </div>
        <div
          v-if="formState.progressMode !== 'manual'"
          class="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted px-3 py-2"
        >
          <span
            v-if="previewText"
            role="status"
            class="text-sm font-medium text-primary"
            >{{ previewText }}</span
          >
          <span v-else class="text-sm text-muted-foreground">{{
            usesView ? '按整天统计，含起止日' : '预览不会保存修改'
          }}</span>
          <AButton
            :loading="previewLoading"
            :disabled="submitLoading || recording || unavailable"
            @click="previewQuery"
          >
            执行预览
          </AButton>
        </div>
      </template>
      <p
        v-if="
          original.progressMode === 'graphql' &&
          formState.progressMode !== 'graphql'
        "
        class="mb-3 text-sm text-muted-foreground"
      >
        保存后会替换原 GraphQL 查询。
      </p>
      <p v-if="queryError" role="alert" class="text-destructive">
        {{ queryError }}
      </p>
      <AFormItem label="标签" name="tags">
        <AInput
          v-model:value="formState.tags"
          placeholder="多个标签用逗号分隔"
          allow-clear
        />
      </AFormItem>

      <AFormItem label="描述" name="description">
        <AInput
          v-model:value="formState.description"
          placeholder="请输入描述..."
          allow-clear
        />
      </AFormItem>
      <AFormItem label="固定到首页" name="isPinned">
        <ASwitch
          v-model:checked="formState.isPinned"
          :checked-value="1"
          :un-checked-value="0"
        />
      </AFormItem>
    </AForm>
  </Modal>
</template>
