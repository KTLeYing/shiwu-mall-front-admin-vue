import { request } from '@/utils/request'
import { parseApiResponse } from '@/utils/api-response'
import type { Order, Inventory, InventoryLog, TradePage } from '@/types/trade'
import type { EnumOption } from './management'

function object(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
function order(value: unknown): value is Order {
  return (
    object(value) &&
    typeof value.id === 'string' &&
    typeof value.orderNo === 'string' &&
    typeof value.statusDesc === 'string' &&
    typeof value.memberId === 'string' &&
    typeof value.recipient === 'string' &&
    typeof value.phone === 'string' &&
    typeof value.addressText === 'string' &&
    Number.isSafeInteger(value.totalAmount) &&
    Number.isSafeInteger(value.shippingAmount) &&
    Number.isSafeInteger(value.payAmount) &&
    Array.isArray(value.items) &&
    value.items.every(
      (item) =>
        object(item) &&
        typeof item.id === 'string' &&
        typeof item.productId === 'string' &&
        typeof item.skuId === 'string' &&
        typeof item.name === 'string' &&
        typeof item.coverUrl === 'string' &&
        Number.isSafeInteger(item.price) &&
        Number.isSafeInteger(item.quantity) &&
        Number.isSafeInteger(item.amount),
    ) &&
    Array.isArray(value.operations) &&
    value.operations.every(
      (item) =>
        object(item) &&
        typeof item.id === 'string' &&
        typeof item.description === 'string' &&
        typeof item.operatorId === 'string',
    )
  )
}
function inventory(value: unknown): value is Inventory {
  return (
    object(value) &&
    typeof value.skuId === 'string' &&
    typeof value.name === 'string' &&
    Number.isSafeInteger(value.stock) &&
    Number.isSafeInteger(value.reservedStock)
  )
}
function inventoryLog(value: unknown): value is InventoryLog {
  return (
    object(value) &&
    typeof value.id === 'string' &&
    typeof value.actionDesc === 'string' &&
    Number.isSafeInteger(value.quantity)
  )
}

async function page<T>(
  path: string,
  params: Record<string, unknown>,
  validator: (value: unknown) => value is T,
): Promise<TradePage<T>> {
  const result = await request.get<unknown>(path, { params })
  return parseApiResponse(
    result.data,
    (value): value is TradePage<T> =>
      object(value) &&
      Array.isArray(value.records) &&
      value.records.every(validator) &&
      Number.isSafeInteger(value.total),
    result.status,
  ).data
}

export function getOrders(params: Record<string, unknown>) {
  return page('/order/page', params, order)
}

/**
 * 导出当前筛选范围内的订单，业务错误先由统一响应校验处理
 */
export async function exportOrders(params: Record<string, unknown>) {
  const result = await request.get<unknown>('/order/export', { params })
  return parseApiResponse(
    result.data,
    (value): value is { fileName: string; content: string } =>
      object(value) && typeof value.fileName === 'string' && typeof value.content === 'string',
    result.status,
  ).data
}
export function getInventory(params: Record<string, unknown>) {
  return page('/inventory/page', params, inventory)
}
export function getInventoryLogs(params: Record<string, unknown>) {
  return page('/inventory/log', params, inventoryLog)
}
export async function getOrder(id: string) {
  const result = await request.get<unknown>(`/order/detail/${encodeURIComponent(id)}`)
  return parseApiResponse(result.data, order, result.status).data
}
export async function getOrderOptions(): Promise<EnumOption[]> {
  const result = await request.get<unknown>('/order/options')
  return parseApiResponse(
    result.data,
    (value): value is EnumOption[] =>
      Array.isArray(value) &&
      value.every(
        (item) => object(item) && typeof item.code === 'string' && typeof item.desc === 'string',
      ),
    result.status,
  ).data
}
export async function adjustInventory(skuId: string, quantity: number, reason: string) {
  await request.post('/inventory/adjust', { skuId, quantity, reason })
}

/**
 * 按版本保存规格的库存预警配置
 */
export async function saveInventoryWarning(input: {
  skuId: string
  threshold: number
  enabled: boolean
  version: number
}) {
  await request.post('/inventory/warning/save', input)
}

export async function shipOrder(id: string, carrier: string, trackingNo: string) {
  await request.post('/order/ship', { id, carrier, trackingNo })
}

/**
 * 后台日期选择器按北京时间填写，接口筛选使用UTC
 */
export function toUtcQueryTime(value: string): string {
  const millis = Date.parse(value.replace(' ', 'T') + '+08:00')
  return Number.isFinite(millis)
    ? new Date(millis).toISOString().slice(0, 19).replace('T', ' ')
    : ''
}
