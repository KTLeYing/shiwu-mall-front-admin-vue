import { request } from '@/utils/request'
import { parseApiResponse } from '@/utils/api-response'
import { isStringList } from './auth'
import type { RecordTimestamps } from '@/types/common'

/**
 * 定义管理员列表项
 */
export interface AdminAccount extends RecordTimestamps {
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
export interface AdminRole extends RecordTimestamps {
  id: string
  code: string
  name: string
  status: number
  sortOrder: number
  permissionCodes: string[]
}

/**
 * 定义权限编目
 */
export interface AdminPermission extends RecordTimestamps {
  id: string
  code: string
  name: string
  module: string
  description: string
}

/**
 * 定义菜单管理数据
 */
export interface AdminMenu extends RecordTimestamps {
  id: string
  parentId: string
  name: string
  module: string
  menuType: 'DIRECTORY' | 'PAGE'
  routeName: string
  routePath: string
  permissionCode: string
  sortOrder: number
  status: number
}

/**
 * 定义后台审计日志
 */
export interface AdminAuditLog extends RecordTimestamps {
  id: string
  operatorId: string
  operatorUsername: string
  operatorRoleCodes: string
  module: string
  action: string
  targetType: string
  targetId: string
  operationSummary: string
  requestData: string
  resultCode: number
  resultMessage: string
  requestId: string
  uri: string
  clientIp: string
  createTime: string
}

/**
 * 定义后台枚举下拉项
 */
export interface EnumOption {
  code: string
  desc: string
}

/**
 * 定义后台公共枚举选项
 */
export interface AdminOptions {
  modules: EnumOption[]
  auditActions: EnumOption[]
  auditTargets: EnumOption[]
  menuTypes: EnumOption[]
}

/**
 * 定义审计日志分页结构
 */
export interface AuditLogPage {
  records: AdminAuditLog[]
  total: number
  page: number
  pageSize: number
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
 * 创建后台管理员账号，仅超级管理员可用
 */
export async function createAdminAccount(payload: {
  username: string
  password: string
  displayName: string
}) {
  await request.post('/account/create', payload)
}

/**
 * 覆盖后台管理员角色授权，仅超级管理员可用
 */
export async function assignAdminRoles(userId: string, roleIds: string[]) {
  await request.post('/account/roles', { userId, roleIds })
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
          typeof role.sortOrder === 'number' &&
          Number.isInteger(role.sortOrder) &&
          isStringList(role.permissionCodes),
      ),
    response.status,
  ).data
}

/**
 * 查询权限编目
 */
export async function getPermissions(): Promise<AdminPermission[]> {
  const response = await request.get<unknown>('/permission/list')
  return parseApiResponse(
    response.data,
    (value): value is AdminPermission[] =>
      Array.isArray(value) &&
      value.every(
        (item) =>
          object(item) &&
          typeof item.id === 'string' &&
          typeof item.code === 'string' &&
          typeof item.name === 'string' &&
          typeof item.module === 'string' &&
          typeof item.description === 'string',
      ),
    response.status,
  ).data
}

/**
 * 查询完整菜单编目
 */
export async function getMenus(): Promise<AdminMenu[]> {
  const response = await request.get<unknown>('/menu/list')
  return parseApiResponse(
    response.data,
    (value): value is AdminMenu[] =>
      Array.isArray(value) &&
      value.every(
        (item) =>
          object(item) &&
          typeof item.id === 'string' &&
          typeof item.parentId === 'string' &&
          typeof item.name === 'string' &&
          typeof item.module === 'string' &&
          (item.menuType === 'DIRECTORY' || item.menuType === 'PAGE') &&
          typeof item.routeName === 'string' &&
          typeof item.routePath === 'string' &&
          typeof item.permissionCode === 'string' &&
          typeof item.sortOrder === 'number' &&
          (item.status === 0 || item.status === 1),
      ),
    response.status,
  ).data
}

/**
 * 查询后端维护的模块和审计动作枚举
 */
export async function getAdminOptions(): Promise<AdminOptions> {
  const response = await request.get<unknown>('/permission/list', { params: { options: true } })
  return parseApiResponse(
    response.data,
    (value): value is AdminOptions =>
      object(value) &&
      Array.isArray(value.modules) &&
      value.modules.every(
        (item) => object(item) && typeof item.code === 'string' && typeof item.desc === 'string',
      ) &&
      Array.isArray(value.auditActions) &&
      value.auditActions.every(
        (item) => object(item) && typeof item.code === 'string' && typeof item.desc === 'string',
      ) &&
      Array.isArray(value.auditTargets) &&
      value.auditTargets.every(
        (item) => object(item) && typeof item.code === 'string' && typeof item.desc === 'string',
      ) &&
      Array.isArray(value.menuTypes) &&
      value.menuTypes.every(
        (item) => object(item) && typeof item.code === 'string' && typeof item.desc === 'string',
      ),
    response.status,
  ).data
}

/**
 * 查询后台操作审计日志
 */
export async function getAuditLogs(
  page = 1,
  pageSize = 20,
  filters: { module?: string; actions?: string[]; operatorUsername?: string; uri?: string } = {},
) {
  const response = await request.get<unknown>('/audit/page', {
    params: { page, pageSize, ...filters },
    paramsSerializer: { indexes: null },
  })
  return parseApiResponse(
    response.data,
    (value): value is AuditLogPage =>
      object(value) &&
      Array.isArray(value.records) &&
      typeof value.total === 'number' &&
      typeof value.page === 'number' &&
      typeof value.pageSize === 'number',
    response.status,
  ).data
}

/**
 * 保存角色基本信息
 */
export async function saveRole(payload: {
  id?: string
  code: string
  name: string
  status: number
  sortOrder: number
}) {
  await request.post('/role/save', payload)
}

/**
 * 覆盖角色权限
 */
export async function saveRolePermissions(roleId: string, permissionIds: string[]) {
  await request.post('/role/permissions', { roleId, permissionIds })
}

/**
 * 保存权限编目
 */
export async function savePermission(payload: {
  id?: string
  code: string
  name: string
  module: string
  description: string
}) {
  await request.post('/permission/save', payload)
}

/**
 * 保存菜单编目
 */
export async function saveMenu(payload: {
  id?: string
  parentId: string
  name: string
  module: string
  menuType: 'DIRECTORY' | 'PAGE'
  routeName: string
  routePath: string
  permissionCode: string
  sortOrder: number
  status: number
}) {
  await request.post('/menu/save', payload)
}

/**
 * 修改角色或菜单启用状态
 */
export async function changeResourceStatus(path: 'role' | 'menu', id: string, status: number) {
  await request.post(`/${path}/change-status`, { id, status })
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
  'coupon:read': '查看优惠券',
  'coupon:write': '维护优惠券',
  'coupon:grant': '发放优惠券',
  'refund:read': '查看售后退款',
  'refund:review': '审核退款',
  'member:read': '查看商城会员',
  'member:status': '启停商城会员',
  'order:read': '查看订单',
  'order:ship': '订单发货',
  'inventory:read': '查看库存',
  'inventory:write': '调整库存',
  'product:read': '查看商品',
  'product:write': '维护商品',
  'product:category': '管理商品分类',
  'product:home': '管理首页运营',
  'workbench:read': '查看工作台',
  'admin:user:read': '查询管理员',
  'admin:user:status': '启停管理员',
  'admin:role:read': '查看角色权限',
}
