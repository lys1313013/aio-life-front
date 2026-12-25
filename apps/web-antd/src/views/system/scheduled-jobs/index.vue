<script setup lang="ts">
import type {
  ScheduledJobLogVO,
  ScheduledJobUpdateRequest,
  ScheduledJobVO,
} from '#/api/core/scheduled-job';

import {
  computed,
  onActivated,
  onBeforeUnmount,
  onDeactivated,
  onMounted,
  ref,
  shallowReactive,
  watch,
} from 'vue';

import {
  EditOutlined,
  HistoryOutlined,
  PlayCircleOutlined,
  ReloadOutlined,
} from '@ant-design/icons-vue';
import {
  Alert,
  Button,
  Empty,
  Input,
  InputNumber,
  message,
  Pagination,
  Popconfirm,
  Select,
  Skeleton,
  Spin,
  Switch,
  Tag,
} from 'ant-design-vue';

import {
  previewScheduledJob,
  queryScheduledJobLogs,
  queryScheduledJobs,
  runScheduledJob,
  updateScheduledJob,
} from '#/api/core/scheduled-job';
import { AppModal } from '#/components/app-modal';

const jobs = ref<ScheduledJobVO[]>([]);
const loading = ref(false);
let refreshing = false;
const loaded = ref(false);
const loadFailed = ref(false);
const busy = ref<Record<string, boolean>>({});
const toggling = shallowReactive(new Map<string, ScheduledJobVO>());
const editing = ref<null | ScheduledJobVO>(null);
const editOpen = ref(false);
const saving = ref(false);
const mode = ref<'daily' | ScheduledJobVO['scheduleType']>('daily');
const intervalMode = computed(
  () => mode.value === 'FIXED_DELAY' || mode.value === 'FIXED_RATE',
);
const units = [
  { label: '秒', value: 1000 },
  { label: '分钟', value: 60_000 },
  { label: '小时', value: 3_600_000 },
];
function duration(ms: number) {
  const unit =
    ms > 0 && ms % 3_600_000 === 0
      ? units[2]!
      : ms > 0 && ms % 60_000 === 0
        ? units[1]!
        : units[0]!;
  return { amount: ms / unit.value, unit: unit.value, label: unit.label };
}
function rule(job: ScheduledJobVO) {
  if (job.scheduleType === 'CRON') return job.cron;
  const period = duration(job.intervalMs!);
  const time = `${period.amount} ${period.label}`;
  return job.scheduleType === 'FIXED_DELAY'
    ? `完成后等待 ${time}`
    : `每 ${time}一次`;
}
const interval = ref(duration(60_000));
const initial = ref(duration(0));
const preview = ref('');
const previewing = ref(false);
let previewVersion = 0;
const dailyTime = ref('07:00');
const cron = ref('0 0 7 * * ?');
const formError = ref('');
const logJob = ref<null | ScheduledJobVO>(null);
const logOpen = ref(false);
const logs = ref<ScheduledJobLogVO[]>([]);
const logsLoading = ref(false);
const logsLoaded = ref(false);
const logsFailed = ref(false);
const page = ref(1);
const total = ref(0);
let listVersion = 0;
let logVersion = 0;
let poll: ReturnType<typeof setInterval> | undefined;
let active = true;
const effectiveCron = computed(() => {
  if (mode.value === 'CRON') return cron.value.trim();
  const [hours, minutes] = dailyTime.value.split(':');
  return `0 ${Number(minutes)} ${Number(hours)} * * ?`;
});
const statusLabels = {
  FAILED: '失败',
  INTERRUPTED: '结果未知',
  RUNNING: '执行中',
  SKIPPED: '已跳过',
  SUCCESS: '完成',
};
const statusColors = {
  FAILED: 'error',
  INTERRUPTED: 'warning',
  RUNNING: 'processing',
  SKIPPED: 'default',
  SUCCESS: 'success',
};

