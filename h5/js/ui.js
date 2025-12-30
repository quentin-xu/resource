/** 视图基础：自动转义模板、图标、弹层、通用组件 */
import * as R from './rules.js'

class Html { constructor(s) { this.s = s } toString() { return this.s } }
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const out = v => (v == null || v === false || v === true ? '' : Array.isArray(v) ? v.map(out).join('') : v instanceof Html ? v.s : esc(v))
/** 插值默认转义；只有 html`` 的结果会原样输出 */
export const html = (s, ...v) => new Html(s.reduce((a, x, i) => a + out(v[i - 1]) + x))

const P = {
  home: '<path d="M3 11 12 4l9 7M5 10v10h14V10M10 20v-6h4v6"/>',
  link: '<path d="M10 14a4 4 0 0 0 6 .4l3-3a4 4 0 0 0-5.7-5.7L12 7M14 10a4 4 0 0 0-6-.4l-3 3a4 4 0 0 0 5.7 5.7L12 17"/>',
  flag: '<path d="M5 21V4h13l-3 5 3 5H5"/>',
  me: '<path d="m8 3h8l5 9-5 9H8l-5-9z"/><circle cx="12" cy="12" r="3"/>',
  pin: '<path d="M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4"/>',
  share: '<path d="M14 5l7 6-7 6v-4c-6 0-9 2-11 6 0-7 4-10 11-10z"/>',
  search: '<circle cx="11" cy="11" r="6"/><path d="m16 16 5 5"/>',
  back: '<path d="m15 5-7 7 7 7"/>', right: '<path d="m9 5 7 7-7 7"/>', down: '<path d="m6 9 6 6 6-6"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>', plus: '<path d="M12 5v14M5 12h14"/>', check: '<path d="m5 12 5 5 9-10"/>',
  star: '<path d="m12 3 2.7 5.8 6.3.8-4.6 4.3 1.2 6.2L12 17l-5.6 3.1 1.2-6.2L3 9.6l6.3-.8z"/>',
  chat: '<path d="M4 5h16v11h-9l-5 4v-4H4zM8 10.500h.01M12 10.500h.01M16 10.500h.01"/>',
  image: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 17 5-5 4 4 3-3 4 4"/><circle cx="16" cy="9" r="1.500"/>',
  play: '<circle cx="12" cy="12" r="9"/><path d="m10 8 6 4-6 4z"/>',
  thumb: '<path d="M7 11v9H4v-9zM7 11l4-8c2 0 3 1 2.500 3L13 9h6c1 0 2 1 1.700 2l-1.700 7c-.2 1-1 2-2 2H7"/>',
  warn: '<path d="M12 3 2 20h20zM12 10v4M12 17h.01"/>', bell: '<path d="M6 17V10a6 6 0 0 1 12 0v7l2 1H4zM10 21h4"/>',
}
export const icon = (n, cls = '') => new Html(`<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`)

