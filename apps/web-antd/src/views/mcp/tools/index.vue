<script lang="ts" setup>
import type { PresentedTool } from './presentation';

import { computed, h, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';

import { VbenIcon } from '@vben/common-ui';

import {
  CheckOutlined,
  CloseOutlined,
  CopyOutlined,
  KeyOutlined,
  LinkOutlined,
  RightOutlined,
  SearchOutlined,
} from '@ant-design/icons-vue';
import { useTimeoutFn } from '@vueuse/core';
import {
  Button,
  Empty,
  Form,
  Input,
  InputNumber,
  message,
  Segmented,
  Select,
  Skeleton,
  Switch,
  Tag,
  Tooltip,
} from 'ant-design-vue';

import { generateApiKeyApi } from '#/api/core/api-key';
import { callMcpToolApi, getMcpToolsApi } from '#/api/core/mcp';
import { AppModal as Modal } from '#/components/app-modal';
import BusinessIcon from '#/components/BusinessIcon.vue';
import { apiKeysPath } from '#/router/profile-entries';
import { copyToClipboard } from '#/utils/clipboard';

import { initialToolArguments } from './arguments';
import {
  connectionDetails,
  presentTools,
  toolGroups,
  toolPrompt,
} from './presentation';

const tools = ref<PresentedTool[]>([]);
const loading = ref(true);
const loadError = ref(false);
const searchText = ref('');
const activeGroup = ref('all');
const showGuide = ref(false);
const guideIndex = ref(0);
const groups = computed(() =>
  toolGroups.filter(
    (group) =>
      group.value === 'all' ||
      tools.value.some((tool) => tool.group === group.value),
  ),
);
const matches = computed(() => {
  const keyword = searchText.value.trim().toLowerCase();
  if (!keyword) return tools.value;
  return tools.value.filter((tool) =>
    [tool.title, tool.example, tool.name, tool.description].some((text) =>
      text?.toLowerCase().includes(keyword),
    ),
  );
});
const filteredTools = computed(() =>
  activeGroup.value === 'all'
    ? matches.value
    : matches.value.filter((tool) => tool.group === activeGroup.value),
);
const router = useRouter();
const mcpUrl = `${window.location.origin}/api/mcp`;
const { connectionPrompt, snippets } = connectionDetails(mcpUrl);
const guideTabs = snippets.map(({ label }, value) => ({ label, value }));
const selectedSnippet = computed(
  () => snippets[guideIndex.value] ?? snippets[0],
);
function openGuide() {
  guideIndex.value = 0;
  showGuide.value = true;
}
const copiedId = ref('');
const { start: resetCopyLater } = useTimeoutFn(
  () => {
    copiedId.value = '';
  },
  1500,
  { immediate: false },
);
const copyIcon = (id: string) =>
  h(copiedId.value === id ? CheckOutlined : CopyOutlined);
async function copyText(id: string, value: string) {
  try {
    await copyToClipboard(value);
    copiedId.value = id;
    resetCopyLater();
  } catch {
    message.error('复制失败，请手动复制');
  }
}

const apiKeyModalVisible = ref(false);
const apiKeyGenerating = ref(false);
const apiKeyForm = ref({ remark: 'MCP 客户端', expireDays: 0 });
const generatedApiKey = ref('');
const openApiKeyModal = () => {
  showGuide.value = false;
  apiKeyForm.value = { remark: 'MCP 客户端', expireDays: 0 };
  generatedApiKey.value = '';
  apiKeyModalVisible.value = true;
};
const handleGenerateApiKey = async () => {
  if (apiKeyGenerating.value) return;
  apiKeyGenerating.value = true;
  try {
    const data = await generateApiKeyApi(apiKeyForm.value);
    generatedApiKey.value = data.apiKey;
  } catch {
    // 全局拦截器已提示。
  } finally {
    apiKeyGenerating.value = false;
  }
};
const copyApiKey = () => copyText('api-key', generatedApiKey.value);
const loadTools = async () => {
  if (loading.value && tools.value.length > 0) return;
  loading.value = true;
  loadError.value = false;
  try {
    tools.value = presentTools(await getMcpToolsApi());
  } catch {
    loadError.value = true;
  } finally {
    loading.value = false;
  }
};

const modalVisible = ref(false);
const modalTool = ref<null | PresentedTool>(null);
const modalFormValues = ref<Record<string, any>>({});
const modalResult = ref('');
const modalCalling = ref(false);
const modalIsError = ref(false);
const modalPrompt = computed(() =>
  modalTool.value ? toolPrompt(modalTool.value) : '',
);
const modalFields = computed(() => {
  const schema = modalTool.value?.inputSchema;
  return Object.entries(schema?.properties || {}).map(([name, value]) => ({
    name,
    type: value.type || 'unknown',
    description: value.description || '',
    required: schema?.required?.includes(name) || false,
    enum: value.enum,
  }));
});
const openCallModal = (tool: PresentedTool) => {
  copiedId.value = '';
  modalTool.value = tool;
  modalFormValues.value = initialToolArguments(
    tool.inputSchema?.properties || {},
  );
  modalResult.value = '';
  modalIsError.value = false;
  modalVisible.value = true;
};
const callTool = async () => {
  const tool = modalTool.value;
  if (!tool || modalCalling.value) return;
  const args: Record<string, any> = {};
  for (const prop of modalFields.value) {
    const value = modalFormValues.value[prop.name];
    if (value === undefined || value === null || value === '') {
      if (prop.required) {
        message.warning(`请填写 ${prop.name}`);
        return;
      }
      continue;
    }
    if (prop.type === 'array' || prop.type === 'object') {
      try {
        args[prop.name] = typeof value === 'string' ? JSON.parse(value) : value;
      } catch {
        message.warning(`${prop.name} 需要有效的 JSON`);
        return;
      }
    } else {
      args[prop.name] = value;
    }
  }
  modalCalling.value = true;
  modalResult.value = '';
  modalIsError.value = false;
  try {
    const res = await callMcpToolApi(tool.name, args);
    modalResult.value =
      res.content
        ?.map((item) => {
          try {
            return JSON.stringify(JSON.parse(item.text), null, 2);
          } catch {
            return item.text;
          }
        })
        .join('\n') || '无返回内容';
    modalIsError.value = res.isError;
  } catch (error: any) {
    modalResult.value = error?.message || '调用失败';
    modalIsError.value = true;
  } finally {
    modalCalling.value = false;
  }
};
onMounted(loadTools);
</script>

<template>
  <div class="mcp-tools-page">
    <header class="page-header">
      <h2>MCP 工具</h2>
      <Input
        v-model:value="searchText"
        class="tool-search"
        aria-label="搜索工具"
        placeholder="搜索工具或提示词"
        allow-clear
      >
        <template #prefix>
          <SearchOutlined class="text-muted-foreground" />
        </template>
      </Input>
    </header>

    <section class="connection-bar bg-card">
      <button
        class="connection-entry"
        type="button"
        aria-label="连接配置"
        @click="openGuide"
      >
        <span class="tool-icon bg-secondary"><LinkOutlined /></span>
        <span class="entry-text">
          <span class="entry-title">
            连接 AI 助手
            <RightOutlined class="text-xs text-muted-foreground" />
          </span>
          <span class="text-muted-foreground">查询和记录生活数据</span>
        </span>
      </button>
      <Button
        type="text"
        class="connect-copy"
        :aria-label="
          copiedId === 'connect' ? '接入提示词已复制' : '复制接入提示词'
        "
        aria-live="polite"
        @click="copyText('connect', connectionPrompt)"
      >
        {{ copiedId === 'connect' ? '提示词已复制' : '复制接入提示词' }}
      </Button>
    </section>

    <section>
      <div class="group-tabs" role="group" aria-label="工具分类">
        <button
          v-for="group in groups"
          :key="group.value"
          type="button"
          class="group-tab"
          :class="{ 'group-tab-active': activeGroup === group.value }"
          :aria-label="group.label"
          :aria-pressed="activeGroup === group.value"
          @click="activeGroup = group.value"
        >
          {{ group.label }}
          <span v-if="group.value === 'all' && !loading && !loadError">{{
            matches.length
          }}</span>
        </button>
      </div>
      <div
        v-if="loading"
        class="tool-list"
        role="status"
        aria-label="正在加载工具"
      >
        <div
          v-for="index in 9"
          :key="index"
          class="tool-item bg-card"
          aria-hidden="true"
        >
          <div class="tool-row">
            <span class="tool-icon bg-secondary"></span>
            <Skeleton
              active
              :title="{ width: '32%' }"
              :paragraph="{ rows: 1, width: '80%' }"
            />
          </div>
        </div>
      </div>
      <div v-else-if="loadError" class="load-error" role="alert">
        <span>工具加载失败</span>
        <Button :loading="loading" @click="loadTools">重试</Button>
      </div>
      <Empty
        v-else-if="filteredTools.length === 0"
        :description="tools.length > 0 ? '没有匹配的工具' : '暂无 MCP 工具'"
        class="empty-state"
      >
        <Button
          v-if="tools.length > 0"
          @click="
            searchText = '';
            activeGroup = 'all';
          "
        >
          清除筛选
        </Button>
      </Empty>
      <div v-else class="tool-list">
        <div
          v-for="tool in filteredTools"
          :key="tool.name"
          class="tool-item bg-card"
        >
          <button
            type="button"
            class="tool-row"
            :aria-label="`输入参数并调用 ${tool.name}`"
            @click="openCallModal(tool)"
          >
            <span class="tool-icon bg-secondary" aria-hidden="true">
              <BusinessIcon
                v-if="tool.cardKey"
                :card-key="tool.cardKey"
                class="size-5"
              />
              <VbenIcon v-else :icon="tool.icon" class="size-5" />
            </span>
            <span class="entry-text">
              <span class="entry-title">
                {{ tool.title }}
                <span
                  v-if="tool.write"
                  class="write-label bg-secondary text-muted-foreground"
                  >写入</span
                >
              </span>
              <span class="text-muted-foreground">{{ tool.example }}</span>
            </span>
          </button>
          <Button
            type="text"
            class="icon-button tool-copy text-muted-foreground"
            :aria-label="
              (copiedId === 'prompt-' + tool.name
                ? '提示词已复制：'
                : '复制提示词：') + tool.title
            "
            :icon="copyIcon('prompt-' + tool.name)"
            @click="copyText('prompt-' + tool.name, toolPrompt(tool))"
          />
        </div>
      </div>
    </section>

    <Modal
      v-model:open="showGuide"
      title="连接配置"
      width="520px"
      :body-style="{ paddingBlock: '12px' }"
      :submit-on-enter="false"
    >
      <div class="config-panel">
        <div class="config-section-heading">
          <h3 class="panel-title">连接 AIO Life</h3>
          <Button
            type="text"
            class="icon-button"
            aria-label="关闭配置"
            :icon="h(CloseOutlined)"
            @click="showGuide = false"
          />
        </div>
        <Segmented
          v-model:value="guideIndex"
          block
          size="large"
          class="guide-tabs"
          aria-label="连接内容"
          :options="guideTabs"
        />
        <pre
          class="bg-secondary"
          :class="
            selectedSnippet.id === 'connect'
              ? 'prompt-text'
              : 'guide-config-json'
          "
          :aria-label="selectedSnippet.label"
          >{{ selectedSnippet.content }}</pre
        >
        <p v-if="selectedSnippet.hint" class="m-0 text-muted-foreground">
          {{ selectedSnippet.hint }}
        </p>
      </div>
      <template #footer>
        <div class="key-actions">
          <Button
            type="text"
            class="key-action"
            aria-label="管理 API Key"
            :icon="h(KeyOutlined)"
            @click="router.push(apiKeysPath)"
            >管理 API Key</Button
          >
          <Button type="text" class="key-action" @click="openApiKeyModal"
            >生成密钥</Button
          >
          <Button
            class="copy-selection"
            aria-live="polite"
            @click="
              copyText('guide-' + selectedSnippet.id, selectedSnippet.content)
            "
            >{{
              copiedId === 'guide-' + selectedSnippet.id
                ? '已复制'
                : selectedSnippet.action
            }}</Button
          >
        </div>
      </template>
    </Modal>

    <Modal
      v-model:open="modalVisible"
      :title="modalTool ? `调用 ${modalTool.name}` : '调用工具'"
      width="640px"
      :busy="modalCalling"
      :confirm-loading="modalCalling"
      ok-text="调用"
      cancel-text="关闭"
      :submit-on-enter="false"
      @ok="callTool"
    >
      <div v-if="modalTool" class="modal-call">
        <h3 class="panel-title">{{ modalTool.title }}</h3>
        <code
          v-if="modalTool.title !== modalTool.name"
          class="modal-tool-name text-muted-foreground"
          >{{ modalTool.name }}</code
        >
        <p
          v-if="modalTool.description"
          class="modal-tool-desc text-muted-foreground"
        >
          {{ modalTool.description }}
        </p>
        <div>
          <div class="config-section-heading">
            <span>提示词</span>
            <Button
              type="text"
              class="icon-button"
              :aria-label="
                copiedId === 'modal-prompt' ? '提示词已复制' : '复制提示词'
              "
              :icon="copyIcon('modal-prompt')"
              @click="copyText('modal-prompt', modalPrompt)"
            />
          </div>
          <pre class="prompt-text bg-secondary">{{ modalPrompt }}</pre>
        </div>
        <div v-if="modalFields.length > 0" class="config-section-heading">
          <span>输入参数 · {{ modalFields.length }}</span>
        </div>
        <Form
          v-if="modalFields.length > 0"
          layout="vertical"
          class="modal-form"
        >
          <Form.Item
            v-for="param in modalFields"
            :key="param.name"
            :required="param.required"
            :extra="param.description"
          >
            <template #label>
              <span>{{ param.name }}</span
              ><code class="param-type text-muted-foreground">{{
                param.type
              }}</code>
            </template>
            <Select
              v-if="param.enum"
              v-model:value="modalFormValues[param.name]"
              :aria-label="param.name"
              :options="
                param.enum.map((e: any) => ({ label: String(e), value: e }))
              "
              placeholder="请选择"
              allow-clear
              :disabled="modalCalling"
            />
            <Switch
              v-else-if="param.type === 'boolean'"
              v-model:checked="modalFormValues[param.name]"
              :aria-label="param.name"
              :disabled="modalCalling"
            />
            <InputNumber
              v-else-if="param.type === 'number' || param.type === 'integer'"
              v-model:value="modalFormValues[param.name]"
              :aria-label="param.name"
              style="width: 100%"
              placeholder="请输入数字"
              :disabled="modalCalling"
            />
            <Input.TextArea
              v-else-if="param.type === 'object' || param.type === 'array'"
              v-model:value="modalFormValues[param.name]"
              :aria-label="param.name"
              :rows="4"
              placeholder="输入 JSON"
              :disabled="modalCalling"
            />
            <Input
              v-else
              v-model:value="modalFormValues[param.name]"
              :aria-label="param.name"
              placeholder="请输入"
              :disabled="modalCalling"
            />
          </Form.Item>
        </Form>
        <p v-else class="no-params text-muted-foreground">此工具无需参数。</p>
        <div v-if="modalResult" class="modal-result" aria-live="polite">
          <div class="config-section-heading">
            <span>{{ modalIsError ? '调用失败' : '返回结果' }}</span
            ><Button
              type="text"
              class="icon-button"
              :aria-label="
                copiedId === 'result' ? '结果已复制' : '复制返回结果'
              "
              :icon="copyIcon('result')"
              @click="copyText('result', modalResult)"
            />
          </div>
          <pre
            class="result-content bg-secondary"
            :class="{ 'text-destructive': modalIsError }"
            >{{ modalResult }}</pre
          >
        </div>
      </div>
    </Modal>
    <!-- 生成 API Key 弹窗 -->
    <Modal
      v-model:open="apiKeyModalVisible"
      title="生成 API Key"
      :footer="generatedApiKey ? null : undefined"
      ok-text="生成"
      width="480px"
      :confirm-loading="apiKeyGenerating"
      destroy-on-close
      @ok="handleGenerateApiKey"
    >
      <div v-if="!generatedApiKey" class="api-key-modal">
        <Form :model="apiKeyForm" layout="vertical">
          <Form.Item label="备注" name="remark">
            <Input
              v-model:value="apiKeyForm.remark"
              placeholder="输入备注，方便识别"
            />
          </Form.Item>
          <Form.Item label="有效期" name="expireDays">
            <Select v-model:value="apiKeyForm.expireDays">
              <Select.Option :value="0">永不过期</Select.Option>
              <Select.Option :value="30">30 天</Select.Option>
              <Select.Option :value="90">90 天</Select.Option>
              <Select.Option :value="365">365 天</Select.Option>
            </Select>
          </Form.Item>
        </Form>
      </div>
      <div v-else class="api-key-result">
        <div class="api-key-result-icon">
          <Tag color="success">生成成功</Tag>
        </div>
        <p class="api-key-result-tip text-gray-400">
          请复制并妥善保管您的 API Key，关闭后将无法再次查看完整密钥。
        </p>
        <div
          class="api-key-result-value border border-gray-200 bg-gray-50 dark:border-gray-700 dark:bg-gray-800"
        >
          <code class="text-blue-600 dark:text-blue-400">{{
            generatedApiKey
          }}</code>
          <Tooltip title="复制">
            <Button
              type="link"
              size="small"
              :icon="copyIcon('api-key')"
              :aria-label="
                copiedId === 'api-key' ? 'API Key 已复制' : '复制 API Key'
              "
              @click="copyApiKey"
            />
          </Tooltip>
        </div>
        <div class="api-key-result-usage">
          <div class="guide-section-title text-gray-800 dark:text-gray-200">
            使用方法
          </div>
          <pre
            class="guide-config-json border border-gray-200 bg-gray-50 dark:border-gray-700 dark:bg-gray-800"
            >{{
              JSON.stringify(
                {
                  mcpServers: {
                    'aio-life': {
                      type: 'streamable-http',
                      url: mcpUrl,
                      headers: {
                        Authorization: `Bearer ${generatedApiKey}`,
                      },
                    },
                  },
                },
                null,
                2,
              )
            }}</pre
          >
        </div>
      </div>
    </Modal>
  </div>
</template>

<style scoped>
.mcp-tools-page {
  max-width: 1360px;
  margin: 0 auto;
  padding: 20px 24px 32px;
  color: hsl(var(--foreground));
}

.page-header,
.connection-bar,
.group-tabs,
.tool-item,
.entry-title,
.config-section-heading,
.key-actions {
  display: flex;
  align-items: center;
}

.page-header {
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 16px;
}

.page-header h2 {
  flex-shrink: 0;
  margin: 0;
  font-size: 20px;
  font-weight: 600;
}

.tool-search {
  width: min(260px, 55%);
  min-height: 36px;
}

.connection-bar,
.tool-item {
  min-width: 0;
  padding-right: 8px;
  border-radius: 12px;
}

.connection-bar {
  padding-right: 16px;
}

.connection-entry,
.tool-row,
.group-tab {
  display: flex;
  min-height: 44px;
  align-items: center;
  padding: 0;
  border: none;
  background: transparent;
  color: inherit;
  cursor: pointer;
  text-align: left;
}

.connection-entry,
.tool-row {
  min-width: 0;
  flex: 1;
  align-self: stretch;
  gap: 12px;
  padding: 16px 8px 16px 16px;
  border-radius: 12px;
}

.connection-entry:hover .entry-title,
.tool-row:hover .entry-title,
.group-tab:hover,
.group-tab-active {
  color: hsl(var(--primary));
}

.connection-entry:focus-visible,
.tool-row:focus-visible,
.group-tab:focus-visible {
  outline: 2px solid hsl(var(--primary));
  outline-offset: -2px;
}

.tool-icon,
.icon-button {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
}

.tool-icon {
  width: 38px;
  height: 38px;
  border-radius: 10px;
  font-size: 20px;
}

.entry-text {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 3px;
  font-size: 13px;
  line-height: 20px;
  overflow-wrap: anywhere;
}

.entry-title {
  gap: 6px;
  font-size: 15px;
  font-weight: 500;
  line-height: 22px;
}

.write-label {
  flex-shrink: 0;
  padding: 0 5px;
  border-radius: 5px;
  font-size: 11px;
  line-height: 18px;
}

.connect-copy {
  min-width: 132px;
  height: 36px;
  flex-shrink: 0;
  border-radius: 8px;
  background: hsl(var(--secondary));
  color: hsl(var(--foreground));
}

.icon-button {
  min-width: 44px;
  height: 44px;
  padding: 0;
  font-size: 16px;
}

.group-tabs {
  gap: 18px;
  margin: 8px 0 12px;
  overflow-x: auto;
  color: hsl(var(--muted-foreground));
}

.group-tab {
  flex-shrink: 0;
  gap: 4px;
  padding: 0 4px;
  border-bottom: 2px solid transparent;
}

.group-tab-active {
  border-bottom-color: currentColor;
  font-weight: 500;
}

.tool-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 320px), 1fr));
  gap: 12px;
}

