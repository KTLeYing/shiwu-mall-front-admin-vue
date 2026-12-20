<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { ElAlert, ElButton, ElMessage, ElSkeleton, ElTag } from 'element-plus'
import { getSummary, permissionNames, type WorkbenchSummary } from '@/api/management'
import { useAuthStore } from '@/stores/auth'
import { getRequestErrorMessage } from '@/utils/request'

const auth = useAuthStore()
const data = ref<WorkbenchSummary | null>(null)
const errorMessage = ref('')
const busy = ref(false)

/**
 * 读取当前工作台真实统计
 */
async function load() {
  if (busy.value) {
    return
  }
  busy.value = true
  errorMessage.value = ''
  try {
    data.value = await getSummary()
  } catch (error: unknown) {
    ElMessage.error(getRequestErrorMessage(error))
  } finally {
    busy.value = false
  }
}

onMounted(load)
</script>

<template>
  <section>
    <div class="page-heading">
      <div>
        <span class="section-eyebrow">WORKSPACE OVERVIEW</span>
        <h1>工作台</h1>
        <p class="muted">{{ auth.user?.displayName }}，欢迎回到你的工作空间</p>
      </div>
      <ElButton :loading="busy" @click="load">刷新数据</ElButton>
    </div>
    <ElAlert
      v-if="errorMessage"
      :title="errorMessage"
      type="error"
      :closable="false"
      show-icon
    /><ElSkeleton v-if="busy && !data" :rows="3" animated />
    <div v-if="data" class="metric-grid">
      <article class="metric-card">
        <span>管理员账号</span><strong>{{ data.adminCount }}</strong
        ><small>当前平台管理员总数</small>
      </article>
      <article class="metric-card">
        <span>启用账号</span><strong>{{ data.enabledAdminCount }}</strong
        ><small>可登录后台的管理员</small>
      </article>
      <article class="metric-card">
        <span>管理角色</span><strong>{{ data.roleCount }}</strong
        ><small>已配置的后台角色</small>
      </article>
    </div>
    <article class="surface permission-card">
      <h2>我的工作权限</h2>
      <p class="muted">当前可使用的功能随管理员授权更新</p>
      <div class="tag-list">
        <ElTag v-for="permission in auth.permissions" :key="permission" effect="plain">{{
          permissionNames[permission] ?? permission
        }}</ElTag>
      </div>
      <div class="quick-actions">
        <RouterLink v-if="auth.can('admin:user:read')" to="/accounts"
          ><ElButton>查看管理员</ElButton></RouterLink
        ><RouterLink v-if="auth.can('admin:role:read')" to="/roles"
          ><ElButton>查看角色权限</ElButton></RouterLink
        >
      </div>
    </article>
  </section>
</template>