/** 场地/商品插画：没有实拍图时的占位，替换为真实图片时改这里 */
const ART = {
  park: '<circle cx="78" cy="22" r="9" fill="#FFD978"/><path d="M0 66q25-24 50-8t50-12v54H0z" fill="#8CCB9B"/><path d="M0 80q30-16 58-6t42-6v32H0z" fill="#3B9C54"/><path d="M22 70V44M22 58l-7-6M22 54l7-6" stroke="#6B4F2E" stroke-width="3"/><circle cx="22" cy="38" r="13" fill="#2F8547"/>',
  ball: '<circle cx="50" cy="50" r="29" fill="#ECA435"/><path d="M21 50h58M50 21v58M29 30q18 20 0 40M71 30q-18 20 0 40" fill="none" stroke="#6B3F0A" stroke-width="2.500"/>',
  rope: '<path d="M26 26q-14 58 24 54t24-54" fill="none" stroke="#DA74A4" stroke-width="4"/><path d="M26 14v18M74 14v18" stroke="#3B9C54" stroke-width="8" stroke-linecap="round"/>',
  bottle: '<rect x="37" y="28" width="26" height="54" rx="7" fill="#5BA7E8"/><rect x="42" y="16" width="16" height="12" rx="3" fill="#2B5F8F"/><path d="M37 48h26v14H37z" fill="#fff" opacity=".7"/>',
  cone: '<path d="M44 20h12l16 54H28z" fill="#ECA435"/><path d="M39 40h22l4 14H35z" fill="#fff"/><rect x="20" y="74" width="60" height="8" rx="3" fill="#B97716"/>',
  run: '<path d="M0 70h100v30H0z" fill="#D9774E"/><path d="M0 80h100M0 90h100" stroke="#fff" stroke-width="1.500"/><circle cx="56" cy="22" r="7" fill="#333"/><path d="M52 32 42 50l12 8-4 14M44 48 30 58M52 34l12 8 8-4M50 34l-12 2-4 8" fill="none" stroke="#333" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>',
  stage: '<path d="M0 0h100v12H0z" fill="#B04A7B"/><path d="M0 12h20q0 40-20 60zM100 12H80q0 40 20 60z" fill="#DA74A4"/><path d="M0 80h100v20H0z" fill="#C99A5B"/><circle cx="50" cy="48" r="16" fill="#FFD978"/><path d="M44 45h.1M56 45h.1M42 52q8 8 16 0" stroke="#333" stroke-width="3" stroke-linecap="round" fill="none"/>',
}
const artOf = p => (ART[p] ? p : /戏剧/.test(p) ? 'stage' : /跳绳/.test(p) ? 'rope' : /田径|跑/.test(p) ? 'run' : /篮球/.test(p) ? 'ball' : 'park')
export const art = (kind, cls = '') => new Html(`<svg class="art ${cls}" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="100" height="100" fill="#DDF0F6"/>${ART[artOf(kind)]}</svg>`)

const TONES = ['#F6D9A8', '#BFE3C8', '#F3CBDD', '#C9DDF3', '#E3D3F0']
export const avatar = (name, cls = '', img = '') => /^https:\/\//.test(img)
  ? html`<img class="avatar ${cls}" src="${img}" alt="">`
  : html`<span class="avatar ${cls}" style="background:${TONES[[...name].reduce((n, c) => n + c.codePointAt(0), 0) % TONES.length]}">${[...name][0]}</span>`

export const stars = n => html`<span class="stars" aria-label="${n} 分">${[1, 2, 3, 4, 5].map(i => icon('star', i <= Math.round(n) ? 'on' : ''))}</span>`
export const empty = (t, btn) => html`<div class="empty">${icon('image')}<p>${t}</p>${btn}</div>`
export const cd = (label, t) => html`<span class="cd">${label}<b data-cd="${t}">${R.countdown(t - Date.now())}</b></span>`
export const seg = (items, cur, act) => html`<div class="seg">${items.map(([v, t]) => html`<button class="${v === cur ? 'on' : ''}" data-act="${act}" data-v="${v}">${t}</button>`)}</div>`
export const row = (k, v, attrs = '') => html`<div class="row"><span>${k}</span><div>${v}</div></div>`
export const km = m => (m < 1000 ? `距您${m}m` : `距您${(m / 1000).toFixed(1)}公里`)
export const field = (label, name, value = '', o = {}) => html`<label class="field"><span>${label}</span><input name="${name}" value="${value}" type="${o.type || 'text'}" placeholder="${o.ph || '请输入'}" maxlength="${o.max || 60}" inputmode="${o.mode || 'text'}" ${o.maxDate ? html`max="${o.maxDate}"` : ''} autocomplete="off"></label>`
export const radios = (label, name, list, cur) => html`<div class="field"><span>${label}</span><div class="radios">${list.map(v => html`<label><input type="radio" name="${name}" value="${v}" ${v === cur ? html`checked` : ''}>${v}</label>`)}</div></div>`
export const formData = el => Object.fromEntries(new FormData(el))

