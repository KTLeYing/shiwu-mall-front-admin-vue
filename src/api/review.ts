import { request } from '@/utils/request'
import { getData, isObject, pageCheck } from './operations'
import type { EnumOption } from './management'
import type { RecordTimestamps } from '@/types/common'
export interface Review extends RecordTimestamps {
  id: string
  orderId: string
  orderItemId: string
  productId: string
  productName: string
  skuName: string
  nickname: string
  rating: number
  content: string
  status: 'VISIBLE' | 'HIDDEN'
  statusDesc: string
  reply: string
  replyTime: string | null
  version: number
}
export function isReview(value: unknown): value is Review {
  return (
    isObject(value) &&
    typeof value.id === 'string' &&
    typeof value.orderId === 'string' &&
    typeof value.orderItemId === 'string' &&
    typeof value.productName === 'string' &&
    typeof value.skuName === 'string' &&
    typeof value.nickname === 'string' &&
    typeof value.content === 'string' &&
    Number.isInteger(value.rating) &&
    Number(value.rating) >= 1 &&
    Number(value.rating) <= 5 &&
    ['VISIBLE', 'HIDDEN'].includes(String(value.status)) &&
    typeof value.statusDesc === 'string' &&
    typeof value.reply === 'string' &&
    Number.isInteger(value.version) &&
    Number(value.version) >= 0
  )
}
export function getReviews(params: Record<string, unknown>) {
  return getData('/review/page', params, pageCheck(isReview))
}
export function getReviewOptions() {
  return getData(
    '/review/options',
    {},
    (value): value is EnumOption[] =>
      Array.isArray(value) &&
      value.every(
        (item) => isObject(item) && typeof item.code === 'string' && typeof item.desc === 'string',
      ),
  )
}
export async function moderateReview(id: string, version: number, status: string, reason: string) {
  await request.post('/review/moderate', { id, version, status, reason })
}
export async function replyReview(id: string, version: number, reply: string) {
  await request.post('/review/reply', { id, version, reply })
}
