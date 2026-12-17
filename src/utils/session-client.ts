import axios, { type InternalAxiosRequestConfig } from 'axios'
import { ApiError, isApiResponse, parseApiResponse } from './api-response'

/**
 * 定义当前端会话中的 CSRF 数据
 */
interface CsrfData {
  token: string
  headerName: string
}

/**
 * 标记请求发出时的会话版本，避免迟到响应清理新身份
 */
interface SessionRequest extends InternalAxiosRequestConfig {
  sessionGeneration?: number
}

/**
 * 校验服务端返回的 CSRF 数据
 */
function isCsrfData(value: unknown): value is CsrfData {
  return (
    typeof value === 'object' &&
    value !== null &&
    'token' in value &&
    typeof value.token === 'string' &&
    value.token.length > 0 &&
    'headerName' in value &&
    typeof value.headerName === 'string' &&
    /^X-[A-Za-z0-9-]+$/.test(value.headerName)
  )
}

/**
 * 创建仅属于当前端的请求实例和 CSRF 内存状态
 */
export function createSessionClient(baseURL: string) {
  const request = axios.create({
    baseURL,
    timeout: 10_000,
    headers: { Accept: 'application/json' },
  })
  let csrf: CsrfData | null = null
  let pending: Promise<CsrfData> | null = null
  let csrfGeneration = 0
  let identityGeneration = 0
  let unauthorizedHandler: (() => void) | undefined

  /**
   * 清除当前 Token 并使尚未完成的旧获取结果失效
   */
  function clearCsrf() {
    csrfGeneration += 1
    csrf = null
    pending = null
  }

  /**
   * 清除身份相关请求版本，避免旧响应影响新会话
   */
  function clearSession() {
    identityGeneration += 1
    clearCsrf()
  }

  /**
   * 合并并发 CSRF 获取请求，不在普通 GET 请求中创建会话
   */
  function ensureCsrf(): Promise<CsrfData> {
    if (csrf) {
      return Promise.resolve(csrf)
    }
    if (pending) {
      return pending
    }
    const startedGeneration = csrfGeneration
    pending = (async () => {
      try {
        const response = await request.get<unknown>('/auth/csrf')
        const data = parseApiResponse(response.data, isCsrfData, response.status).data
        if (startedGeneration !== csrfGeneration) {
          return ensureCsrf()
        }
        csrf = data
        return data
      } finally {
        if (startedGeneration === csrfGeneration) {
          pending = null
        }
      }
    })()
    return pending
  }

  /**
   * 登录状态变化后重新获取当前会话的 Token
   */
  async function refreshCsrf() {
    clearSession()
    return ensureCsrf()
  }

  /**
   * 统一安全错误，不自动重放写请求
   */
  function normalizeFailure(error: unknown, requestGeneration?: number): unknown {
    let failure = error
    const sentGeneration =
      requestGeneration ??
      (axios.isAxiosError(error)
        ? (error.config as SessionRequest | undefined)?.sessionGeneration
        : undefined)
    const current = sentGeneration === undefined || sentGeneration === identityGeneration
    if (
      axios.isAxiosError(error) &&
      isApiResponse(error.response?.data) &&
      error.response.data.code !== 0
    ) {
      failure = new ApiError(error.response.data, error.response.status)
    }
    if (
      current &&
      ((failure instanceof ApiError && failure.code === 10002) ||
        (axios.isAxiosError(error) && error.response?.status === 401))
    ) {
      clearSession()
      unauthorizedHandler?.()
    } else if (current && failure instanceof ApiError && failure.code === 10010) {
      clearCsrf()
    }
    return failure
  }

  request.interceptors.request.use(async (config) => {
    if (
      config.baseURL !== baseURL ||
      !config.url?.startsWith('/') ||
      config.url.startsWith('//') ||
      config.url.includes('\\')
    ) {
      throw new Error('请求地址必须属于当前应用的接口')
    }
    if (!['get', 'head', 'options'].includes((config.method ?? 'get').toLowerCase())) {
      const token = await ensureCsrf()
      config.headers.set(token.headerName, token.token)
    }
    ;(config as SessionRequest).sessionGeneration = identityGeneration
    return config
  })

  request.interceptors.response.use(
    (response) => {
      if (!isApiResponse(response.data)) {
        throw new Error('接口响应格式不符合约定，请检查后端服务')
      }
      if (response.data.code !== 0) {
        throw normalizeFailure(
          new ApiError(response.data, response.status),
          (response.config as SessionRequest).sessionGeneration,
        )
      }
      return response
    },
    (error: unknown) => Promise.reject(normalizeFailure(error)),
  )

  return {
    request,
    ensureCsrf,
    clearCsrf,
    clearSession,
    refreshCsrf,
    /**
     * 设置当前端身份失效时的清理入口
     */
    setUnauthorizedHandler(handler: () => void) {
      unauthorizedHandler = handler
    },
  }
}
