import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      component: () => import('@/layouts/AdminLayout.vue'),
      meta: { requiresAuth: true },
      children: [
        {
          path: 'topics',
          name: 'topics',
          component: () => import('@/views/TopicsView.vue'),
          meta: { title: '专题管理', permission: 'operations:topic:read' },
        },
        {
          path: 'search-hot-keywords',
          name: 'search-hot-keywords',
          component: () => import('@/views/HotKeywordsView.vue'),
          meta: { title: '热门搜索', permission: 'search:read' },
        },
        {
          path: 'notifications',
          name: 'notifications',
          component: () => import('@/views/NotificationsView.vue'),
          meta: { title: '消息通知', permission: 'notification:read' },
        },
        {
          path: 'reviews',
          name: 'reviews',
          component: () => import('@/views/ReviewsView.vue'),
          meta: { title: '商品评价', permission: 'review:read' },
        },
        {
          path: 'coupons',
          name: 'coupons',
          component: () => import('@/views/CouponsView.vue'),
          meta: { title: '优惠券管理', permission: 'coupon:read' },
        },
        {
          path: 'refunds',
          name: 'refunds',
          component: () => import('@/views/RefundsView.vue'),
          meta: { title: '售后退款', permission: 'refund:read' },
        },
        {
          path: 'members',
          name: 'members',
          component: () => import('@/views/MembersView.vue'),
          meta: { title: '商城会员', permission: 'member:read' },
        },
        {
          path: 'orders',
          name: 'orders',
          component: () => import('@/views/OrdersView.vue'),
          meta: { title: '订单管理', permission: 'order:read' },
        },
        {
          path: 'inventory',
          name: 'inventory',
          component: () => import('@/views/InventoryView.vue'),
          meta: { title: '库存管理', permission: 'inventory:read' },
        },
        {
          path: 'products',
          name: 'products',
          component: () => import('@/views/ProductsView.vue'),
          meta: { title: '商品管理', permission: 'product:read' },
        },
        {
          path: 'products/new',
          name: 'product-create',
          component: () => import('@/views/ProductEditView.vue'),
          meta: { title: '新增商品', permission: 'product:write' },
        },
        {
          path: 'products/:id/edit',
          name: 'product-edit',
          component: () => import('@/views/ProductEditView.vue'),
          meta: { title: '编辑商品', permission: 'product:write' },
        },
        {
          path: 'categories',
          name: 'categories',
          component: () => import('@/views/CategoriesView.vue'),
          meta: { title: '商品分类', permission: 'product:category' },
        },
        {
          path: 'banners',
          name: 'banners',
          component: () => import('@/views/BannersView.vue'),
          meta: { title: '首页运营', permission: 'product:home' },
        },
        {
          path: '',
          name: 'workbench',
          component: () => import('@/views/WorkbenchView.vue'),
          meta: { title: '工作台', permission: 'workbench:read' },
        },
        {
          path: 'accounts',
          name: 'accounts',
          component: () => import('@/views/AccountsView.vue'),
          meta: { title: '管理员账号', permission: 'admin:user:read' },
        },
        {
          path: 'roles',
          name: 'roles',
          component: () => import('@/views/RolesView.vue'),
          meta: { title: '角色与权限', permission: 'admin:role:read', superAdminOnly: true },
        },
        {
          path: 'permissions',
          name: 'permissions',
          component: () => import('@/views/PermissionsView.vue'),
          meta: { title: '权限编目', permission: 'admin:role:read', superAdminOnly: true },
        },
        {
          path: 'menus',
          name: 'menus',
          component: () => import('@/views/MenusView.vue'),
          meta: { title: '菜单管理', permission: 'admin:role:read', superAdminOnly: true },
        },
        {
          path: 'audit',
          name: 'audit',
          component: () => import('@/views/AuditView.vue'),
          meta: { title: '操作审计', superAdminOnly: true },
        },
        {
          path: '403',
          name: 'forbidden',
          component: () => import('@/views/ErrorView.vue'),
          props: { code: '403' },
          meta: { title: '暂无权限' },
        },
        {
          path: ':pathMatch(.*)*',
          name: 'not-found',
          component: () => import('@/views/ErrorView.vue'),
          props: { code: '404' },
          meta: { title: '页面未找到' },
        },
      ],
    },
    { path: '/login', name: 'login', component: () => import('@/views/LoginView.vue') },
  ],
})

router.beforeEach(async (to) => {
  const auth = useAuthStore()
  if (!auth.ready) {
    await auth.restore()
  }
  if (to.meta.requiresAuth && !auth.authenticated) {
    return { name: 'login', query: { redirect: to.fullPath } }
  }
  if (to.meta.superAdminOnly && !auth.user?.roleCodes.includes('SUPER_ADMIN')) {
    return { name: 'forbidden' }
  }
  if (typeof to.meta.permission === 'string' && !auth.can(to.meta.permission)) {
    return { name: 'forbidden' }
  }
})

let redirecting = false
window.addEventListener('shiwu:session-expired', () => {
  const route = router.currentRoute.value
  if (route.meta.requiresAuth && !redirecting) {
    redirecting = true
    void router.replace({ name: 'login', query: { redirect: route.fullPath } }).finally(() => {
      redirecting = false
    })
  }
})

export default router
