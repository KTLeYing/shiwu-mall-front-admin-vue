import { request } from '@/utils/request'
import { parseApiResponse } from '@/utils/api-response'
import type { EnumOption } from './management'
import type { RecordTimestamps } from '@/types/common'

export interface NotificationDelivery extends RecordTimestamps {
  id: string
  messageId: string
  deliveryId: string
  type: string
  typeDesc: string
  title: string
  orderId: string
  orderNo: string
  emailMasked: string
  deliveryStatus: string
  deliveryStatusDesc: string
  attempts: number
  lastError: string
  nextAttemptTime: string | null
}
export interface NotificationPage {
  records: NotificationDelivery[]
  total: number
  page: number
  pageSize: number
}
export interface NotificationOptions {
  types: EnumOption[]
  deliveryStatuses: EnumOption[]
}
function object(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
function options(value: unknown): value is EnumOption[] {
  return (
    Array.isArray(value) &&
    value.every(
      (item) => object(item) && typeof item.code === 'string' && typeof item.desc === 'string',
    )
  )
}
export async function getNotificationOptions() {
  const result = await request.get<unknown>('/notification/options')
  return parseApiResponse(
    result.data,
    (value): value is NotificationOptions =>
      object(value) && options(value.types) && options(value.deliveryStatuses),
    result.status,
  ).data
}
export async function getNotificationDeliveries(params: Record<string, unknown>) {
  const result = await request.get<unknown>('/notification/page', { params })
  return parseApiResponse(
    result.data,
    (value): value is NotificationPage =>
      object(value) &&
      Array.isArray(value.records) &&
      value.records.every(
        (item) =>
          object(item) &&
          [
            'id',
            'deliveryId',
            'typeDesc',
            'title',
            'orderNo',
            'emailMasked',
            'deliveryStatus',
            'deliveryStatusDesc',
          ].every((key) => typeof item[key] === 'string') &&
          Number.isSafeInteger(item.attempts),
      ) &&
      Number.isSafeInteger(value.total),
    result.status,
  ).data
}
export async function retryNotification(id: string) {
  await request.post('/notification/retry', { id })
}
