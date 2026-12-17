import { request } from '@/utils/request'
import { parseApiResponse } from '@/utils/api-response'
import { isStringList } from './auth'

/**
 * 定义管理员列表项
 */
export interface AdminAccount {
  id: string
  username: string
  displayName: string
  status: number
  roleCodes: string[]
}

/**
 * 定义统一分页结构
 */
export interface AccountPage {
  records: AdminAccount[]
  total: number
  page: number
  pageSize: number
}

/**
 * 定义只读角色权限信息
 */
export interface AdminRole {
  id: string
  code: string
  name: string
  status: number
  permissionCodes: string[]
}

/**
 * 定义当前工作台统计
 */
export interface WorkbenchSummary {
  adminCount: number
  enabledAdminCount: number
  roleCount: number
}

/**
 * 校验普通对象
 */
function object(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * 校验管理员账号列表项
 */
function account(value: unknown): value is AdminAccount {
  return (
    object(value) &&
    typeof value.id === 'string' &&
    typeof value.username === 'string' &&
    typeof value.displayName === 'string' &&
    (value.status === 0 || value.status === 1) &&
    isStringList(value.roleCodes)
  )
}

/**
 * 校验统一分页响应
 */
function accountPage(value: unknown): value is AccountPage {
  return (
    object(value) &&
    Array.isArray(value.records) &&
    value.records.every(account) &&
    typeof value.total === 'number' &&
    Number.isSafeInteger(value.total) &&
    value.total >= 0 &&
    typeof value.page === 'number' &&
    Number.isInteger(value.page) &&
    value.page > 0 &&
    typeof value.pageSize === 'number' &&
    Number.isInteger(value.pageSize) &&
    value.pageSize > 0
  )
}

/**
 * 查询管理员分页
 */
export async function getAccounts(page = 1, pageSize = 20): Promise<AccountPage> {
  const response = await request.get<unknown>('/account/page', { params: { page, pageSize } })
  return parseApiResponse(response.data, accountPage, response.status).data
}

/**
 * 修改管理员启用状态，最终权限和约束由后端校验
 */
export async function changeAccountStatus(userId: string, status: number) {
  await request.post('/account/change-status', { userId, status })
}

/**
 * 获取只读角色权限列表
 */
export async function getRoles(): Promise<AdminRole[]> {
  const response = await request.get<unknown>('/role/list')
  return parseApiResponse(
    response.data,
    (value): value is AdminRole[] =>
      Array.isArray(value) &&
      value.every(
        (role) =>
          object(role) &&
          typeof role.id === 'string' &&
          typeof role.code === 'string' &&
          typeof role.name === 'string' &&
          (role.status === 0 || role.status === 1) &&
          isStringList(role.permissionCodes),
      ),
    response.status,
  ).data
}

/**
 * 获取真实账号和角色统计
 */
export async function getSummary(): Promise<WorkbenchSummary> {
  const response = await request.get<unknown>('/workbench/summary')
  return parseApiResponse(
    response.data,
    (value): value is WorkbenchSummary =>
      object(value) &&
      [value.adminCount, value.enabledAdminCount, value.roleCount].every(
        (count) => typeof count === 'number' && Number.isSafeInteger(count) && count >= 0,
      ),
    response.status,
  ).data
}

export const roleNames: Record<string, string> = {
  OPERATOR: '运营人员',
  ADMIN: '普通管理员',
  SUPER_ADMIN: '超级管理员',
}
export const permissionNames: Record<string, string> = {
  'workbench:read': '查看工作台',
  'admin:user:read': '查询管理员',
  'admin:user:status': '启停管理员',
  'admin:role:read': '查看角色权限',
}
