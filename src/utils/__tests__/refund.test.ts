import { expect, it, vi } from 'vitest'
vi.mock('@/utils/request', () => ({ request: { get: vi.fn(), post: vi.fn() } }))
import { isRefund } from '@/api/refund'
it('退款合同必须保留独立状态、实付金额和订单归属标识', () => {
  const row = {
    version: 0,
    id: '1',
    orderId: '2',
    orderNo: 'SW2',
    memberId: '3',
    amount: 3900,
    status: 'REFUNDED',
    statusDesc: '已退款',
    reason: '不需要了',
    reviewReason: '同意',
    operations: [],
  }
  expect(isRefund(row)).toBe(true)
  expect(isRefund({ ...row, amount: -1 })).toBe(false)
  expect(isRefund({ ...row, status: 'SUCCESS' })).toBe(false)
  expect(isRefund({ ...row, orderId: 2 })).toBe(false)
})