/** 月历：marks 为有安排的日期集合，closed 为关闭的日期集合 */
export function calendar({ month, selected, marks = new Set(), closed = new Set() }) {
  const [y, m] = month.split('-').map(Number)
  const lead = new Date(y, m - 1, 1).getDay()
  const total = new Date(y, m, 0).getDate()
  const days = Array.from({ length: total }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`)
  return html`<div class="cal"><div class="cal-h"><button data-act="month" data-v="-1" aria-label="上个月">${icon('back')}</button><b>${y}年${m}月</b><button data-act="month" data-v="1" aria-label="下个月">${icon('right')}</button></div>
  <div class="cal-g">${R.WEEK.map(w => html`<i>${w}</i>`)}${Array.from({ length: lead }, () => html`<i></i>`)}${days.map((d, i) => html`<button data-act="day" data-v="${d}" class="${[d === selected && 'on', marks.has(d) && 'mark', closed.has(d) && 'closed', d === R.ymd(Date.now()) && 'today'].filter(Boolean).join(' ')}">${i + 1}</button>`)}</div></div>`
}
export function shiftMonth(month, n) { const [y, m] = month.split('-').map(Number); return R.ymd(new Date(y, m - 1 + n, 1)).slice(0, 7) }

/* ---------- 弹层 ---------- */
const layer = () => document.getElementById('layer')
export function toast(msg) {
  const t = document.getElementById('toast')
  t.textContent = msg; t.classList.add('on')
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2400)
}
let onClose
export function closeLayer(v) { const f = onClose; onClose = null; layer().innerHTML = ''; document.body.classList.remove('lock'); if (f) f(v) }

/** 底部弹层；render() 返回内容，actions 处理弹层内的 data-act；返回 Promise，值为 close(v) 的 v */
export function sheet(title, render, actions = {}, kind = 'sheet') {
  closeLayer()
  return new Promise(resolve => {
    onClose = resolve
    const el = document.createElement('div')
    el.className = 'mask ' + kind
    const paint = () => {
      const old = el.querySelector('.panel-b'); const top = old ? old.scrollTop : 0
      const sx = [...el.querySelectorAll('[data-keep]')].map(x => x.scrollLeft)
      el.innerHTML = html`<div class="panel" role="dialog" aria-modal="true" aria-label="${title}"><div class="panel-h"><b>${title}</b>${kind === 'sheet' ? html`<button data-act="_close" aria-label="关闭">${icon('close')}</button>` : ''}</div><div class="panel-b">${render()}</div></div>`.s
      el.querySelector('.panel-b').scrollTop = top
      el.querySelectorAll('[data-keep]').forEach((x, i) => { x.scrollLeft = sx[i] || 0 })
    }
    el.addEventListener('click', async e => {
      if (e.target === el && kind === 'sheet') return closeLayer()
      const b = e.target.closest('[data-act]')
      if (!b) return
      if (b.dataset.act === '_close') return closeLayer()
      const f = actions[b.dataset.act]
      if (!f) return
      try { await f({ v: b.dataset.v, el, close: closeLayer, paint }) } catch (err) { toast(err.message) }
    })
    paint()
    layer().append(el)
    document.body.classList.add('lock')
  })
}
export const confirmBox = (title, body, ok = '确定', cancel = '取消') => sheet(title, () => html`<div class="dialog-t">${body}</div><div class="btns">${cancel ? html`<button class="btn ghost" data-act="_close">${cancel}</button>` : ''}<button class="btn" data-act="ok">${ok}</button></div>`, { ok: ({ close }) => close(true) }, 'dialog')
export const promptBox = (title, attrs, ok = '确定') => sheet(title, () => html`<div class="dialog-t"><input class="input" id="pi" value="${attrs.value || ''}" placeholder="${attrs.ph || ''}" inputmode="${attrs.mode || 'text'}" maxlength="${attrs.max || 60}"></div><div class="btns"><button class="btn ghost" data-act="_close">取消</button><button class="btn" data-act="ok">${ok}</button></div>`, { ok: ({ close, el }) => close(el.querySelector('#pi').value.trim()) }, 'dialog')
/** 单选弹层，options: [[值, 文案, 说明]] */
export const pick = (title, options, cur) => sheet(title, () => html`<div class="opts">${options.map(([v, t, d], i) => html`<button data-act="pick" data-v="${i}" class="${String(v) === String(cur) ? 'on' : ''}"><span>${t}</span>${d ? html`<small>${d}</small>` : ''}</button>`)}</div>`, { pick: ({ v, close }) => close({ v: options[+v][0] }) })

export async function copy(text) {
  try { await navigator.clipboard.writeText(text) } catch {
    const t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;opacity:0'
    document.body.append(t); t.select(); const ok = document.execCommand('copy'); t.remove()
    if (!ok) return toast('复制失败，请手动复制')
  }
  toast('已复制')
}