.tool-row :deep(.ant-skeleton-title) {
  margin: 0;
}

.tool-row :deep(.ant-skeleton-paragraph) {
  margin: 10px 0 0;
}

.empty-state,
.load-error {
  padding: 48px 16px;
}

.load-error {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
}

.config-panel,
.modal-call {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.panel-title {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  overflow-wrap: anywhere;
}

.config-panel {
  font-size: 13px;
}

.config-section-heading {
  justify-content: space-between;
  font-size: 14px;
  font-weight: 500;
}

.guide-tabs :deep(.ant-segmented-item-label) {
  padding-inline: 3px;
  font-size: 14px;
}

.guide-tabs :deep(.ant-segmented-item:has(input:focus-visible)) {
  outline: 2px solid hsl(var(--foreground) / 0.45);
  outline-offset: -2px;
}

.prompt-text,
.guide-config-json,
.result-content {
  font-family: 'SF Mono', Monaco, Consolas, monospace;
  font-size: 12px;
  border-radius: 8px;
  padding: 14px;
  margin: 0;
  max-height: 320px;
  overflow: auto;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  line-height: 1.7;
}

.prompt-text {
  font-family: inherit;
  font-size: 13px;
}

.key-actions {
  flex-wrap: wrap;
  gap: 6px;
}

.key-action {
  padding-inline: 6px;
  font-size: 13px;
}

.copy-selection {
  min-width: 100px;
  margin-left: auto;
}

.copy-selection,
.copy-selection:hover,
.copy-selection:focus-visible {
  border: none;
  border-radius: 24px;
  background: hsl(var(--foreground));
  color: hsl(var(--background));
}

@media (max-width: 374px) {
  .guide-tabs :deep(.ant-segmented-item-label) {
    font-size: 13px;
  }

  .key-actions {
    gap: 4px;
  }

  .key-action {
    padding-inline: 2px;
  }

  .key-action :deep(.anticon) {
    display: none;
  }

  .copy-selection {
    min-width: 84px;
    padding-inline: 8px;
    font-size: 13px;
  }
}

@media (hover: hover) and (pointer: fine) {
  .tool-copy {
    opacity: 0;
  }

  .tool-item:hover .tool-copy,
  .tool-item:focus-within .tool-copy {
    opacity: 1;
  }
}

.modal-tool-name {
  font-size: 12px;
  overflow-wrap: anywhere;
}

.modal-tool-desc {
  margin: 0;
  font-size: 13px;
  line-height: 1.8;
}

.param-type {
  margin-left: 8px;
  font-size: 11px;
  font-weight: 400;
}

.no-params {
  margin: 0;
  padding: 8px 0;
  font-size: 13px;
}

.modal-form :deep(.ant-form-item:last-child) {
  margin-bottom: 0;
}

.api-key-modal,
.api-key-result,
.api-key-result-usage {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.api-key-result-icon,
.api-key-result-tip {
  text-align: center;
}

.api-key-result-tip {
  margin: 0;
  font-size: 12px;
}

.api-key-result-value {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px;
  border-radius: 8px;
}

.api-key-result-value code {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
}

@media (max-width: 700px) {
  .mcp-tools-page {
    padding: 12px;
  }

  .page-header {
    margin-bottom: 12px;
  }

  .page-header h2 {
    font-size: 18px;
  }

  .group-tabs {
    gap: 8px;
    margin: 4px 0 8px;
    font-size: 13px;
  }

  .tool-list {
    grid-template-columns: minmax(0, 1fr);
    gap: 0;
    overflow: hidden;
    border-radius: 12px;
  }

  .tool-item {
    padding-right: 4px;
    border-radius: 0;
  }

  .tool-item + .tool-item {
    border-top: 1px solid hsl(var(--border) / 0.6);
  }

  .connection-bar {
    padding-right: 10px;
  }

  .connect-copy {
    min-width: 110px;
    height: 32px;
    padding: 0 8px;
    font-size: 13px;
  }

  .connection-entry,
  .tool-row {
    gap: 10px;
    padding: 12px 4px 12px 12px;
  }

  .connection-entry .entry-text {
    font-size: 12px;
  }
}
</style>
