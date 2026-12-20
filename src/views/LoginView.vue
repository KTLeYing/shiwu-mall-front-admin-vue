<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  ElAlert,
  ElButton,
  ElForm,
  ElFormItem,
  ElInput,
  ElMessage,
  type FormInstance,
  type FormRules,
} from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import { getRequestErrorMessage } from '@/utils/request'
import { resolveReturnPath } from '@/utils/auth-navigation'

const auth = useAuthStore()
const router = useRouter()
const route = useRoute()
const formRef = ref<FormInstance>()
const form = reactive({ username: '', password: '' })
const busy = ref(false)
const errorMessage = ref('')
const rules: FormRules = {
  username: [
    { required: true, message: '请输入管理员用户名', trigger: 'blur' },
    {
      pattern: /^[A-Za-z0-9._-]{4,32}$/,
      message: '用户名需 4—32 位字母、数字或 . _ -',
      trigger: 'blur',
    },
  ],
  password: [{ required: true, message: '请输入密码', trigger: 'blur' }],
}

/**
 * 登录并前往已登记的后台页面
 */
async function submit() {
  if (busy.value) {
    return
  }
  busy.value = true
  errorMessage.value = ''
  try {
    const valid = await formRef.value?.validate().catch(() => false)
    if (!valid) {
      return
    }
    await auth.login(form.username, form.password)
    form.password = ''
    await router.replace(
      resolveReturnPath(
        route.query.redirect,
        ['/', '/accounts', '/roles', '/permissions', '/menus', '/audit'],
        '/',
      ),
    )
  } catch (error: unknown) {
    ElMessage.error(getRequestErrorMessage(error))
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <main class="admin-login">
    <section class="login-story">
      <div class="login-brand"><span class="brand-mark">拾</span>SHIWU MALL</div>
      <div class="login-story-copy">
        <span class="login-eyebrow">运营管理工作空间</span>
        <h1>从容管理<br />每一份好生意</h1>
        <p>连接商品、服务与每一天的经营<br />让美好生活，从井然有序开始</p>
      </div>
      <span class="login-story-footer">拾物商城 · 运营管理平台</span>
    </section>
    <section class="login-panel">
      <div class="login-card">
        <span class="section-eyebrow">WELCOME BACK</span>
        <h2>登录工作空间</h2>
        <p class="muted">请使用分配给你的管理员账号</p>
        <ElAlert
          v-if="errorMessage || auth.restoreError"
          :title="errorMessage || auth.restoreError"
          type="error"
          :closable="false"
          show-icon
          class="login-alert"
        /><ElForm
          ref="formRef"
          :model="form"
          :rules="rules"
          label-position="top"
          size="large"
          @submit.prevent="submit"
          ><ElFormItem label="管理员用户名" prop="username" required
            ><ElInput
              v-model="form.username"
              placeholder="请输入管理员用户名"
              autocomplete="username"
              :maxlength="32" /></ElFormItem
          ><ElFormItem label="密码" prop="password" required
            ><ElInput
              v-model="form.password"
              type="password"
              placeholder="请输入登录密码"
              autocomplete="current-password"
              show-password /></ElFormItem
          ><ElButton
            class="login-submit"
            type="primary"
            native-type="submit"
            :loading="busy"
            :disabled="busy"
            >登录</ElButton
          ></ElForm
        >
        <p class="login-note">账号由管理员分配，如需开通请联系管理员</p>
      </div>
      <span class="login-panel-footer">SHIWU · 运营管理</span>
    </section>
  </main>
</template>
