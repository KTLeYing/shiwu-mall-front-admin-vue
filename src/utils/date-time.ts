const displayFormatter = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
})

/**
 * 接口无时区时间按数据库 UTC 解析，统一显示北京时间，不受浏览器时区影响
 */
export function formatDateTime(value: unknown): string {
  if (typeof value !== 'string') {
    return '—'
  }
  const matched = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})(?:\.\d+)?$/.exec(value.trim())
  if (!matched) {
    return '—'
  }
  const date = new Date(`${matched[1]}T${matched[2]}Z`)
  if (Number.isNaN(date.getTime())) {
    return '—'
  }
  const parts = Object.fromEntries(
    displayFormatter.formatToParts(date).map(({ type, value }) => [type, value]),
  )
  return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}:${parts.second}`
}

/**
 * 统一格式化表格时间单元格
 */
export function formatTableTime(_row: unknown, _column: unknown, value: unknown): string {
  return formatDateTime(value)
}
