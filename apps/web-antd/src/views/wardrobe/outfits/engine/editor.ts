import type {
  Category,
  Frame,
  Garment,
  Layout,
  Look,
  Mode,
  OutfitApi,
  Piece,
} from './model';

import type { OutfitCreateReq, WardrobeOutfitVO } from '#/api/payload';

import { computed, reactive, ref, shallowRef } from 'vue';

import {
  arrange,
  canRestoreLayout,
  fit,
  nextLayer,
  placeAdded,
  scale,
  vacant,
} from './layout';
import {
  active,
  blank,
  categoryPaths,
  changes,
  checkedId,
  classifier,
  fields,
  payload,
  readLook,
  stockTabs,
  suggestions,
  toggle,
} from './model';

export interface Start {
  id?: string;
  copy?: boolean;
  itemId?: string;
  scenes?: string[];
}
export interface Library {
  categories: () => Promise<Category[]>;
  garment: (id: string) => Promise<Garment>;
  page: (
    page: number,
    size: number,
  ) => Promise<{
    items: Garment[];
    total: null | number;
    usedCategoryIds: null | string[];
  }>;
}
export interface Point {
  x: number;
  y: number;
}

function copyPieces(pieces: Piece[]) {
  return pieces.map((p) => ({
    item: p.item,
    flatLayout: { ...p.flatLayout },
    wearLayout: { ...p.wearLayout },
  }));
}
function newLayout(): Layout {
  return { x: 50, y: 50, w: 30, h: 30, r: 0, z: 0, manual: false, frame: null };
}

