import type { ApiFieldError, ApiResponse } from '@/types/api'

/**
 * 判断数据是否为普通对象
 */
function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * 校验统一响应结构及 Java int 范围内的整数错误码
 */
export function isApiResponse(value: unknown): value is ApiResponse<unknown> {
  return (
    isObject(value) &&
    typeof value.code === 'number' &&
    Number.isInteger(value.code) &&
    value.code >= -2_147_483_648 &&
    value.code <= 2_147_483_647 &&
    typeof value.message === 'string' &&
    value.message.trim().length > 0 &&
    'data' in value &&
    typeof value.requestId === 'string' &&
    value.requestId.trim().length > 0
  )
}

/**
 * 保留后端业务错误码、请求编号及字段错误
 */
export class ApiError extends Error {
  readonly code: number
  readonly requestId: string
  readonly status: number | undefined
  readonly fieldErrors: ApiFieldError[]

  /**
   * 从失败响应创建前端业务异常
   */
  constructor(response: ApiResponse<unknown>, status?: number) {
    super(response.message)
    this.name = 'ApiError'
    this.code = response.code
    this.requestId = response.requestId
    this.status = status
    const data = response.data
    this.fieldErrors =
      isObject(data) && Array.isArray(data.errors)
        ? data.errors.filter(
            (item): item is ApiFieldError =>
              isObject(item) && typeof item.field === 'string' && typeof item.message === 'string',
          )
        : []
  }
}

/**
 * 校验响应协议与业务数据，仅接受 code 为 0 的成功响应
 */
export function parseApiResponse<T>(
  value: unknown,
  isData: (data: unknown) => data is T,
  status?: number,
): ApiResponse<T> {
  if (!isApiResponse(value)) {
    throw new Error('接口响应格式不符合约定：应包含 code、message、data 和 requestId。')
  }
  if (value.code !== 0) {
    throw new ApiError(value, status)
  }
  if (!isData(value.data)) {
    throw new Error('接口响应数据格式不符合约定，请检查 data 中的业务字段。')
  }
  return { code: value.code, message: value.message, data: value.data, requestId: value.requestId }
}
