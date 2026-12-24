import { request } from '@/utils/request'
import { getData, isObject, pageCheck } from './operations'
import type { RecordTimestamps } from '@/types/common'
export interface CouponTemplate extends RecordTimestamps {
  id: string
  name: string
  thresholdAmount: number
  discountAmount: number
  totalCount: number
  issuedCount: number
  startTime: string
  endTime: string
  status: number
  statusDesc: string
  version: number
}
export interface CouponInput {
  name: string
  thresholdAmount: number
  discountAmount: number
  totalCount: number
  startTime: string
  endTime: string
}
export function isCouponTemplate(value: unknown): value is CouponTemplate {
  return (
    isObject(value) &&
    typeof value.id === 'string' &&
    typeof value.name === 'string' &&
    ['thresholdAmount', 'discountAmount', 'totalCount', 'issuedCount'].every(
      (key) => Number.isSafeInteger(value[key]) && Number(value[key]) >= 0,
    ) &&
    typeof value.startTime === 'string' &&
    typeof value.endTime === 'string' &&
    (value.status === 0 || value.status === 1) &&
    typeof value.statusDesc === 'string'
  )
}
export function getCoupons(params: Record<string, unknown>) {
  return getData('/coupon/page', params, pageCheck(isCouponTemplate))
}
export async function createCoupon(input: CouponInput) {
  await request.post('/coupon/save', input)
}
export async function changeCouponStatus(id: string, status: number) {
  await request.post('/coupon/change-status', { id, status })
}
export async function grantCoupon(templateId: string, memberId: string) {
  await request.post('/coupon/grant', { templateId, memberId })
}
