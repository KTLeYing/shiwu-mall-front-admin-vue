/**
 * 校验规范化后的用户名
 */
export function validUsername(value: string): boolean {
  return /^[a-z0-9._-]{4,32}$/.test(value.trim().toLowerCase())
}

/**
 * 校验密码长度并避免 BCrypt 字节截断
 */
export function validPassword(value: string): boolean {
  return value.length >= 10 && value.length <= 64 && new TextEncoder().encode(value).length <= 72
}
