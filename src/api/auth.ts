import { request } from '@/utils/request'
import { parseApiResponse } from '@/utils/api-response'
import type { MenuItem } from '@/utils/authorization'

/**
 * 定义当前管理员和角色权限快照
 */
export interface AdminIdentity {
  id: string
  username: string
  displayName: string
  roleCodes: string[]
  permissionCodes: string[]
}

/**
 * 校验权限编码集合
 */
export function isStringList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string')
}

/**
 * 校验当前管理员响应
 */
function isAdmin(value: unknown): value is AdminIdentity {
  return (
    typeof value === 'object' &&
    value !== null &&
    'id' in value &&
    typeof value.id === 'string' &&
    'username' in value &&
    typeof value.username === 'string' &&
    'displayName' in value &&
    typeof value.displayName === 'string' &&
    'roleCodes' in value &&
    isStringList(value.roleCodes) &&
    'permissionCodes' in value &&
    isStringList(value.permissionCodes)
  )
}

/**
 * 校验服务端菜单结构
 */
function isMenu(value: unknown): value is MenuItem {
  return (
    typeof value === 'object' &&
    value !== null &&
    'id' in value &&
    typeof value.id === 'string' &&
    'name' in value &&
    typeof value.name === 'string' &&
    'routeName' in value &&
    typeof value.routeName === 'string' &&
    'routePath' in value &&
    typeof value.routePath === 'string' &&
    (!('children' in value) ||
      value.children == null ||
      (Array.isArray(value.children) && value.children.every(isMenu)))
  )
}

/**
 * 登录管理员
 */
export async function loginAdmin(username: string, password: string) {
  await request.post('/auth/login', { username: username.trim().toLowerCase(), password })
}

/**
 * 获取当前 Admin 会话身份
 */
export async function getAdmin(): Promise<AdminIdentity> {
  const response = await request.get<unknown>('/auth/me')
  return parseApiResponse(response.data, isAdmin, response.status).data
}

/**
 * 获取当前管理员可用菜单
 */
export async function getMenus(): Promise<MenuItem[]> {
  const response = await request.get<unknown>('/auth/menus')
  return parseApiResponse(
    response.data,
    (value): value is MenuItem[] => Array.isArray(value) && value.every(isMenu),
    response.status,
  ).data
}

/**
 * 注销当前 Admin 会话
 */
export async function logoutAdmin() {
  await request.post('/auth/logout')
}