// 一次手势只记一个撤销点，名称、场景等表单内容不随画布撤销。
export function useEditor(api: OutfitApi, library: Library) {
  const look = ref<Look>(blank());
  const key = computed(() => active(look.value));
  const pieces = computed(() => look.value.pieces);
  const categories = shallowRef<Category[]>([]);
  const classify = computed(() => classifier(categories.value));
  const inventory = shallowRef<Garment[]>([]);
  const group = ref('全部');
  const categoryId = ref('');
  const usedCategoryIds = shallowRef<string[]>([]);
  const paths = computed(() => categoryPaths(categories.value));
  const tabs = computed(() => stockTabs(paths.value, usedCategoryIds.value));
  // 画布快捷筛选可跨多个分类，不能把它标成某个实际分类或「全部」。
  const activeTab = computed(() =>
    group.value === '全部'
      ? tabs.value.findIndex((tab) => tab.id === categoryId.value)
      : -1,
  );
  const search = ref('');
  const selected = ref('');
  const picked = computed(() =>
    pieces.value.find((p) => p.item.id === selected.value),
  );
  const pickedLayout = computed(() => picked.value?.[key.value]);
  const canRestore = computed(() => canRestoreLayout(pieces.value, key.value));
  const slots = computed(() =>
    key.value === 'wearLayout' ? vacant(pieces.value, classify.value) : [],
  );
  const choices = computed(() => {
    const text = search.value.trim().toLowerCase();
    return inventory.value.filter((item) => {
      if (categoryId.value) {
        if (item.categoryId !== categoryId.value) return false;
      } else if (
        group.value !== '全部' &&
        classify.value(item).group !== group.value
      ) {
        return false;
      }
      if (!text) return true;
      const path =
        paths.value.get(item.categoryId ?? '')?.path ?? item.categoryName;
      return [item.name, path, item.color, item.brand].some((s) =>
        s?.toLowerCase().includes(text),
      );
    });
  });
  const selectedIds = computed(() => pieces.value.map((p) => p.item.id));
  const busy = ref(false);
  const error = ref('');
  const loading = ref(false);
  const stockError = ref('');
  const saving = ref(false);
  const recent = ref<string[]>([]);
  const future = shallowRef<Piece[][]>([]);
  const history = shallowRef<Piece[][]>([]);
  const original = shallowRef<OutfitCreateReq>(payload(blank()));
  const dirty = computed(
    () =>
      JSON.stringify(payload(look.value)) !== JSON.stringify(original.value) ||
      (!look.value.id && look.value.pieces.length > 0),
  );
  let nextPage = 1;
  let revision = 0;

  function chooseGroup(value: string) {
    selected.value = '';
    group.value = value;
    categoryId.value = '';
    search.value = '';
  }
  function chooseCategory(id: string) {
    chooseGroup('全部');
    categoryId.value = id;
  }
  function select(id: string, force = false) {
    const p = pieces.value.find((row) => row.item.id === id);
    if (!p || (!force && selected.value === id)) return chooseGroup('全部');
    const role = classify.value(p.item);
    if (role.kind !== role.group || !p.item.categoryId)
      chooseCategory(p.item.categoryId ?? '');
    else chooseGroup(role.group);
    selected.value = id;
  }
  function changeMode(value: Mode) {
    look.value.displayMode = value;
  }
  function checkpoint(before = copyPieces(pieces.value)) {
    history.value = [...history.value.slice(-39), before];
    future.value = [];
  }
  function travel(forward: boolean) {
    const [from, to] = forward ? [future, history] : [history, future];
    if (from.value.length === 0) return;
    to.value = [...to.value, copyPieces(pieces.value)];
    look.value.pieces = from.value[from.value.length - 1]!;
    from.value = from.value.slice(0, -1);
    chooseGroup('全部');
  }
  function remove(id: string, before?: Piece[]) {
    if (!selectedIds.value.includes(id)) return;
    checkpoint(before);
    look.value.pieces = pieces.value.filter((p) => p.item.id !== id);
    for (const field of fields) {
      if (!pieces.value.some((p) => p[field].manual))
        arrange(pieces.value, field, classify.value);
    }
    selected.value = '';
  }
  function add(item: Garment, point?: Point) {
    const p = { item, flatLayout: newLayout(), wearLayout: newLayout() };
    pieces.value.push(p);
    for (const field of fields) placeAdded(pieces.value, field, classify.value);
    if (point && key.value === 'flatLayout') {
      p.flatLayout = fit({
        ...p.flatLayout,
        ...point,
        manual: true,
        z: nextLayer(pieces.value, key.value),
      });
    }
  }
  function choose(item: Garment, target = selected.value, point?: Point) {
    checkedId(item.id);
    if (selectedIds.value.includes(item.id)) return select(item.id);
    const previous = pieces.value.find((p) => p.item.id === target);
    checkpoint();
    if (
      previous &&
      classify.value(previous.item).kind === classify.value(item).kind
    ) {
      previous.item = item;
      for (const field of fields) previous[field].frame = null;
      selected.value = item.id;
    } else {
      selected.value = '';
      add(item, point);
    }
  }
  function adjust(
    action:
      | 'down'
      | 'front'
      | 'left'
      | 'minus'
      | 'plus'
      | 'right'
      | 'rotate'
      | 'up',
  ) {
    const p = pickedLayout.value;
    if (!p) return;
    checkpoint();
    if (action === 'front') p.z = nextLayer(pieces.value, key.value);
    if (action === 'plus' || action === 'minus')
      scale(p, action === 'plus' ? 1.12 : 1 / 1.12);
    if (action === 'rotate') p.r = (p.r + 15) % 360;
    if (action === 'left') p.x--;
    if (action === 'right') p.x++;
    if (action === 'up') p.y--;
    if (action === 'down') p.y++;
    p.manual = true;
    fit(p);
  }
  function setFrame(frame: Frame) {
    if (!pickedLayout.value) return;
    checkpoint();
    pickedLayout.value.frame = frame.zoom === 1 ? null : { ...frame };
  }
  function restore() {
    checkpoint();
    arrange(pieces.value, key.value, classify.value);
    selected.value = '';
  }
  function searchFor(value: string) {
    search.value = value;
  }
  async function loadStock() {
    if (loading.value) return;
    const run = revision;
    loading.value = true;
    stockError.value = '';
    try {
      for (;;) {
        const page = await library.page(nextPage, 200);
        if (run !== revision) return;
        if (nextPage === 1) {
          if (!Array.isArray(page.usedCategoryIds))
            throw new Error('衣橱类型数据异常');
          usedCategoryIds.value = page.usedCategoryIds.map((id) =>
            checkedId(id),
          );
        }
        const seen = new Set(inventory.value.map((row) => row.id));
        const rows = page.items.filter((row) => !seen.has(checkedId(row.id)));
        inventory.value = [...inventory.value, ...rows];
        nextPage++;
        if (
          page.items.length === 0 ||
          (page.total != null && (nextPage - 1) * 200 >= page.total)
        )
          break;
      }
    } catch {
      if (run === revision) stockError.value = '衣物加载失败';
    } finally {
      if (run === revision) loading.value = false;
    }
  }
  function reset() {
    revision++;
    busy.value = false;
    loading.value = false;
    saving.value = false;
    look.value = blank();
    inventory.value = [];
    categories.value = [];
    usedCategoryIds.value = [];
    original.value = payload(look.value);
    history.value = [];
    future.value = [];
    nextPage = 1;
    error.value = '';
    stockError.value = '';
    recent.value = [];
    chooseGroup('全部');
  }
  async function start(input: Start) {
    reset();
    const run = revision;
    busy.value = true;
    try {
      const [tree, data, garment] = await Promise.all([
        library.categories(),
        input.id ? api.detail(checkedId(input.id)) : null,
        input.itemId ? library.garment(checkedId(input.itemId)) : null,
      ]);
      if (run !== revision) return;
      categories.value = tree;
      if (data) look.value = readLook(data, input.copy);
      if (garment) {
        checkedId(garment.id);
        add(garment);
      }
      original.value = payload(look.value);
      recent.value = (input.scenes || [])
        .filter((s) => !suggestions.includes(s))
        .slice(0, 5);
      void loadStock();
    } catch (error_) {
      if (run === revision)
        error.value = error_ instanceof Error ? error_.message : '搭配加载失败';
    } finally {
      if (run === revision) busy.value = false;
    }
  }
  async function save(
    details?: Details,
  ): Promise<false | null | WardrobeOutfitVO> {
    if (pieces.value.length === 0 || saving.value || busy.value || error.value)
      return null;
    const run = revision;
    const row = { ...look.value, ...details };
    if (row.scene.some((s) => !validScene(s)))
      throw new Error('请填写具体场景，或留空');
    const patch = changes(row, original.value);
    if (row.id && Object.keys(patch).length === 1) return false;
    saving.value = true;
    try {
      const saved = row.id
        ? await api.update(row.id, patch)
        : await api.create(payload(row));
      if (run !== revision) return null;
      look.value = readLook(saved);
      original.value = payload(look.value);
      return saved;
    } finally {
      if (run === revision) saving.value = false;
    }
  }
  return reactive({
    look,
    key,
    pieces,
    group,
    categoryId,
    tabs,
    activeTab,
    search,
    choices,
    selected,
    picked,
    pickedLayout,
    selectedIds,
    slots,
    recent,
    busy,
    error,
    loading,
    stockError,
    saving,
    canRestore,
    dirty,
    inventory,
    canUndo: computed(() => history.value.length > 0),
    canRedo: computed(() => future.value.length > 0),
    classify,
    chooseGroup,
    select,
    changeMode,
    checkpoint,
    travel,
    remove,
    choose,
    adjust,
    setFrame,
    restore,
    chooseCategory,
    searchFor,
    loadStock,
    start,
    reset,
    save,
  });
}
export type Editor = ReturnType<typeof useEditor>;
export { copyPieces };

