import { it, expect, vi } from 'vitest'
vi.mock('@/utils/request', () => ({ request: { get: vi.fn(), post: vi.fn() } }))
import { isCouponTemplate } from '@/api/coupon'
it('优惠券金额和数量必须为安全整数，状态来自定义范围', () => {
  const row = {
    id: '1',
    name: '满100减10',
    thresholdAmount: 10000,
    discountAmount: 1000,
    totalCount: 10,
    issuedCount: 1,
    startTime: '2026-12-01 00:00:00',
    endTime: '2027-01-01 00:00:00',
    status: 1,
    statusDesc: '启用',
  }
  expect(isCouponTemplate(row)).toBe(true)
  expect(isCouponTemplate({ ...row, discountAmount: 10.5 })).toBe(false)
  expect(isCouponTemplate({ ...row, issuedCount: -1 })).toBe(false)
  expect(isCouponTemplate({ ...row, status: 2 })).toBe(false)
})
