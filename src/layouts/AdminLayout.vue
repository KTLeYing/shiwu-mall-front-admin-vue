<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router'
import { ElButton, ElMessage } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import { flattenMenus } from '@/utils/authorization'
import { getRequestErrorMessage } from '@/utils/request'
import { roleNames } from '@/api/management'

const auth = useAuthStore()
const route = useRoute()
const router = useRouter()
const signingOut = ref(false)
const navigation = computed(() => {
  const superAdminOnlyPaths = ['/roles', '/permissions', '/menus', '/audit']
  const items = flattenMenus(auth.visibleMenus).filter(
    (item) =>
      auth.user?.roleCodes.includes('SUPER_ADMIN') || !superAdminOnlyPaths.includes(item.routePath),
  )
  if (auth.user?.roleCodes.includes('SUPER_ADMIN')) {
    for (const item of [
      {
        id: 'local-permissions',
        name: '权限编目',
        routeName: 'permissions',
        routePath: '/permissions',
      },
      { id: 'local-menus', name: '菜单管理', routeName: 'menus', routePath: '/menus' },
      { id: 'local-audit', name: '操作审计', routeName: 'audit', routePath: '/audit' },
    ]) {
      if (!items.some((existing) => existing.routePath === item.routePath)) {
        items.push(item)
      }
    }
  }
  return items
})

/**
 * 注销当前后台会话
 */
async function logout() {
  if (signingOut.value) {
    return
  }
  signingOut.value = true
  try {
    await auth.logout()
    await router.replace('/login')
  } catch (error: unknown) {
    ElMessage.error(getRequestErrorMessage(error))
  } finally {
    signingOut.value = false
  }
}
</script>

<template>
  <div class="admin-shell">
    <aside class="sidebar">
      <RouterLink class="brand" to="/"
        ><span class="brand-mark">拾</span
        ><span>拾物商城<small>运营管理平台</small></span></RouterLink
      >
      <p class="nav-label">工作空间</p>
      <nav aria-label="后台导航">
        <RouterLink
          v-for="item in navigation"
          :key="item.id"
          :to="item.routePath"
          class="nav-item"
          :class="{ selected: route.path === item.routePath }"
          ><span class="nav-symbol">{{ item.name.slice(0, 1) }}</span
          >{{ item.name }}</RouterLink
        >
      </nav>
      <div class="sidebar-bottom"><span class="status-dot" />系统连接 · 当前会话有效</div>
    </aside>
    <div class="main-column">
      <header class="topbar">
        <div class="breadcrumb">
          运营管理<span>/</span><strong>{{ route.meta.title || '页面' }}</strong>
        </div>
        <div class="user-controls">
          <div class="user-identity">
            <strong>{{ auth.user?.displayName }}</strong><small>{{
              auth.user?.roleCodes.map((code) => roleNames[code] ?? code).join(' / ')
            }}</small>
          </div>
          <ElButton :loading="signingOut" :disabled="signingOut" @click="logout">退出登录</ElButton>
        </div>
      </header>
      <main class="admin-content"><RouterView /></main>
      <footer class="admin-footer">SHIWU MALL · 让日常经营井然有序</footer>
    </div>
  </div>
</template>
