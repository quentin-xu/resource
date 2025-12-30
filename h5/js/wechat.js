/** 微信适配：目前只做环境识别与降级，公众号能力后续接入 */
export const inWechat = /MicroMessenger/i.test(navigator.userAgent) && !/wxwork/i.test(navigator.userAgent)
export const shareUrl = path => `${location.origin}${location.pathname}#${path}`
export async function setShare() {}

export const canOAuth = false
export function oauth() {}
export async function wechatProfile() { return null }

export function locate() {
  if (!navigator.geolocation) return Promise.reject(new Error('当前浏览器不支持定位'))
  return new Promise((ok, no) => navigator.geolocation.getCurrentPosition(
    p => ok({ lat: p.coords.latitude, lng: p.coords.longitude }),
    () => no(new Error('定位失败，请检查定位权限')), { timeout: 8000 }))
}

export async function openMap(v) {
  location.href = `https://uri.amap.com/marker?position=${v.lng},${v.lat}&name=${encodeURIComponent(v.name)}&coordinate=gaode`
}
