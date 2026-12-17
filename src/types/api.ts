/**
 * 定义统一接口响应，0 表示成功，非零表示失败
 */
export interface ApiResponse<T> {
  code: number
  message: string
  data: T
  requestId: string
}

/**
 * 描述后端返回的字段校验错误
 */
export interface ApiFieldError {
  field: string
  message: string
}
