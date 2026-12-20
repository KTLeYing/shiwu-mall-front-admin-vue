import { describe, expect, it } from 'vitest'
import { availableParentMenus, buildMenuTree } from '../menu-tree'

describe('菜单目录管理', () => {
  const menus = [
    { id: '1', parentId: '0', routePath: '', name: '通用模块' },
    { id: '2', parentId: '1', routePath: '', name: '子目录' },
    { id: '3', parentId: '2', routePath: '/accounts', name: '管理员' },
    { id: '4', parentId: '0', routePath: '', name: '商品模块' },
  ]

  it('按父子关系构树并保留原查询排序，不修改原始数据', () => {
    const tree = buildMenuTree(menus)
    expect(tree.map((item) => item.id)).toEqual(['1', '4'])
    expect(tree[0]?.children[0]?.children[0]?.id).toBe('3')
    expect(menus[0]).not.toHaveProperty('children')
  })

  it('父目录选项排除页面、自身和后代', () => {
    expect(availableParentMenus(menus, '1').map((item) => item.id)).toEqual(['4'])
    expect(availableParentMenus(menus, '').map((item) => item.id)).toEqual(['1', '2', '4'])
  })

  it('历史循环和孤立菜单仍能安全显示且不造成递归循环', () => {
    const tree = buildMenuTree([
      { id: '1', parentId: '2', routePath: '' },
      { id: '2', parentId: '1', routePath: '' },
      { id: '3', parentId: '999', routePath: '/accounts' },
    ])
    expect(tree).toHaveLength(3)
    expect(tree.every((item) => item.children.length === 0)).toBe(true)
  })
})
