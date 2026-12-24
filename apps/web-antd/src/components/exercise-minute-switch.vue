<script setup lang="ts">
import { QuestionCircleOutlined } from '@ant-design/icons-vue';
import { Form, Switch, Tooltip } from 'ant-design-vue';

const checked = defineModel<boolean>({ required: true });
</script>

<template>
  <Form.Item>
    <template #label>
      按分钟计量
      <Tooltip
        :trigger="['hover', 'focus', 'click']"
        title="在时迹中添加这项运动时，数量默认填入时迹的总分钟数，可修改。"
      >
        <button
          type="button"
          class="ml-1 text-muted-foreground"
          aria-label="按分钟计量说明"
        >
          <QuestionCircleOutlined />
        </button>
      </Tooltip>
    </template>
    <Switch v-model:checked="checked" aria-label="按分钟计量" />
  </Form.Item>
</template>
