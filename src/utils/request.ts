import axios from 'axios'
import { ApiError } from './api-response'
import { createSessionClient } from './session-client'

export const session = createSessionClient('/api/admin')
export const request = session.request

/**
 * 将业务异常和网络异常转换为页面可展示的提示
 */
export function getRequestErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    const fields = error.fieldErrors.map((field) => `${field.field}: ${field.message}`).join('；')
    const message = fields ? `${error.message}：${fields}` : error.message
    return message
  }

  if (axios.isAxiosError(error)) {
    if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
      return '请求超时，请稍后重试。'
    }

    if (!error.response) {
      return '网络连接失败，请检查网络后重试。'
    }

    const status = error.response.status

    switch (status) {
      case 401:
        return '登录已失效，请重新登录。'
      case 403:
        return '暂无权限执行此操作。'
      case 404:
        return '暂时无法找到所需内容。'
      default:
        if (status >= 500) {
          return '服务暂不可用，请稍后重试。'
        }

        return '请求未能完成，请检查填写的信息后重试。'
    }
  }

  if (error instanceof Error) {
    return error.message
  }

  return '请求失败，请稍后重试。'
}
