/** 统一数据入口：页面只调用 api(name, params)，不关心数据来自演示后端还是真实接口 */
import config from './config.js'
import { createMock, ApiError } from './mock.js'

const memory = {}
const fallback = { getItem: k => memory[k] ?? null, setItem: (k, v) => { memory[k] = v } }
function storage() {
  try { localStorage.setItem('_t', '1'); localStorage.removeItem('_t'); return localStorage } catch { return fallback }
}

async function remote(name, params) {
  const ctl = new AbortController()
  const timer = setTimeout(() => ctl.abort(), 15000)
  try {
    const res = await fetch(`${config.apiBase}/${name}`, {
      method: 'POST', credentials: 'same-origin', signal: ctl.signal,
      headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(params || {}),
    })
    const body = await res.json()
    if (body.code !== 0) throw new ApiError(body.msg || '请求失败', body.error)
    return body.data
  } catch (e) {
    if (e instanceof ApiError) throw e
    throw new ApiError('网络异常，请稍后重试', 'NETWORK')
  } finally { clearTimeout(timer) }
}

const mock = createMock({ storage: storage() })
// 串行执行，避免并发读写互相覆盖
let queue = Promise.resolve()
const local = (name, params) => (queue = queue.catch(() => {}).then(() => mock(name, params)))

export const isDemo = config.apiMode === 'demo'
export const api = isDemo ? local : remote
