import { toUtcQueryTime } from '@/api/trade'
import { formatDateTime } from '@/utils/date-time'
export function validTopicPeriod(period: unknown): boolean {
  if (
    !Array.isArray(period) ||
    period.length !== 2 ||
    period.some((value) => typeof value !== 'string' || !value)
  ) {
    return false
  }
  const start = toUtcQueryTime(period[0]),
    end = toUtcQueryTime(period[1])
  return (
    !!start &&
    !!end &&
    start < end &&
    formatDateTime(start) === period[0] &&
    formatDateTime(end) === period[1]
  )
}
export function validTopicProducts(ids: unknown): boolean {
  return (
    Array.isArray(ids) &&
    ids.length >= 1 &&
    ids.length <= 50 &&
    new Set(ids).size === ids.length &&
    ids.every((id) => typeof id === 'string' && /^[1-9]\d{0,18}$/.test(id))
  )
}
export function moveTopicProduct(ids: string[], index: number, delta: number): string[] {
  const target = index + delta,
    result = [...ids]
  if (index < 0 || index >= ids.length || target < 0 || target >= ids.length) {
    return result
  }
  const item = result.splice(index, 1)[0]
  if (item) {
    result.splice(target, 0, item)
  }
  return result
}
