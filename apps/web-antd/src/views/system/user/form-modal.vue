<script lang="ts" setup>
import { ref } from 'vue';

import { message } from 'ant-design-vue';

import { useAppForm, z } from '#/adapter/form';
import { useVbenModal } from '#/adapter/modal';
import { addUserApi, updateUserApi } from '#/api/system/user';

const emit = defineEmits(['reload']);

const isUpdate = ref(false);
let savedEmail: null | string = null;

const [Form, formApi] = useAppForm({
  commonConfig: {
    labelWidth: 80,
  },
  schema: [
    {
      component: 'Input',
      fieldName: 'id',
      label: 'ID',
      dependencies: {
        triggerFields: ['id'],
        show: false,
      },
    },
    {
      component: 'Input',
      fieldName: 'username',
      label: '用户名',
      rules: 'required',
      componentProps: {
        placeholder: '请输入用户名',
      },
    },
    {
      component: 'InputPassword',
      fieldName: 'password',
      label: '密码',
      componentProps: {
        autocomplete: 'new-password',
        placeholder: '请输入密码',
      },
      dependencies: {
        if: ({ id }) => !id,
        triggerFields: ['id'],
      },
      rules: z
        .string({ required_error: '请输入密码' })
        .refine((value) => value.trim().length > 0, '请输入密码'),
    },
    {
      component: 'Input',
      fieldName: 'nickname',
      label: '昵称',
      rules: 'required',
      componentProps: {
        placeholder: '请输入昵称',
      },
    },
    {
      component: 'Select',
      fieldName: 'role',
      label: '角色',
      rules: 'required',
      componentProps: {
        options: [
          { label: '管理员', value: 'admin' },
          { label: '普通用户', value: 'user' },
        ],
        placeholder: '请选择角色',
      },
      defaultValue: 'user',
    },
    {
      component: 'Input',
      fieldName: 'email',
      label: '邮箱',
      componentProps: {
        placeholder: '请输入邮箱',
      },
    },
  ],
  showDefaultActions: false,
});

const [Modal, modalApi] = useVbenModal({
  onCancel() {
    modalApi.close();
  },
  onConfirm: async () => {
    modalApi.lock();
    try {
      const { valid } = await formApi.validate();
      if (!valid) return;
      const { password, ...values } = await formApi.getValues();
      try {
        if (isUpdate.value) {
          if (!values.id) return;
          const email = values.email?.trim() || null;
          await updateUserApi({
            id: values.id,
            username: values.username,
            nickname: values.nickname,
            role: values.role,
            email: email === savedEmail ? undefined : email,
          });
          message.success('修改成功');
        } else {
          await addUserApi({ ...values, password });
          message.success('新增成功');
        }
        modalApi.close();
        emit('reload');
      } catch {
        // 请求层已提示错误，异常对象可能包含密码。
      }
    } finally {
      modalApi.unlock();
    }
  },
  onOpenChange(isOpen: boolean) {
    if (isOpen) {
      const data = modalApi.getData<Record<string, any>>();
      isUpdate.value = !!data?.values?.id;
      savedEmail = data?.values?.email || null;
      formApi.resetForm();
      if (data?.values) {
        formApi.setValues(data.values);
      }
    }
  },
  title: isUpdate.value ? '编辑用户' : '新增用户',
  class: 'w-[600px]',
});
</script>
<template>
  <Modal title="用户管理">
    <Form />
  </Modal>
</template>
