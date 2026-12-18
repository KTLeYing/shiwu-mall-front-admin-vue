import { describe, expect, it } from 'vitest'
import { ApiError } from '@/utils/api-response'
import { getRequestErrorMessage } from '@/utils/request'

describe('页面错误提示', () => {
  it('只向用户展示业务提示，异常对象保留请求编号', () => {
    const error = new ApiError({
      code: 30000,
      message: '账号或密码错误',
      data: null,
      requestId: 'private-request-reference',
    })
    expect(getRequestErrorMessage(error)).toBe('账号或密码错误')
    expect(error.requestId).toBe('private-request-reference')
  })

  it('保留字段校验提示并隐藏追踪信息', () => {
    const error = new ApiError({
      code: 10000,
      message: '请求参数校验失败',
      data: { errors: [{ field: 'username', message: '用户名不能为空' }] },
      requestId: 'validation-reference',
    })
    expect(getRequestErrorMessage(error)).toContain('用户名不能为空')
    expect(getRequestErrorMessage(error)).not.toContain('validation-reference')
    expect(getRequestErrorMessage(error)).not.toContain('请求编号')
  })
})
