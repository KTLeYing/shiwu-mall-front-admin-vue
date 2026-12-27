import { expect, it, vi } from 'vitest'
vi.mock('@/utils/request', () => ({ request: { get: vi.fn(), post: vi.fn() } }))
import { isReview } from '@/api/review'
it('后台评价拒绝未知状态和缺失版本，避免旧数据覆盖后台操作', () => {
  const row = {
    id: '1',
    orderId: '2',
    orderItemId: '3',
    productId: '4',
    productName: '棉麻方巾',
    skuName: '米白',
    nickname: '会员',
    rating: 5,
    content: '舒适',
    status: 'VISIBLE',
    statusDesc: '已展示',
    reply: '',
    replyTime: null,
    version: 0,
    createTime: '2026-12-16 01:00:00',
    updateTime: '2026-12-16 01:00:00',
  }
  expect(isReview(row)).toBe(true)
  expect(isReview({ ...row, status: 'DELETED' })).toBe(false)
  expect(isReview({ ...row, version: undefined })).toBe(false)
  expect(isReview({ ...row, version: -1 })).toBe(false)
  expect(isReview({ ...row, rating: 0 })).toBe(false)
})
