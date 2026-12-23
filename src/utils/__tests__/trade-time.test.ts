import { describe, expect, it } from 'vitest'
import { toUtcQueryTime } from '@/api/trade'

describe('订单查询时间区间', () => {
  it('后台选择的北京时间转换为数据库UTC，跨日仍正确', () => {
    expect(toUtcQueryTime('2026-12-17 00:30:00')).toBe('2026-12-16 16:30:00')
    expect(toUtcQueryTime('invalid')).toBe('')
  })
})
