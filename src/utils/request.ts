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
    return `${message}（请求编号：${error.requestId}）`
  }

  if (axios.isAxiosError(error)) {
    if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
      return '请求超时，请稍后重试。'
    }

    if (!error.response) {
      return '网络连接失败，请检查网络和开发服务是否正常。'
    }

    const status = error.response.status

    switch (status) {
      case 401:
        return '接口需要登录，请先完成登录后重试。'
      case 403:
        return '没有访问该接口的权限（HTTP 403）。'
      case 404:
        return '接口不存在（HTTP 404），请确认后端已实现对应接口且请求路径正确。'
      default:
        if (status >= 500) {
          return `服务暂不可用（HTTP ${status}），请确认后端已启动，并检查代理地址和后端日志。`
        }

        return `请求失败（HTTP ${status}），请检查请求参数后重试。`
    }
  }

  if (error instanceof Error) {
    return error.message
  }

  return '请求失败，请稍后重试。'
}
