import { describe, expect, it } from 'vitest'
import { filterMenuTree, hasPermission } from '@/utils/authorization'

describe('管理员权限与菜单', () => {
  it('权限必须精确匹配，不信任角色名或通配符', () => {
    expect(hasPermission(['admin:user:read'], 'admin:user:status')).toBe(false)
    expect(hasPermission(['*', 'SUPER_ADMIN'], 'admin:user:status')).toBe(false)
    expect(hasPermission(['admin:user:status'], 'admin:user:status')).toBe(true)
  })

  it('不展示未登记路由和当前角色无权访问的菜单', () => {
    const menus = [
      { id: '1', name: '工作台', routeName: 'workbench', routePath: '/' },
      { id: '2', name: '账号', routeName: 'accounts', routePath: '/accounts' },
      { id: '3', name: '未知页面', routeName: 'injected', routePath: 'https://evil.test' },
    ]
    expect(filterMenuTree(menus, ['workbench:read'])).toEqual([menus[0]])
  })

  it('有权路由也使用本地路径，空目录不展示', () => {
    const menus = [
      { id: '1', name: '账号', routeName: 'accounts', routePath: 'https://evil.test' },
      { id: '2', name: '空目录', routeName: '', routePath: '', children: [] },
    ]
    expect(filterMenuTree(menus, ['admin:user:read'])).toEqual([
      { ...menus[0], routePath: '/accounts' },
    ])
  })
})
