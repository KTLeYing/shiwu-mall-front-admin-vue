import { describe, expect, it } from 'vitest'
import { filterMenuTree, findMenuTrail, hasPermission, isMenuActive } from '@/utils/authorization'

describe('管理员权限与菜单', () => {
  it('首页专题与搜索热词按独立权限展示在运营目录，并保留后台顺序', () => {
    const menus = [
      {
        id: 'operations-group',
        name: '运营模块',
        routeName: 'operations-group',
        routePath: '',
        children: [
          { id: 'banners', name: '首页运营', routeName: 'banners', routePath: '/banners' },
          { id: 'topics', name: '首页专题', routeName: 'topics', routePath: '/topics' },
          {
            id: 'search-hot-keywords',
            name: '搜索热词',
            routeName: 'search-hot-keywords',
            routePath: '/search-hot-keywords',
          },
        ],
      },
    ]
    expect(filterMenuTree(menus, ['search:read'])[0]?.children?.map((item) => item.id)).toEqual([
      'search-hot-keywords',
    ])
    expect(
      filterMenuTree(menus, ['operations:topic:read'])[0]?.children?.map((item) => item.id),
    ).toEqual(['topics'])
    expect(filterMenuTree(menus, ['search:write', 'operations:topic:write'])).toEqual([])
    expect(
      filterMenuTree(menus, ['search:read', 'operations:topic:read', 'product:home'], true)[0]
        ?.children?.map((item) => item.id),
    ).toEqual(['banners', 'topics', 'search-hot-keywords'])
  })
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

  it('保留有权子菜单的完整父目录层级并隐藏空模块', () => {
    const menus = [
      {
        id: 'common',
        name: '通用模块',
        routeName: 'common-group',
        routePath: '',
        children: [
          { id: 'accounts', name: '管理员', routeName: 'accounts', routePath: '/accounts' },
          { id: 'roles', name: '角色', routeName: 'roles', routePath: '/roles' },
        ],
      },
      {
        id: 'product',
        name: '商品模块',
        routeName: 'product-group',
        routePath: '',
        children: [
          { id: 'products', name: '商品管理', routeName: 'products', routePath: '/products' },
        ],
      },
    ]
    const visible = filterMenuTree(menus, ['admin:user:read'])
    expect(visible.map((item) => item.id)).toEqual(['common'])
    expect(visible[0]?.children?.map((item) => item.id)).toEqual(['accounts'])
    expect(visible[0]?.routePath).toBe('')
  })

  it('普通管理员即使拥有读取权限也不展示超级管理员专属入口', () => {
    const menus = [
      {
        id: 'common',
        name: '通用模块',
        routeName: 'common-group',
        routePath: '',
        children: [
          { id: 'roles', name: '角色', routeName: 'roles', routePath: '/roles' },
          { id: 'audit', name: '审计', routeName: 'audit', routePath: '/audit' },
        ],
      },
    ]
    expect(filterMenuTree(menus, ['admin:role:read'], false)).toEqual([])
    expect(filterMenuTree(menus, ['admin:role:read'], true)[0]?.children).toHaveLength(2)
  })

  it('商品新增和编辑页面匹配所属菜单及父目录，工作台不会匹配所有页面', () => {
    const product = {
      id: 'products',
      name: '商品管理',
      routeName: 'products',
      routePath: '/products',
    }
    const group = {
      id: 'product',
      name: '商品模块',
      routeName: 'product-group',
      routePath: '',
      children: [product],
    }
    expect(isMenuActive(product, '/products/123/edit')).toBe(true)
    expect(isMenuActive(group, '/products/new')).toBe(true)
    expect(isMenuActive(product, '/products-report')).toBe(false)
    expect(isMenuActive({ ...product, routePath: '/' }, '/products')).toBe(false)
    expect(findMenuTrail([group], '/products/123/edit').map((item) => item.id)).toEqual([
      'product',
      'products',
    ])
  })
})
