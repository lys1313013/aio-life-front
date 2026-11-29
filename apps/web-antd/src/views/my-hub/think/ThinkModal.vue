<script setup lang="ts">
import { reactive, ref, watch } from 'vue';

import { EyeInvisibleOutlined, EyeOutlined } from '@ant-design/icons-vue';
import {
  Button,
  Form,
  Input,
  message,
  Spin,
  Switch,
  Tooltip,
} from 'ant-design-vue';

import {
  deleteData as deleteThink,
  query as queryThink,
  save as saveThink,
  update as updateThink,
} from '#/api/core/think';
import {
  AppModalDelete,
  AppModalFooter,
  AppModal as Modal,
} from '#/components/app-modal';

interface ThoughtForm {
  content: string;
  remark: string;
  isPinned: number;
  hiddenContent: boolean;
}

const props = defineProps<{
  thoughtId: null | string;
  visible: boolean;
}>();

const emit = defineEmits<{
  deleted: [id: string];
  saved: [thought: ThoughtForm & { id: null | string }];
  'update:visible': [value: boolean];
}>();

const form = reactive<ThoughtForm>({
  content: '',
  isPinned: 0,
  hiddenContent: false,
  remark: '',
});

const saving = ref(false);
const loading = ref(false);
const currentEditId = ref<null | string>(null);

function resetForm() {
  form.content = '';
  form.isPinned = 0;
  form.hiddenContent = false;
  form.remark = '';
  currentEditId.value = null;
}

async function loadThought(id: string) {
  loading.value = true;
  try {
    const res = await queryThink({ page: 1, pageSize: 1, condition: { id } });
    const list = res?.items || [];
    if (list.length === 0) {
      message.error('闪念不存在或已被删除');
      close();
      return;
    }
    const thought = list[0];
    form.content = thought.content || '';
    form.isPinned = thought.isPinned ?? 0;
    form.hiddenContent = thought.hiddenContent ?? false;
    form.remark = thought.remark ?? '';
    currentEditId.value = id;
  } catch {
    // 全局拦截器已提示
    close();
  } finally {
    loading.value = false;
  }
}

watch(
  () => props.visible,
  (val) => {
    if (val) {
      // 先重置表单，避免加载期间闪烁上一次的内容
      resetForm();
      if (props.thoughtId) {
        loadThought(props.thoughtId);
      }
    }
  },
);

function close() {
  emit('update:visible', false);
}

async function save() {
  if (saving.value || loading.value) return;
  if (!form.content.trim()) {
    message.warning('思考内容不能为空');
    return;
  }

  saving.value = true;

  const payload = { ...form, content: form.content.trim() };
  const id = currentEditId.value;
  try {
    if (id === null) {
      await saveThink(payload);
    } else {
      await updateThink({ ...payload, id });
    }
    emit('saved', { ...payload, id });
    close();
    message.success('保存成功');
  } catch {
    // 全局拦截器已提示
  } finally {
    saving.value = false;
  }
}

async function handleDelete() {
  if (currentEditId.value === null) return;
  try {
    await deleteThink({ idList: [currentEditId.value] });
    emit('deleted', currentEditId.value);
    close();
    message.success('删除成功');
  } catch {
    // 全局拦截器已提示
  }
}
</script>

<template>
  <Modal
    :open="visible"
    :footer="null"
    :destroy-on-close="true"
    centered
    @cancel="close"
  >
    <Spin :spinning="loading">
      <Form layout="vertical" class="modern-form">
        <Form.Item required>
          <Input.TextArea
            v-model:value="form.content"
            :auto-size="{ minRows: 4, maxRows: 12 }"
            placeholder="这一刻的想法..."
            class="content-textarea"
            :bordered="false"
          />
        </Form.Item>

        <Form.Item label="备注">
          <Input.TextArea
            v-model:value="form.remark"
            aria-label="备注"
            :auto-size="{ minRows: 2, maxRows: 8 }"
          />
        </Form.Item>

        <AppModalFooter
          :confirm-loading="saving"
          :busy="loading"
          @cancel="close"
          @confirm="save"
        >
          <template #leading>
            <AppModalDelete
              v-if="currentEditId"
              :disabled="saving"
              title="确定删除这条思考吗？"
              :action="handleDelete"
            />
            <Tooltip
              v-if="currentEditId"
              :title="form.hiddenContent ? '显示内容' : '隐藏内容'"
            >
              <Button
                type="text"
                shape="circle"
                :aria-label="form.hiddenContent ? '显示内容' : '隐藏内容'"
                @click="form.hiddenContent = !form.hiddenContent"
              >
                <template #icon>
                  <EyeOutlined v-if="form.hiddenContent" /><EyeInvisibleOutlined
                    v-else
                  />
                </template>
              </Button>
            </Tooltip>
            <label
              class="inline-flex items-center gap-2 text-xs text-muted-foreground"
              >固定到首页<Switch
                v-model:checked="form.isPinned"
                :checked-value="1"
                :un-checked-value="0"
                size="small"
            /></label>
          </template>
        </AppModalFooter>
      </Form>
    </Spin>
  </Modal>
</template>

<style scoped>
.modern-form .content-textarea {
  padding: 12px 16px;
  font-size: 16px;
  line-height: 1.6;
  resize: none;
  background: rgb(128 128 128 / 4%);
  border-radius: 12px;
}

.modern-form .content-textarea:focus {
  background: rgb(128 128 128 / 8%);
}

textarea::-webkit-scrollbar {
  width: 4px;
}

textarea::-webkit-scrollbar-thumb {
  background: rgb(128 128 128 / 20%);
  border-radius: 4px;
}

textarea:hover::-webkit-scrollbar-thumb {
  background: rgb(128 128 128 / 40%);
}
</style>
