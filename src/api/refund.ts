import { request } from '@/utils/request'
import { getData, isObject, pageCheck } from './operations'
import type { RecordTimestamps } from '@/types/common'
import type { EnumOption } from './management'
export interface Refund extends RecordTimestamps {
  version: number
  id: string
  orderId: string
  orderNo: string
  memberId: string
  amount: number
  status: 'PENDING' | 'REJECTED' | 'REFUNDED'
  statusDesc: string
  reason: string
  reviewReason: string
  reviewTime: string | null
  operations: {
    id: string
    action: string
    description: string
    operatorId: string
    createTime: string
  }[]
}
export function isRefund(value: unknown): value is Refund {
  return (
    isObject(value) &&
    Number.isSafeInteger(value.version) &&
    Number(value.version) >= 0 &&
    typeof value.id === 'string' &&
    typeof value.orderId === 'string' &&
    typeof value.orderNo === 'string' &&
    typeof value.memberId === 'string' &&
    Number.isSafeInteger(value.amount) &&
    Number(value.amount) >= 0 &&
    ['PENDING', 'REJECTED', 'REFUNDED'].includes(String(value.status)) &&
    typeof value.statusDesc === 'string' &&
    typeof value.reason === 'string' &&
    typeof value.reviewReason === 'string' &&
    Array.isArray(value.operations)
  )
}
export function getRefunds(params: Record<string, unknown>) {
  return getData('/refund/page', params, pageCheck(isRefund))
}
export function getRefundOptions() {
  return getData(
    '/refund/options',
    {},
    (value): value is EnumOption[] =>
      Array.isArray(value) &&
      value.every(
        (item) => isObject(item) && typeof item.code === 'string' && typeof item.desc === 'string',
      ),
  )
}
export async function reviewRefund(
  id: string,
  version: number,
  approved: boolean,
  reviewReason: string,
) {
  await request.post('/refund/review', { id, version, approved, reviewReason })
}