async function loadJobs(background = false) {
  const version = ++listVersion;
  refreshing = true;
  loading.value = !background;
  try {
    const result = await queryScheduledJobs();
    if (version !== listVersion) return;
    jobs.value = result.map((job) => toggling.get(job.id) ?? job);
    loaded.value = true;
    loadFailed.value = false;
  } catch {
    if (version === listVersion) loadFailed.value = true;
  } finally {
    if (version === listVersion) {
      loading.value = false;
      refreshing = false;
    }
  }
}
function replaceJob(updated: ScheduledJobVO) {
  ++listVersion;
  refreshing = false;
  loading.value = false;
  jobs.value = jobs.value.map((job) => (job.id === updated.id ? updated : job));
}
async function toggle(job: ScheduledJobVO) {
  if (busy.value[job.id] || toggling.has(job.id)) return;
  const isEnabled = job.isEnabled === 1 ? 0 : 1;
  const optimistic = { ...job, isEnabled, nextExecutionTime: null };
  toggling.set(job.id, optimistic);
  jobs.value = jobs.value.map((row) => (row.id === job.id ? optimistic : row));
  try {
    replaceJob(
      await updateScheduledJob(job.id, {
        scheduleType: job.scheduleType,
        cron: job.cron,
        intervalMs: job.intervalMs,
        initialDelayMs: job.initialDelayMs,
        isEnabled,
        revision: job.revision,
      }),
    );
  } catch {
    replaceJob(job);
  } finally {
    toggling.delete(job.id);
  }
}
function edit(job: ScheduledJobVO) {
  if (toggling.has(job.id)) return;
  editing.value = { ...job };
  cron.value = job.cron ?? '0 0 7 * * ?';
  interval.value = duration(job.intervalMs ?? 60_000);
  initial.value = duration(job.initialDelayMs ?? 0);
  formError.value = '';
  const daily = /^0 (\d{1,2}) (\d{1,2}) \* \* [*?]$/.exec(job.cron ?? '');
  mode.value = daily ? 'daily' : job.scheduleType;
  dailyTime.value = daily
    ? `${daily[2]!.padStart(2, '0')}:${daily[1]!.padStart(2, '0')}`
    : '07:00';
  editOpen.value = true;
}
watch(
  [editing, mode, dailyTime, cron, interval, initial],
  () => {
    ++previewVersion;
    preview.value = '';
    formError.value = '';
    previewing.value = false;
  },
  { deep: true },
);

function milliseconds(input: ReturnType<typeof duration>) {
  if (input.amount == null) return Number.NaN;
  const value = input.amount * input.unit;
  return Math.abs(value - Math.round(value)) < 0.000_001 &&
    value <= 2_147_483_647
    ? Math.round(value)
    : Number.NaN;
}

