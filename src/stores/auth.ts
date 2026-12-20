import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { getAdmin, getMenus, loginAdmin, logoutAdmin, type AdminIdentity } from '@/api/auth'
import { ApiError } from '@/utils/api-response'
import { filterMenuTree, hasPermission, type MenuItem } from '@/utils/authorization'
import { getRequestErrorMessage, session } from '@/utils/request'

/**
 * 管理 Admin 独立身份、菜单和权限状态
 */
export const useAuthStore = defineStore('admin-auth', () => {
  const user = ref<AdminIdentity | null>(null)
  const menus = ref<MenuItem[]>([])
  const ready = ref(false)
  const restoreError = ref('')
  const authenticated = computed(() => user.value !== null)
  const permissions = computed(() => user.value?.permissionCodes ?? [])
  const visibleMenus = computed(() =>
    filterMenuTree(
      menus.value,
      permissions.value,
      user.value?.roleCodes.includes('SUPER_ADMIN') ?? false,
    ),
  )
  let pending: Promise<void> | null = null
  let revision = 0

  /**
   * 判断当前管理员是否拥有精确权限
   */
  function can(code: string): boolean {
    return hasPermission(permissions.value, code)
  }

  /**
   * 清理当前端身份和权限，不改变 H5 会话
   */
  function clear() {
    revision += 1
    user.value = null
    menus.value = []
    ready.value = true
    restoreError.value = ''
    session.clearSession()
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('shiwu:session-expired'))
    }
  }

  session.setUnauthorizedHandler(clear)

  /**
   * 从服务端读取身份及菜单并合并并发恢复
   */
  function restore(): Promise<void> {
    if (ready.value) {
      return Promise.resolve()
    }
    if (pending) {
      return pending
    }
    const startedRevision = revision
    pending = (async () => {
      try {
        await session.ensureCsrf()
        const [identity, menuItems] = await Promise.all([getAdmin(), getMenus()])
        if (startedRevision === revision) {
          user.value = identity
          menus.value = menuItems
        }
      } catch (error: unknown) {
        if (!(error instanceof ApiError && error.code === 10002)) {
          restoreError.value = getRequestErrorMessage(error)
        }
      } finally {
        ready.value = true
        pending = null
      }
    })()
    return pending
  }

  /**
   * 登录成功后刷新 Token 并恢复当前权限
   */
  async function login(username: string, password: string) {
    revision += 1
    await loginAdmin(username, password)
    user.value = null
    menus.value = []
    restoreError.value = ''
    await session.refreshCsrf()
    const [identity, menuItems] = await Promise.all([getAdmin(), getMenus()])
    user.value = identity
    menus.value = menuItems
    ready.value = true
    restoreError.value = ''
  }

  /**
   * 后端确认注销后清空 Admin 内存状态
   */
  async function logout() {
    await logoutAdmin()
    clear()
  }

  /**
   * 菜单保存后刷新导航，并避免旧响应覆盖切换后的身份
   */
  async function refreshMenus() {
    const startedRevision = revision
    const menuItems = await getMenus()
    if (startedRevision === revision && user.value) {
      menus.value = menuItems
    }
  }

  return {
    user,
    menus,
    ready,
    restoreError,
    authenticated,
    permissions,
    visibleMenus,
    can,
    restore,
    login,
    logout,
    refreshMenus,
  }
})