type Details = Pick<Look, 'name' | 'rating' | 'remark' | 'scene' | 'season'>;

function validScene(label: string) {
  return (
    !!label.trim() &&
    !['全部', '其他'].includes(label.trim()) &&
    label.length <= 50
  );
}

// 弹窗编辑单独的副本，取消不改变画布，提交失败保留本次输入。
export function useDetails(editor: Editor) {
  const { name, rating, remark, scene, season } = editor.look;
  const form = reactive<Details>({
    name,
    rating,
    remark,
    scene: [...scene],
    season: [...season],
  });
  const custom = ref(false);
  const draft = ref('');
  const extras = computed(() => {
    const selected = form.scene.filter((s) => !suggestions.includes(s));
    if (!custom.value) return selected;
    const options = [...selected, ...editor.recent];
    return [...new Set(options)];
  });
  function chosen(value: string) {
    return value === '其他' ? custom.value : form.scene.includes(value);
  }
  function chooseScene(value: string) {
    if (value === '其他') {
      custom.value = !custom.value;
      draft.value = '';
    } else {
      form.scene = toggle(form.scene, value);
    }
  }
  // 点击加号或直接保存都收下最后一项，重复输入不取消已有选择。
  function addScene() {
    const label = draft.value.trim();
    if (label && !validScene(label)) return false;
    if (label && !chosen(label)) form.scene.push(label);
    draft.value = '';
    return true;
  }
  return { form, custom, draft, extras, chosen, chooseScene, addScene };
}