function schedule(job: ScheduledJobVO): ScheduledJobUpdateRequest | undefined {
  const common = { isEnabled: job.isEnabled, revision: job.revision };
  if (intervalMode.value) {
    const intervalMs = milliseconds(interval.value);
    const initialDelayMs = milliseconds(initial.value);
    if (!(intervalMs >= 1000 && initialDelayMs >= 0)) {
      formError.value =
        '间隔至少 1 秒，首次延迟可为 0。请填写有效时长，最长约 596 小时。';
      return;
    }
    return {
      ...common,
      scheduleType: mode.value,
      intervalMs,
      initialDelayMs,
      cron: null,
    };
  }
  if (
    (mode.value === 'daily' && !/^\d{2}:\d{2}$/.test(dailyTime.value)) ||
    !effectiveCron.value
  ) {
    formError.value = '请填写执行时间';
    return;
  }
  return {
    ...common,
    scheduleType: 'CRON',
    cron: effectiveCron.value,
    intervalMs: null,
    initialDelayMs: null,
  };
}
async function previewTime() {
  if (!editing.value || previewing.value) return;
  const data = schedule(editing.value);
  if (!data) return;
  const version = ++previewVersion;
  previewing.value = true;
  try {
    const time = await previewScheduledJob(data);
    if (version === previewVersion) preview.value = time;
  } catch {
    /* 请求拦截器提示。 */
  } finally {
    if (version === previewVersion) previewing.value = false;
  }
}
async function save() {
  if (!editing.value || saving.value) return;
  const data = schedule(editing.value);
  if (!data) return;
  saving.value = true;
  try {
    replaceJob(await updateScheduledJob(editing.value.id, data));
    editOpen.value = false;
    message.success('已保存');
  } catch {
    /* 请求拦截器提示。 */
  } finally {
    saving.value = false;
  }
}
async function run(job: ScheduledJobVO) {
  if (busy.value[job.id] || toggling.has(job.id)) return;
  busy.value[job.id] = true;
  try {
    await runScheduledJob(job.id);
    message.success('已提交执行');
    openLogs(job);
  } catch {
    /* 请求拦截器提示。 */
  } finally {
    busy.value[job.id] = false;
  }
}
function openLogs(job: ScheduledJobVO) {
  ++logVersion;
  logJob.value = job;
  logs.value = [];
  page.value = 1;
  total.value = 0;
  logsLoaded.value = false;
  logsFailed.value = false;
  logOpen.value = true;
  void loadLogs();
  startPoll();
}
async function loadLogs(targetPage = page.value) {
  if (!logJob.value) return;
  const version = ++logVersion;
  logsLoading.value = true;
  try {
    const result = await queryScheduledJobLogs(logJob.value.id, targetPage);
    if (version !== logVersion || !logOpen.value) return;
    logs.value = result.items;
    total.value = result.total;
    page.value = targetPage;
    logsLoaded.value = true;
    logsFailed.value = false;
  } catch {
    if (version === logVersion) {
      logsFailed.value = true;
      stopPoll();
    }
  } finally {
    if (version === logVersion) logsLoading.value = false;
  }
}
function stopPoll() {
  if (poll) clearInterval(poll);
  poll = undefined;
}
function startPoll() {
  stopPoll();
  if (!active || !logOpen.value) return;
  poll = setInterval(() => {
    if (document.visibilityState === 'visible' && !logsLoading.value)
      void loadLogs();
  }, 5000);
}
async function retryLogs() {
  await loadLogs();
  if (!logsFailed.value) startPoll();
}
watch(logOpen, (open) => {
  if (!open) {
    ++logVersion;
    logsLoading.value = false;
    stopPoll();
  }
});
// 固定延迟的实际完成时间由服务端决定，只在计划到期后读取新排期。
let schedulePoll: ReturnType<typeof setInterval>;
onMounted(() => {
  void loadJobs();
  schedulePoll = setInterval(() => {
    if (
      !active ||
      document.visibilityState !== 'visible' ||
      refreshing ||
      loadFailed.value ||
      editOpen.value ||
      logOpen.value ||
      toggling.size > 0
    )
      return;
    const due = jobs.value.some(
      ({ nextExecutionTime }) =>
        nextExecutionTime &&
        Date.parse(`${nextExecutionTime.replace(' ', 'T')}+08:00`) <=
          Date.now(),
    );
    if (due) void loadJobs(true);
  }, 5000);
});
onActivated(() => {
  active = true;
  if (!refreshing) void loadJobs();
  startPoll();
});
onDeactivated(() => {
  active = false;
  refreshing = false;
  ++listVersion;
  ++logVersion;
  loading.value = false;
  logsLoading.value = false;
  stopPoll();
});
onBeforeUnmount(() => {
  clearInterval(schedulePoll);
  ++listVersion;
  ++logVersion;
  stopPoll();
});
</script>

