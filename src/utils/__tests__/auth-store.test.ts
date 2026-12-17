import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { AxiosError } from 'axios'
import { request, session } from '@/utils/request'
import { useAuthStore } from '@/stores/auth'

beforeEach(() => {
  setActivePinia(createPinia())
  session.clearSession()
})

describe('后台身份切换', () => {
  it('服务端切换成功后恢复失败时不保留原账号权限', async () => {
    let changed = false
    const urls: string[] = []
    request.defaults.adapter = async (config) => {
      urls.push(config.url ?? '')
      if (config.url === '/auth/login') {
        changed = true
      }
      if (changed && config.url === '/auth/csrf') {
        throw new AxiosError('network', 'ERR_NETWORK', config)
      }
      const data =
        config.url === '/auth/csrf'
          ? { token: 'csrf', headerName: 'X-CSRF-TOKEN' }
          : config.url === '/auth/menus'
            ? [{ id: '1', name: '工作台', routeName: 'workbench', routePath: '/' }]
            : {
                id: 'old-admin',
                username: 'admin_old',
                displayName: '旧管理员',
                roleCodes: ['SUPER_ADMIN'],
                permissionCodes: ['workbench:read', 'admin:user:status'],
              }
      return {
        data: { code: 0, message: '成功', data, requestId: 'admin-state-test' },
        status: 200,
        statusText: '',
        headers: {},
        config,
      }
    }
    const auth = useAuthStore()
    await Promise.all([auth.restore(), auth.restore()])
    expect(urls.filter((url) => url === '/auth/me')).toHaveLength(1)
    expect(urls[0]).toBe('/auth/csrf')
    expect(auth.can('admin:user:status')).toBe(true)
    await expect(auth.login('admin_new', 'NewPassword123')).rejects.toThrow()
    expect(auth.user).toBeNull()
    expect(auth.visibleMenus).toEqual([])
    expect(auth.can('admin:user:status')).toBe(false)
  })
})
