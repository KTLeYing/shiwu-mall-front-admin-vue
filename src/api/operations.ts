import { request } from '@/utils/request'
import { parseApiResponse } from '@/utils/api-response'
import type { TradePage, Order } from '@/types/trade'
import type { RecordTimestamps } from '@/types/common'

export interface Member extends RecordTimestamps {
  emailMasked?: string
  phoneMasked?: string
  genderDesc?: string
  birthday?: string
  id: string
  memberNo: string
  username: string
  nickname: string
  status: number
  statusDesc: string
  orderCount: number
  paidAmount: number
}
export interface Dashboard {
  orderCount: number
  paidAmount: number
  pendingShipmentCount: number
  todayMemberCount: number
  memberCount: number
  refundAmount: number
  netPaidAmount: number
  demo: boolean
  trend: { date: string; orderCount: number; paidAmount: number }[]
  hotProducts: { productId: string; name: string; quantity: number; amount: number }[]
}
export function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
export async function getData<T>(
  path: string,
  params: Record<string, unknown>,
  check: (value: unknown) => value is T,
): Promise<T> {
  const result = await request.get<unknown>(path, { params })
  return parseApiResponse(result.data, check, result.status).data
}
export function member(value: unknown): value is Member {
  return (
    isObject(value) &&
    typeof value.id === 'string' &&
    typeof value.memberNo === 'string' &&
    /^SW[0-9A-F]{16}$/.test(value.memberNo) &&
    typeof value.username === 'string' &&
    typeof value.nickname === 'string' &&
    (value.status === 0 || value.status === 1) &&
    typeof value.statusDesc === 'string' &&
    Number.isSafeInteger(value.orderCount) &&
    Number.isSafeInteger(value.paidAmount)
  )
}
export function pageCheck<T>(check: (value: unknown) => value is T) {
  return (value: unknown): value is TradePage<T> =>
    isObject(value) &&
    Array.isArray(value.records) &&
    value.records.every(check) &&
    Number.isSafeInteger(value.total) &&
    Number(value.total) >= 0 &&
    Number.isSafeInteger(value.page) &&
    Number(value.page) > 0 &&
    Number.isSafeInteger(value.pageSize) &&
    Number(value.pageSize) > 0
}
export function getDashboard(days: number) {
  return getData(
    '/report/dashboard',
    { days },
    (value): value is Dashboard =>
      isObject(value) &&
      [
        'orderCount',
        'paidAmount',
        'pendingShipmentCount',
        'todayMemberCount',
        'memberCount',
        'refundAmount',
        'netPaidAmount',
      ].every((key) => Number.isSafeInteger(value[key])) &&
      typeof value.demo === 'boolean' &&
      Array.isArray(value.trend) &&
      value.trend.every(
        (item) =>
          isObject(item) &&
          typeof item.date === 'string' &&
          Number.isSafeInteger(item.orderCount) &&
          Number.isSafeInteger(item.paidAmount),
      ) &&
      Array.isArray(value.hotProducts) &&
      value.hotProducts.every(
        (item) =>
          isObject(item) &&
          typeof item.productId === 'string' &&
          typeof item.name === 'string' &&
          Number.isSafeInteger(item.quantity) &&
          Number.isSafeInteger(item.amount),
      ),
  )
}
export function getMembers(params: Record<string, unknown>) {
  return getData('/member/page', params, pageCheck(member))
}
export function getMember(id: string) {
  return getData(`/member/detail/${encodeURIComponent(id)}`, {}, member)
}
export function getMemberOrders(id: string, page: number) {
  return getData(
    `/member/orders/${encodeURIComponent(id)}`,
    { page, pageSize: 5 },
    pageCheck(
      (value): value is Order =>
        isObject(value) &&
        typeof value.id === 'string' &&
        typeof value.orderNo === 'string' &&
        typeof value.statusDesc === 'string' &&
        Number.isSafeInteger(value.payAmount),
    ),
  )
}
export async function changeMemberStatus(id: string, status: number) {
  await request.post('/member/change-status', { id, status })
}
