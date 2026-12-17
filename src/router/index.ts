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
          meta: { title: '角色与权限', permission: 'admin:role:read' },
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
