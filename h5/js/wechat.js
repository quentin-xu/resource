/** 微信适配：环境识别、网页授权、JSSDK 分享/定位/地图；非微信环境自动降级 */
import config from './config.js'

export const inWechat = /MicroMessenger/i.test(navigator.userAgent) && !/wxwork/i.test(navigator.userAgent)
const on = inWechat && config.wechat.enabled
const endpoint = q => `${config.wechat.endpoint}?${new URLSearchParams(q)}`
let ready // Promise<wx | null>

function loadScript(src) {
  return new Promise((ok, no) => {
    const s = document.createElement('script')
    s.src = src; s.onload = ok; s.onerror = () => no(new Error('JSSDK 加载失败'))
    document.head.append(s)
  })
}

/** 初始化失败返回 null，页面功能不受影响。签名用的是首次进入的 URL（不含 #），hash 路由切换无需重签 */
export function initWechat() {
  if (!on) return Promise.resolve(null)
  return ready || (ready = (async () => {
    const url = location.href.split('#')[0]
    const [cfg] = await Promise.all([
      fetch(endpoint({ a: 'jsconfig', url })).then(r => r.json()),
      loadScript('https://res.wx.qq.com/open/js/jweixin-1.6.0.js'),
    ])
    if (cfg.code !== 0) throw new Error(cfg.msg)
    const wx = window.wx
    await new Promise((ok, no) => {
      wx.config({ debug: false, ...cfg.data, jsApiList: ['updateAppMessageShareData', 'updateTimelineShareData', 'getLocation', 'openLocation'] })
      wx.ready(ok)
      wx.error(e => no(new Error(e.errMsg)))
    })
    return wx
  })().catch(e => { console.warn('[wechat]', e.message); return null }))
}

/** 分享链接用 ?r= 承载路由：部分客户端会丢弃 # 之后的内容 */
export const shareUrl = path => `${location.origin}${location.pathname}?r=${encodeURIComponent(path)}`

export async function setShare({ title, desc, path }) {
  const wx = await initWechat()
  if (!wx) return
  const link = shareUrl(path)
  const imgUrl = new URL('img/logo.png', location.origin + location.pathname).href
  wx.updateAppMessageShareData({ title, desc, link, imgUrl })
  wx.updateTimelineShareData({ title: `${title} ${desc}`, link, imgUrl })
}

export const canOAuth = on
export function oauth(path) { location.href = endpoint({ a: 'oauth', r: path }) }
export async function wechatProfile() {
  const r = await fetch(endpoint({ a: 'me' }), { credentials: 'same-origin' }).then(x => x.json())
  return r.code === 0 ? r.data : null
}

/** 返回 GCJ-02 坐标；浏览器定位为 WGS-84，仅作近似距离使用 */
export async function locate() {
  const wx = await initWechat()
  if (wx) return new Promise((ok, no) => wx.getLocation({ type: 'gcj02', success: r => ok({ lat: +r.latitude, lng: +r.longitude }), cancel: () => no(new Error('已取消定位')), fail: () => no(new Error('定位失败，请检查微信定位权限')) }))
  if (!navigator.geolocation) throw new Error('当前浏览器不支持定位')
  return new Promise((ok, no) => navigator.geolocation.getCurrentPosition(
    p => ok({ lat: p.coords.latitude, lng: p.coords.longitude }),
    () => no(new Error('定位失败，请检查定位权限')), { timeout: 8000 }))
}

export async function openMap(v) {
  const wx = await initWechat()
  if (wx) return wx.openLocation({ latitude: v.lat, longitude: v.lng, name: v.name, address: v.city + v.district, scale: 16 })
  location.href = `https://uri.amap.com/marker?position=${v.lng},${v.lat}&name=${encodeURIComponent(v.name)}&coordinate=gaode`
}
