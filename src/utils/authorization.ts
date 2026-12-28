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

export const routePermissions: Record<
  string,
  { path: string; permission: string; superAdminOnly?: boolean }
> = {
  'search-hot-keywords': { path: '/search-hot-keywords', permission: 'search:read' },
  topics: { path: '/topics', permission: 'operations:topic:read' },
  notifications: { path: '/notifications', permission: 'notification:read' },
  reviews: { path: '/reviews', permission: 'review:read' },
  coupons: { path: '/coupons', permission: 'coupon:read' },
  refunds: { path: '/refunds', permission: 'refund:read' },
  members: { path: '/members', permission: 'member:read' },
  orders: { path: '/orders', permission: 'order:read' },
  inventory: { path: '/inventory', permission: 'inventory:read' },
  products: { path: '/products', permission: 'product:read' },
  categories: { path: '/categories', permission: 'product:category' },
  banners: { path: '/banners', permission: 'product:home' },
  workbench: { path: '/', permission: 'workbench:read' },
  accounts: { path: '/accounts', permission: 'admin:user:read' },
  roles: { path: '/roles', permission: 'admin:role:read', superAdminOnly: true },
  permissions: { path: '/permissions', permission: 'admin:role:read', superAdminOnly: true },
  menus: { path: '/menus', permission: 'admin:role:read', superAdminOnly: true },
  audit: { path: '/audit', permission: 'admin:role:read', superAdminOnly: true },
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
  superAdmin = false,
): MenuItem[] {
  return menus.flatMap((menu) => {
    if (menu.children?.length) {
      const children = filterMenuTree(menu.children, permissions, superAdmin)
      return children.length ? [{ ...menu, routePath: '', children }] : []
    }
    if (!menu.routePath) {
      return []
    }
    const route = routePermissions[menu.routeName]
    if (
      !route ||
      (route.superAdminOnly && !superAdmin) ||
      !hasPermission(permissions, route.permission)
    ) {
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

/**
 * 匹配菜单及其页面子路径，商品新增编辑页仍高亮商品管理
 */
export function isMenuActive(menu: MenuItem, currentPath: string): boolean {
  if (menu.children?.length) {
    return menu.children.some((child) => isMenuActive(child, currentPath))
  }
  return (
    Boolean(menu.routePath) &&
    (currentPath === menu.routePath ||
      (menu.routePath !== '/' && currentPath.startsWith(`${menu.routePath}/`)))
  )
}

/**
 * 获取当前页面的菜单祖先，用于显示模块面包屑
 */
export function findMenuTrail(menus: readonly MenuItem[], currentPath: string): MenuItem[] {
  for (const menu of menus) {
    if (!isMenuActive(menu, currentPath)) {
      continue
    }
    return [menu, ...findMenuTrail(menu.children ?? [], currentPath)]
  }
  return []
}
