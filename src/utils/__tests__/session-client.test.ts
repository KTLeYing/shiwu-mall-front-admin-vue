import { describe, expect, it, vi } from 'vitest'
import { AxiosError, type AxiosAdapter } from 'axios'
import { createSessionClient } from '@/utils/session-client'
import { resolveReturnPath } from '@/utils/auth-navigation'

/**
 * 创建标准接口响应
 */
function envelope(data: unknown, code = 0) {
  return { code, message: code === 0 ? '成功' : '请求失败', data, requestId: 'auth-test' }
}

describe('独立会话请求层', () => {
  it('同批 CSRF 失效不会屏蔽真实的会话失效', async () => {
    const session = createSessionClient('/api/h5')
    const handler = vi.fn()
    session.setUnauthorizedHandler(handler)
    let failMe: () => void = () => {}
    let failWrite: () => void = () => {}
    let startedCount = 0
    let markStarted: () => void = () => {}
    const started = new Promise<void>((resolve) => {
      markStarted = resolve
    })
    session.request.defaults.adapter = (config) => {
      if (config.url === '/auth/csrf') {
        return Promise.resolve({
          data: envelope({ token: 'csrf', headerName: 'X-CSRF-TOKEN' }),
          status: 200,
          statusText: '',
          headers: {},
          config,
        })
      }
      return new Promise((_resolve, reject) => {
        const fail = (code: number, status: number) =>
          reject(
            new AxiosError('failed', 'ERR_BAD_RESPONSE', config, null, {
              data: envelope(null, code),
              status,
              statusText: '',
              headers: {},
              config,
            }),
          )
        if (config.url === '/auth/me') {
          failMe = () => fail(10002, 401)
        } else {
          failWrite = () => fail(10010, 403)
        }
        startedCount += 1
        if (startedCount === 2) {
          markStarted()
        }
      })
    }
    await session.ensureCsrf()
    const failedMe = expect(session.request.get('/auth/me')).rejects.toMatchObject({ code: 10002 })
    const failedWrite = expect(session.request.post('/auth/logout')).rejects.toMatchObject({
      code: 10010,
    })
    await started
    failWrite()
    await failedWrite
    failMe()
    await failedMe
    expect(handler).toHaveBeenCalledTimes(1)
  })

  it('旧会话请求迟到的 401 不清空已经更新的登录状态', async () => {
    const session = createSessionClient('/api/h5')
    const handler = vi.fn()
    session.setUnauthorizedHandler(handler)
    let failOldRequest: () => void = () => {
      throw new Error('旧请求尚未建立')
    }
    let markStarted: () => void = () => {}
    const started = new Promise<void>((resolve) => {
      markStarted = resolve
    })
    session.request.defaults.adapter = (config) => {
      if (config.url === '/auth/csrf') {
        return Promise.resolve({
          data: envelope({ token: 'new-token', headerName: 'X-CSRF-TOKEN' }),
          status: 200,
          statusText: '',
          headers: {},
          config,
        })
      }
      return new Promise((_resolve, reject) => {
        failOldRequest = () =>
          reject(
            new AxiosError('old-session', 'ERR_BAD_RESPONSE', config, null, {
              data: envelope(null, 10002),
              status: 401,
              statusText: '',
              headers: {},
              config,
            }),
          )
        markStarted()
      })
    }
    const oldRequest = session.request.get('/auth/me')
    const failed = expect(oldRequest).rejects.toMatchObject({ code: 10002 })
    await started
    await session.refreshCsrf()
    failOldRequest()
    await failed
    expect(handler).not.toHaveBeenCalled()
  })

  it('并发写请求只获取一次 CSRF 且均携带请求头', async () => {
    const session = createSessionClient('/api/h5')
    const urls: string[] = []
    const headers: unknown[] = []
    const adapter: AxiosAdapter = async (config) => {
      urls.push(config.url ?? '')
      if (config.url === '/auth/csrf') {
        return {
          data: envelope({ token: 'csrf-one', headerName: 'X-CSRF-TOKEN' }),
          status: 200,
          statusText: '',
          headers: {},
          config,
        }
      }
      headers.push(config.headers.get('X-CSRF-TOKEN'))
      return { data: envelope(null), status: 200, statusText: '', headers: {}, config }
    }
    session.request.defaults.adapter = adapter
    await Promise.all([
      session.request.post('/auth/login', {}),
      session.request.post('/auth/register', {}),
    ])
    expect(urls.filter((url) => url === '/auth/csrf')).toHaveLength(1)
    expect(headers).toEqual(['csrf-one', 'csrf-one'])
  })

  it('普通 GET 不创建 CSRF 会话，两端实例不共享 Token', async () => {
    const first = createSessionClient('/api/h5')
    const second = createSessionClient('/api/admin')
    let calls = 0
    const adapter: AxiosAdapter = async (config) => {
      if (config.url === '/auth/csrf') {
        calls += 1
      }
      return {
        data: envelope({ token: String(calls), headerName: 'X-CSRF-TOKEN' }),
        status: 200,
        statusText: '',
        headers: {},
        config,
      }
    }
    first.request.defaults.adapter = adapter
    second.request.defaults.adapter = adapter
    await first.request.get('/auth/me')
    expect(calls).toBe(0)
    await first.ensureCsrf()
    await second.ensureCsrf()
    expect(calls).toBe(2)
  })

  it('CSRF 失败不重放写请求，下次操作重新获取 Token', async () => {
    const session = createSessionClient('/api/h5')
    let csrfCalls = 0
    let writes = 0
    session.request.defaults.adapter = async (config) => {
      if (config.url === '/auth/csrf') {
        csrfCalls += 1
        return {
          data: envelope({ token: `token-${csrfCalls}`, headerName: 'X-CSRF-TOKEN' }),
          status: 200,
          statusText: '',
          headers: {},
          config,
        }
      }
      writes += 1
      const response = {
        data: envelope(null, 10010),
        status: 403,
        statusText: '',
        headers: {},
        config,
      }
      throw new AxiosError('csrf', 'ERR_BAD_RESPONSE', config, null, response)
    }
    await expect(session.request.post('/auth/login')).rejects.toMatchObject({ code: 10010 })
    expect(writes).toBe(1)
    await expect(session.request.post('/auth/login')).rejects.toMatchObject({ code: 10010 })
    expect(csrfCalls).toBe(2)
    expect(writes).toBe(2)
  })

  it('认证失败通知失效，普通无权限不清理身份', async () => {
    const session = createSessionClient('/api/h5')
    const handler = vi.fn()
    session.setUnauthorizedHandler(handler)
    let code = 10003
    session.request.defaults.adapter = async (config) => {
      const response = {
        data: envelope(null, code),
        status: code === 10002 ? 401 : 403,
        statusText: '',
        headers: {},
        config,
      }
      throw new AxiosError('failed', 'ERR_BAD_RESPONSE', config, null, response)
    }
    await expect(session.request.get('/auth/me')).rejects.toMatchObject({ code: 10003 })
    expect(handler).not.toHaveBeenCalled()
    code = 10002
    await expect(session.request.get('/auth/me')).rejects.toMatchObject({ code: 10002 })
    expect(handler).toHaveBeenCalledTimes(1)
  })
})

describe('登录返回地址', () => {
  it.each([
    'https://evil.test',
    '//evil.test',
    '/\\evil.test',
    '/%2f%2fevil.test',
    '/not-registered',
  ])('拒绝不可信返回地址 %s', (value) => {
    expect(resolveReturnPath(value, ['/', '/profile'], '/profile')).toBe('/profile')
  })

  it('保留已经登记的站内路径和查询参数', () => {
    expect(resolveReturnPath('/profile?tab=orders', ['/', '/profile'], '/')).toBe(
      '/profile?tab=orders',
    )
  })
})
