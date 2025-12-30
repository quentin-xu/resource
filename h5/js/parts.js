/** 多个页面共用的业务组件 */
import { api, go, refresh } from './router.js'
import { html, icon, art, cd, km, sheet, toast, copy } from './ui.js'
import { inWechat, shareUrl, locate, openMap } from './wechat.js'
import * as R from './rules.js'
import config from './config.js'

export { openMap }

export async function topBar() {
  const { place } = await api('session')
  return html`<div class="top"><button class="place" data-act="place">${icon('pin')}<span>${place.name}</span><em>${icon('edit')} 切换地域</em></button><h1>${config.brand} ${config.slogan}</h1></div>`
}

/** 切换地域：自动定位或选择一个区/场地作为距离计算的基准 */
export async function changePlace() {
  const { venues } = await api('meta')
  await sheet('切换地域', () => html`<div class="opts"><button data-act="gps"><span class="org">${icon('pin')} 使用当前位置</span></button><button data-act="set" data-v="-1"><span>长宁路1436号</span><small>默认</small></button>${venues.map((v, i) => html`<button data-act="set" data-v="${i}"><span>${v.name}附近</span><small>${v.city} ${v.district}</small></button>`)}</div>`, {
    async gps({ close }) { toast('正在定位…'); const p = await locate(); await api('setPlace', { ...p, name: '当前位置' }); close() },
    async set({ v, close }) { await api('setPlace', +v < 0 ? { name: '长宁路1436号', city: '上海', lat: 31.2205, lng: 121.4128 } : { ...venues[v], name: venues[v].name + '附近' }); close() },
  })
  refresh()
}

/** 分享：微信内引导右上角菜单；浏览器用系统分享或复制链接 */
export async function share({ title, desc, path }) {
  const url = shareUrl(path)
  if (inWechat) sheet('分享', () => html`<p>点击右上角「···」<br>发送给朋友或分享到朋友圈</p>`, {}, 'sheet guide')
  else if (navigator.share) { try { await navigator.share({ title, text: desc, url }) } catch { return } } else await copy(`${title} ${desc} ${url}`)
  const { points } = await api('shared')
  if (points) toast(`今日首次分享，积分 +${points}`)
}
export const classShare = c => ({ title: `【${c.project}】邀你一起拼班`, desc: `${R.span(c)} ${c.venue.name}，还剩 ${c.left} 个名额`, path: `/class/${c.id}` })

export const STATUS = { recruiting: '拼班中', waiting: '待上课', ongoing: '上课中', finished: '已结课', cancelled: '已取消' }
/** 对当前用户而言的状态：自己退出后，即使班级仍在进行也显示已取消 */
export const myStatus = c => (c.order && c.order.status === 'cancelled' ? 'cancelled' : c.status)

export function moneyLine(c) {
  const o = c.order
  if (!o) return html`预付 ¥${c.prepay}/人 · 满员低至 ¥${c.best}`
  if (o.status === 'active') return html`预付 ¥${o.paid} · 结课后按实际人数多退`
  return html`预付 ¥${o.paid} · 实付 ¥${o.paid - o.refund} · <span class="red">已退 ¥${o.refund}</span>`
}

export function classCard(c, buttons) {
  const s = myStatus(c)
  const showLeft = s === 'recruiting'
  return html`<article class="cls"><a class="cls-m" href="#/class/${c.id}">${art(c.project)}<div class="grow"><h3>${c.project}<small>${km(c.venue.distance)}</small></h3>
  <div>拼班号 ${c.id} · ${c.ages.join('-')}岁 · ${c.size}人${c.sizeName}</div><div>${R.span(c)}</div>
  <div>${c.venue.district} ${c.venue.name} · ${c.venue.fee ? `场地费约¥${c.venue.fee}` : '场地免费'}</div>
  <div>${moneyLine(c)}</div>
  <div>${showLeft ? html`剩余位置 <b class="grn">${c.left}</b> 位` : html`实拼人数 <b class="grn">${c.joined}</b> 位`}${c.order && c.order.fixed ? html` <span class="tag o">固定</span>` : ''}</div></div></a>
  <div class="cls-f"><div class="grow">${s === 'recruiting' ? cd('拼班倒计时', c.closeAt) : s === 'waiting' ? cd('上课倒计时', c.start) : s === 'cancelled' ? html`<span class="red">${c.order && c.order.status === 'cancelled' && c.status !== 'cancelled' ? '用户取消' : c.cancelReason}</span>` : html`<span>${STATUS[s]}</span>`}</div>${buttons}</div></article>`
}

export function contactSheet() {
  const s = config.service
  sheet('联系客服', () => html`<div class="dialog-t"><p>我是 ${config.brand} 客服 ${s.name}，课程与保险问题都可以找我。</p><div class="row"><span>客服微信</span><div><b>${s.wechat}</b></div></div></div><div class="btns"><button class="btn" data-act="copy">复制微信号</button>${s.phone ? html`<a class="btn ghost" href="tel:${s.phone}">拨打电话</a>` : ''}</div>`, { copy: ({ close }) => { copy(s.wechat); close() } })
}
export { go }
