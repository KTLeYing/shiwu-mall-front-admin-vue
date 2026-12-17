/**
 * 只接受已登记的站内返回地址，防止开放跳转
 */
export function resolveReturnPath(
  value: unknown,
  allowedPaths: readonly string[],
  fallback: string,
): string {
  if (
    typeof value !== 'string' ||
    !value.startsWith('/') ||
    value.startsWith('//') ||
    value.includes('\\')
  ) {
    return fallback
  }
  try {
    const decoded = decodeURIComponent(value)
    if (decoded.startsWith('//') || decoded.includes('\\') || /[\u0000-\u001f]/.test(decoded)) {
      return fallback
    }
    const target = new URL(value, 'https://shiwu.invalid')
    if (target.origin !== 'https://shiwu.invalid' || !allowedPaths.includes(target.pathname)) {
      return fallback
    }
    return `${target.pathname}${target.search}${target.hash}`
  } catch {
    return fallback
  }
}
