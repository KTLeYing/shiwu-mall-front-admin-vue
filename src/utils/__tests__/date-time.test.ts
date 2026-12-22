import { describe, expect, it } from 'vitest'
import { formatDateTime, formatTableTime } from '../date-time'

describe('列表时间展示', () => {
  it('将数据库 UTC 时间统一显示为北京时间，去掉小数秒', () => {
    expect(formatDateTime('2026-12-16 09:08:07')).toBe('2026-12-16 17:08:07')
    expect(formatDateTime('2026-12-16T09:08:07.123456')).toBe('2026-12-16 17:08:07')
    expect(formatTableTime({}, {}, '2026-12-16 09:08:07.0')).toBe('2026-12-16 17:08:07')
  })

  it('正确处理跨天和跨年的时间，不受操作系统时区影响', () => {
    expect(formatDateTime('2026-12-31 16:00:00')).toBe('2027-01-01 00:00:00')
    expect(formatDateTime('2026-12-16 23:59:59')).toBe('2026-12-17 07:59:59')
  })

  it('历史空值和无效值显示占位符，避免渲染异常或虚构日期', () => {
    for (const value of [null, undefined, '', '  ', 'invalid', '2026-13-16 09:08:07', 0, {}]) {
      expect(formatDateTime(value)).toBe('—')
    }
  })
})
