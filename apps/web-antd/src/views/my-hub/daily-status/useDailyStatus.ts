import type { Ref } from 'vue';

import type { StatusDay, StatusOption, Sticker } from './model';

import { computed, reactive, ref } from 'vue';

import {
  batchDailyStatus,
  createDailyStatus,
  deleteDailyStatus,
  listDailyStatus,
  listDailyStatusOptions,
  updateDailyStatus,
} from '#/api/core/daily-status';

import { calendarDayLabel, calendarMonth, calendarToday } from './calendar';
import {
  dateSpan,
  distribution,
  groups,
  groupStickers,
  months,
  monthSummary,
  moveMonth,
  readDay,
  readOption,
  shortDate,
} from './model';

function errorText(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback;
}

interface Editor {
  original?: StatusDay;
  range?: ReturnType<typeof dateSpan> & { skipped: number };
  title: string;
  subtitle: string;
}

export function useDailyStatus(
  dark: Readonly<Ref<boolean>>,
  notify: (text: string) => void,
  initial?: { days?: StatusDay[]; month: string },
) {
  const today = ref(calendarToday());
  const month = ref(initial?.month ?? today.value.slice(0, 7));
  const selected = ref(
    today.value.startsWith(month.value) ? today.value : `${month.value}-01`,
  );
  const year = computed(() => month.value.slice(0, 4));
  const annual = ref(false);
  const stats = ref(false);
  const filter = ref('');
  const expanded = ref(false);
  const batch = ref(false);
  const start = ref('');
  const previewing = ref(false);
  // 同一自然年的只读统计页可复用已有记录，翻页时独立维护筛选和选中日。
  const records = ref<StatusDay[]>(initial?.days ?? []);
  const loadedYear = ref(initial?.days ? year.value : '');
  const ready = computed(() => loadedYear.value === year.value);
  const loading = ref(false);
  const error = ref('');
  const saving = ref(false);
  const editor = ref<Editor | null>(null);
  const saveError = ref('');
  const draft = reactive<StatusOption>({ statusText: '', stickerKey: null });
  const group = ref('daily');
  const recent = ref<StatusOption[]>([]);
  const historyLoading = ref(false);
  const historyError = ref('');
  const hasMore = ref(false);
  let suggested = false;
  let historyPage = 0;
  let ownerVersion = 0;
  let readVersion = 0;
  let previewVersion = 0;
  let historyVersion = 0;

  const period = computed(() => (annual.value ? year.value : month.value));
  const periodTitle = computed(() =>
    annual.value
      ? `${year.value}年`
      : `${months[Number(month.value.slice(5)) - 1]}月`,
  );
  const days = computed(() => (ready.value ? records.value : []));
  const byDate = computed(
    () => new Map(days.value.map((row) => [row.statusDate, row])),
  );
  const summary = computed(() =>
    distribution(days.value, period.value, dark.value),
  );
  const filtered = computed(() =>
    summary.value.rows.find((row) => row.text === filter.value),
  );
  const legend = computed(() =>
    expanded.value ? summary.value.rows : summary.value.rows.slice(0, 6),
  );
  const yearTiles = computed(() =>
    monthSummary(Number(year.value), summary.value.rows, filter.value),
  );
  const cells = computed(() => {
    const all = calendarMonth(Number(year.value), Number(month.value.slice(5)));
    const colors = new Map(
      summary.value.rows.map((row) => [row.text, row.color]),
    );
    const cells = all.map((cell, i) => {
      const record = cell.outside ? undefined : byDate.value.get(cell.value);
      const word = record?.statusText ?? '';
      const match = word && (!filter.value || filter.value === word);
      const active = batch.value
        ? start.value === cell.value
        : selected.value === cell.value;
      return {
        ...cell,
        record,
        active,
        weekend: i % 7 >= 5,
        today: cell.value === today.value,
        label: calendarDayLabel(cell.value, false) + (word ? `，${word}` : ''),
        hit: !!(match && filter.value),
        color: match ? (colors.get(word) ?? '') : '',
      };
    });
    while (cells.at(-7)?.outside && cells.at(-1)?.outside) cells.splice(-7);
    return cells;
  });
  const stickerList = computed(() => groupStickers(group.value));
  const tabs = computed(() =>
    recent.value.length > 0 || historyLoading.value || historyError.value
      ? [{ key: 'recent', label: '最近' }, ...groups]
      : groups,
  );
  const deleting = computed(
    () => !!editor.value?.original && !draft.statusText.trim(),
  );
  const canSave = computed(() => {
    const word = draft.statusText.trim();
    const original = editor.value?.original;
    return (
      !saving.value &&
      (deleting.value ||
        (!!word &&
          word.length <= 100 &&
          (word !== original?.statusText ||
            draft.stickerKey !== original.stickerKey)))
    );
  });

  async function refresh() {
    const ticket = ++readVersion;
    try {
      // 同一作用域内初始化和读取，避免微信二次转译时把压缩后的结果变量提升并遮蔽 today。
      today.value = calendarToday();
      const target = year.value;
      loading.value = true;
      error.value = '';
      const result = await listDailyStatus(
        `${target}-01-01`,
        `${target}-12-31`,
      );
      if (ticket !== readVersion) return;
      records.value = result.map((row) => readDay(row));
      loadedYear.value = target;
    } catch (error_) {
      if (ticket === readVersion)
        error.value = errorText(error_, '月历加载失败');
    } finally {
      if (ticket === readVersion) loading.value = false;
    }
  }

  function stopPreview() {
    previewVersion++;
    previewing.value = false;
  }

  function setMonth(value: string, keepFilter = false) {
    if (!keepFilter) filter.value = '';
    expanded.value = false;
    stopPreview();
    const oldYear = year.value;
    month.value = value;
    if (!selected.value.startsWith(value)) {
      selected.value = today.value.startsWith(value)
        ? today.value
        : `${value}-01`;
    }
    if (year.value !== oldYear) void refresh();
  }

  function move(step: number) {
    setMonth(moveMonth(month.value, step * (annual.value ? 12 : 1)));
  }

  function goToday() {
    today.value = calendarToday();
    selected.value = today.value;
    setMonth(today.value.slice(0, 7));
  }

  function toggleBatch() {
    stopPreview();
    start.value = '';
    batch.value = !batch.value;
  }

  function toggleStats() {
    if (batch.value) toggleBatch();
    stats.value = !stats.value;
    setAnnual(false);
  }

  function setAnnual(value: boolean) {
    annual.value = value;
    expanded.value = false;
    filter.value = '';
  }

  function drillMonth(number: number) {
    annual.value = false;
    setMonth(`${year.value}-${String(number).padStart(2, '0')}`, true);
  }

  function selectFilter(text: string) {
    filter.value = filter.value === text ? '' : text;
  }

  async function history(first = false) {
    if (
      !first &&
      (historyLoading.value || (!hasMore.value && !historyError.value))
    )
      return;
    first = first || historyPage === 0;
    const ticket = ++historyVersion;
    const next = first ? 1 : historyPage + 1;
    historyLoading.value = true;
    historyError.value = '';
    try {
      const result = await listDailyStatusOptions(next, 30);
      if (ticket !== historyVersion) return;
      const incoming = result.items.map((row) => readOption(row));
      const merged = new Map(
        (first ? [] : recent.value).map((row) => [row.statusText, row]),
      );
      for (const item of incoming) {
        if (!merged.has(item.statusText)) merged.set(item.statusText, item);
      }
      recent.value = [...merged.values()];
      historyPage = next;
      hasMore.value =
        incoming.length > 0 &&
        (result.total === null || merged.size < result.total);
      if (merged.size === 0 && group.value === 'recent') group.value = 'daily';
    } catch (error_) {
      if (ticket === historyVersion)
        historyError.value = errorText(error_, '历史加载失败');
    } finally {
      if (ticket === historyVersion) historyLoading.value = false;
    }
  }

  function open(value: Editor) {
    editor.value = value;
    saveError.value = '';
    draft.statusText = value.original?.statusText ?? '';
    draft.stickerKey = value.original?.stickerKey ?? null;
    suggested = false;
    group.value = 'recent';
    historyPage = 0;
    void history(true);
  }

  function replaceDates(
    startDate: string,
    endDate: string,
    latest: StatusDay[],
  ) {
    // 预览和写入都以服务端返回的完整区间为准，其他日期无须重取。
    readVersion++;
    loading.value = false;
    const unaffected = days.value.filter(
      (row) => row.statusDate < startDate || row.statusDate > endDate,
    );
    records.value = [
      ...unaffected,
      ...latest.filter((row) => row.statusDate.startsWith(`${year.value}-`)),
    ];
  }

  async function pickDay(date: string) {
    if (!ready.value || previewing.value || editor.value) return;
    if (stats.value) toggleStats();
    selected.value = date;
    if (!batch.value) {
      const [title, subtitle] = calendarDayLabel(date, false).split(' ');
      open({
        title: title!,
        subtitle: subtitle!,
        original: byDate.value.get(date),
      });
      return;
    }
    if (!start.value) {
      start.value = date;
      return;
    }
    const range = dateSpan(start.value, date);
    if (range.days > 366) {
      notify('一次最多选择 366 天');
      return;
    }
    const ticket = ++previewVersion;
    previewing.value = true;
    try {
      const result = await listDailyStatus(range.startDate, range.endDate);
      if (ticket !== previewVersion) return;
      replaceDates(
        range.startDate,
        range.endDate,
        result.map((row) => readDay(row)),
      );
      const skipped = result.length;
      if (range.days === skipped) {
        start.value = '';
        notify('所选日期均已有记录');
        return;
      }
      const crossYear =
        range.startDate.slice(0, 4) !== range.endDate.slice(0, 4);
      open({
        range: { ...range, skipped },
        title: `${shortDate(range.startDate, crossYear)} – ${shortDate(
          range.endDate,
          crossYear,
        )}`,
        subtitle: `可填 ${range.days - skipped} 天 · 跳过 ${skipped} 天`,
      });
    } catch (error_) {
      if (ticket === previewVersion)
        notify(errorText(error_, '日期查询失败，请重试'));
    } finally {
      if (ticket === previewVersion) previewing.value = false;
    }
  }

  function editText(text: string) {
    suggested = false;
    draft.statusText = text;
  }

  function pickOption(option: StatusOption) {
    editText(option.statusText);
    draft.stickerKey = option.stickerKey;
  }

  function pickSticker(icon: null | Sticker) {
    draft.stickerKey = icon?.key ?? null;
    if (!icon) suggested = false;
    else if (!draft.statusText.trim() || suggested) {
      draft.statusText = icon.label;
      suggested = true;
    }
  }

  function close() {
    if (saving.value) return;
    historyVersion++;
    historyLoading.value = false;
    editor.value = null;
    start.value = '';
  }

  async function save() {
    if (!editor.value || !canSave.value) return;
    const owner = ownerVersion;
    const { original, range } = editor.value;
    const date = selected.value;
    const statusText = draft.statusText.trim();
    const stickerKey = draft.stickerKey;
    saving.value = true;
    saveError.value = '';
    try {
      let saved: StatusDay[] = [];
      let remembered: StatusOption | undefined;
      if (range) {
        const result = await batchDailyStatus({
          startDate: range.startDate,
          endDate: range.endDate,
          statusText,
          stickerKey,
        });
        if (owner !== ownerVersion) return;
        if (!result.records) throw new Error('未返回已保存的日期');
        saved = result.records.map((row) => readDay(row));
        if (result.insertedCount > 0) remembered = { statusText, stickerKey };
        if (result.skippedCount !== range.skipped) {
          notify(
            `已填写 ${result.insertedCount} 天，跳过 ${result.skippedCount} 天`,
          );
        }
      } else if (!original) {
        saved = [
          readDay(
            await createDailyStatus({
              statusDate: date,
              statusText,
              stickerKey,
            }),
          ),
        ];
      } else if (statusText) {
        saved = [
          readDay(
            await updateDailyStatus(original.id, {
              ...(original.statusText === statusText ? {} : { statusText }),
              ...(original.stickerKey === stickerKey ? {} : { stickerKey }),
            }),
          ),
        ];
      } else {
        await deleteDailyStatus(original.id);
      }
      if (owner !== ownerVersion) return;
      replaceDates(range?.startDate ?? date, range?.endDate ?? date, saved);
      if (!range && saved[0]) remembered = readOption(saved[0]);
      // 下个弹窗可以立即复用刚保存的选项，即使历史列表尚在刷新。
      if (remembered) {
        const newest = remembered;
        recent.value = [
          newest,
          ...recent.value.filter(
            (item) => item.statusText !== newest.statusText,
          ),
        ];
      }
      saving.value = false;
      close();
      if (batch.value) toggleBatch();
    } catch (error_) {
      if (owner !== ownerVersion) return;
      saveError.value = errorText(error_, '保存失败，请重试');
      saving.value = false;
    }
  }

  function reset() {
    ownerVersion++;
    readVersion++;
    stopPreview();
    saving.value = false;
    close();
    loading.value = false;
    loadedYear.value = '';
    error.value = '';
    records.value = [];
    recent.value = [];
    historyError.value = '';
    saveError.value = '';
    hasMore.value = false;
    draft.statusText = '';
    draft.stickerKey = null;
    batch.value = false;
    stats.value = false;
    setAnnual(false);
    today.value = calendarToday();
    selected.value = today.value;
    month.value = today.value.slice(0, 7);
  }

  return reactive({
    reset,
    today,
    selected,
    month,
    year,
    annual,
    stats,
    filter,
    expanded,
    batch,
    start,
    loading,
    ready,
    error,
    previewing,
    saving,
    editor,
    draft,
    saveError,
    deleting,
    canSave,
    days,
    periodTitle,
    cells,
    summary,
    filtered,
    legend,
    yearTiles,
    recent,
    historyLoading,
    historyError,
    hasMore,
    group,
    tabs,
    stickerList,
    refresh,
    move,
    goToday,
    toggleStats,
    setAnnual,
    drillMonth,
    selectFilter,
    toggleBatch,
    pickDay,
    history,
    editText,
    pickOption,
    pickSticker,
    save,
    close,
  });
}

export type DailyStatus = ReturnType<typeof useDailyStatus>;
