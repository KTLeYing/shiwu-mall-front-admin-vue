/**
 * 定义后端返回的菜单节点
 */
export interface MenuItem {
  id: string
  name: string
  routeName: string
  routePath: string
  children?: MenuItem[]
}

export const routePermissions: Record<string, { path: string; permission: string }> = {
  workbench: { path: '/', permission: 'workbench:read' },
  accounts: { path: '/accounts', permission: 'admin:user:read' },
  roles: { path: '/roles', permission: 'admin:role:read' },
  permissions: { path: '/permissions', permission: 'admin:role:read' },
  menus: { path: '/menus', permission: 'admin:role:read' },
  audit: { path: '/audit', permission: 'admin:role:read' },
}

/**
 * 使用服务端权限集合进行精确动作判断
 */
export function hasPermission(permissions: readonly string[], code: string): boolean {
  return permissions.includes(code)
}

/**
 * 仅展示本地已登记且当前账号有权访问的菜单
 */
export function filterMenuTree(
  menus: readonly MenuItem[],
  permissions: readonly string[],
): MenuItem[] {
  return menus.flatMap((menu) => {
    const children = filterMenuTree(menu.children ?? [], permissions)
    if (children.length > 0) {
      return [{ ...menu, routePath: '', children }]
    }
    const route = routePermissions[menu.routeName]
    if (!route || !hasPermission(permissions, route.permission)) {
      return []
    }
    return [{ ...menu, routePath: route.path }]
  })
}

/**
 * 将通过校验的目录展开为侧边导航入口
 */
export function flattenMenus(menus: readonly MenuItem[]): MenuItem[] {
  return menus.flatMap((menu) => (menu.children?.length ? flattenMenus(menu.children) : [menu]))
}
