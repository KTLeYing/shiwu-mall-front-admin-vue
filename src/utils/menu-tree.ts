/**
 * 定义后台平铺菜单列表的父子关联字段
 */
interface ParentMenu {
  id: string
  parentId: string
  routePath: string
}

export type MenuTreeNode<T> = T & { children: MenuTreeNode<T>[] }

/**
 * 将平铺菜单转换为树，历史孤立或循环关系作为根项显示，避免无限递归
 */
export function buildMenuTree<T extends ParentMenu>(menus: readonly T[]): MenuTreeNode<T>[] {
  const index = new Map(
    menus.map((menu) => [menu.id, { ...menu, children: [] } as MenuTreeNode<T>]),
  )
  const roots: MenuTreeNode<T>[] = []
  for (const menu of index.values()) {
    const visited = new Set([menu.id])
    let ancestorId = menu.parentId
    let cycle = false
    while (index.has(ancestorId)) {
      if (visited.has(ancestorId)) {
        cycle = true
        break
      }
      visited.add(ancestorId)
      ancestorId = index.get(ancestorId)!.parentId
    }
    const parent = index.get(menu.parentId)
    if (parent && !cycle) {
      parent.children.push(menu)
    } else {
      roots.push(menu)
    }
  }
  return roots
}

/**
 * 父菜单只允许选择目录，排除当前节点及其全部后代
 */
export function availableParentMenus<T extends ParentMenu>(
  menus: readonly T[],
  editingId: string,
): T[] {
  const blocked = new Set(editingId ? [editingId] : [])
  let changed: boolean
  do {
    changed = false
    for (const menu of menus) {
      if (blocked.has(menu.parentId) && !blocked.has(menu.id)) {
        blocked.add(menu.id)
        changed = true
      }
    }
  } while (changed)
  return menus.filter((menu) => !menu.routePath && !blocked.has(menu.id))
}