<template>
  <div class="min-h-full bg-background/50 p-4 lg:p-6">
    <div class="mb-4 flex items-center justify-between gap-3">
      <h2 class="text-xl font-bold text-card-foreground">定时任务</h2>
      <Button aria-label="刷新任务" :loading="loading" @click="loadJobs()">
        <ReloadOutlined />
      </Button>
    </div>
    <Alert
      v-if="jobs.some((job) => !job.schedulerEnabled)"
      class="mb-4"
      type="warning"
      message="当前服务的任务调度总开关已关闭"
    />
    <Alert
      v-if="loadFailed"
      class="mb-4"
      type="error"
      message="任务加载失败，请刷新重试"
    />
    <div
      v-if="!loaded && loading"
      class="grid gap-4 lg:grid-cols-2"
      aria-label="加载任务"
    >
      <div v-for="item in 2" :key="item" class="rounded-xl bg-card p-5">
        <Skeleton active :paragraph="{ rows: 4 }" />
      </div>
    </div>
    <Empty v-else-if="loaded && jobs.length === 0" description="暂无任务" />
    <div v-else class="grid items-start gap-4 lg:grid-cols-2">
      <section
        v-for="job in jobs"
        :key="job.id"
        class="min-w-0 rounded-xl bg-card p-5 text-card-foreground"
        :aria-label="job.name"
      >
        <div class="mb-4 flex items-center justify-between gap-3">
          <h3 class="min-w-0 break-words font-medium">{{ job.name }}</h3>
          <Switch
            :aria-label="`${job.name}自动调度`"
            :aria-disabled="toggling.has(job.id) || undefined"
            :checked="job.isEnabled === 1"
            :disabled="busy[job.id]"
            @change="toggle(job)"
          />
        </div>
        <dl class="space-y-2 text-sm">
          <div class="flex flex-wrap justify-between gap-x-4 gap-y-1">
            <dt class="text-muted-foreground">执行规则</dt>
            <dd class="break-all font-mono">{{ rule(job) }}</dd>
          </div>
          <div class="flex flex-wrap justify-between gap-x-4 gap-y-1">
            <dt class="text-muted-foreground">下次执行</dt>
            <dd>
              {{
                job.nextExecutionTime ??
                (job.isEnabled === 1
                  ? toggling.has(job.id)
                    ? '—'
                    : '调度已关闭'
                  : '已暂停')
              }}
            </dd>
          </div>
        </dl>
        <div class="mt-4 flex justify-end gap-2">
          <Button
            :aria-label="`编辑${job.name}`"
            :aria-disabled="toggling.has(job.id) || undefined"
            :disabled="busy[job.id]"
            @click="edit(job)"
          >
            <EditOutlined />
          </Button>
          <Popconfirm
            :title="`立即执行「${job.name}」？可能触发业务通知。`"
            ok-text="执行"
            cancel-text="取消"
            :disabled="
              busy[job.id] || toggling.has(job.id) || !job.schedulerEnabled
            "
            @confirm="run(job)"
          >
            <Button
              :aria-label="`立即执行${job.name}`"
              :aria-disabled="toggling.has(job.id) || undefined"
              :loading="busy[job.id]"
              :disabled="!job.schedulerEnabled"
            >
              <PlayCircleOutlined />
            </Button>
          </Popconfirm>
          <Button :aria-label="`查看${job.name}日志`" @click="openLogs(job)">
            <HistoryOutlined />
          </Button>
        </div>
      </section>
    </div>
    <AppModal
      v-model:open="editOpen"
      :title="editing?.name"
      :width="480"
      :confirm-loading="saving"
      @ok="save"
    >
      <div class="space-y-4">
        <label class="block space-y-2"
          ><span>执行方式</span
          ><Select
            v-model:value="mode"
            class="w-full"
            aria-label="执行方式"
            :options="[
              { label: '每天', value: 'daily' },
              { label: '自定义 Cron', value: 'CRON' },
              { label: '固定延迟', value: 'FIXED_DELAY' },
              { label: '固定频率', value: 'FIXED_RATE' },
            ]"
        /></label>
        <label v-if="mode === 'daily'" class="block space-y-2"
          ><span>执行时间（北京时间）</span
          ><Input v-model:value="dailyTime" type="time" aria-label="执行时间"
        /></label>
        <label v-else-if="mode === 'CRON'" class="block space-y-2"
          ><span>Cron（秒 分 时 日 月 周）</span
          ><Input
            v-model:value="cron"
            :maxlength="100"
            aria-label="Cron表达式"
            placeholder="0 30 23 * * ?"
          /><span class="block text-sm text-muted-foreground"
            >秒填写 0～59 的单个整数，每分钟最多一次。</span
          ></label
        >
        <template v-else>
          <p class="text-sm text-muted-foreground">
            {{
              mode === 'FIXED_DELAY'
                ? '本次执行结束后，等待指定间隔再执行。'
                : '按固定间隔触发，跳过执行期间错过的时点。'
            }}
          </p>
          <div
            v-for="field in [
              { label: '执行间隔', input: interval },
              { label: '首次延迟', input: initial },
            ]"
            :key="field.label"
            class="space-y-2"
          >
            <span>{{ field.label }}</span>
            <div class="flex gap-2">
              <InputNumber
                v-model:value="field.input.amount"
                class="min-w-0 flex-1"
                :aria-label="field.label"
              />
              <Select
                v-model:value="field.input.unit"
                class="w-24"
                :aria-label="`${field.label}单位`"
                :options="units"
              />
            </div>
          </div>
          <p class="text-sm text-muted-foreground">
            首次延迟为 0 时，启用或保存已启用的任务将立即触发。
          </p>
        </template>
        <div class="flex flex-wrap items-center gap-2 text-sm">
          <Button :loading="previewing" @click="previewTime">
            预览首次执行
          </Button>
          <span aria-live="polite">{{
            preview ? `${preview}（北京时间）` : '按现在启用计算'
          }}</span>
        </div>
        <Alert v-if="formError" type="error" :message="formError" />
      </div>
    </AppModal>
    <AppModal
      v-model:open="logOpen"
      :title="`${logJob?.name ?? ''} · 执行日志`"
      :width="840"
      :footer="null"
      :submit-on-enter="false"
    >
      <p
        v-if="logJob?.intervalMs && logJob.intervalMs <= 60000"
        class="text-sm text-muted-foreground"
      >
        间隔不超过 1 分钟的自动任务只记录失败，手动执行照常记录。
      </p>
      <div class="mb-3 flex justify-end">
        <Button aria-label="刷新日志" :loading="logsLoading" @click="retryLogs">
          <ReloadOutlined />
        </Button>
      </div>
      <Alert
        v-if="logsFailed"
        class="mb-3"
        type="error"
        message="日志加载失败，请刷新重试"
      />
      <Spin :spinning="logsLoading" :delay="150">
        <div class="min-h-48 space-y-3">
          <Skeleton
            v-if="!logsLoaded && logsLoading"
            active
            :paragraph="{ rows: 5 }"
          />
          <Empty
            v-else-if="logsLoaded && logs.length === 0"
            description="暂无执行日志"
          />
          <article
            v-for="entry in logs"
            :key="entry.id"
            class="rounded-lg bg-background/50 p-3 text-sm"
          >
            <div class="flex flex-wrap items-center gap-2">
              <Tag :color="statusColors[entry.status]">
                {{ statusLabels[entry.status] }}
              </Tag>
              <span>{{ entry.triggerType === 'AUTO' ? '定时' : '手动' }}</span>
              <time>{{ entry.startTime }}</time>
              <span
                v-if="entry.durationMs !== null"
                class="text-muted-foreground"
              >
                {{ entry.durationMs }} ms
              </span>
            </div>
            <p v-if="entry.message" class="mt-2 break-words">
              {{ entry.message }}
            </p>
            <p class="mt-2 break-all text-xs text-muted-foreground">
              日志 ID：{{ entry.id
              }}<template v-if="entry.createUser">
                · 操作人 ID：{{ entry.createUser }}
              </template>
            </p>
          </article>
        </div>
      </Spin>
      <Pagination
        v-if="total > 20"
        class="mt-4"
        :current="page"
        :total="total"
        :page-size="20"
        :show-size-changer="false"
        :disabled="logsLoading"
        size="small"
        @change="loadLogs"
      />
    </AppModal>
  </div>
</template>
