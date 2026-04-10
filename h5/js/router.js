/** Hash 路由 + 页面生命周期 */
import { api } from './api.js'
import { html, icon, toast, closeLayer, empty } from './ui.js'
import { inWechat, setShare } from './wechat.js'
import config from './config.js'
import { countdown as countdownText } from './rules.js'

const routes = []
export function register(map) {
  for (const [p, load] of Object.entries(map)) routes.push({ re: new RegExp('^' + p.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '$'), load })
}

const app = document.getElementById('app')
let page = null
let token = 0
let depth = 0 // 站内跳转次数，用于判断能否后退

export const path = () => location.hash.slice(1) || '/'
export function go(to, replace) {
  if (to === path()) return refresh()
  if (replace) location.replace('#' + to)
  else { depth++; location.hash = to }
}
export function back() { if (depth > 0) { depth--; history.back() } else go('/', true) }
export const toLogin = () => go('/login?back=' + encodeURIComponent(path()), true)

const TABS = [['/', 'home', '首页'], ['/book/join', 'link', '约课'], ['/mall', 'flag', '商城'], ['/mine', 'me', '我的']]

function paint() {
  const top = window.scrollY
  const keep = [...app.querySelectorAll('.scroll,.seg')].map(x => x.scrollLeft)
  const bar = page.bar && page.bar()
  app.className = page.tab ? 'has-tab' : bar ? 'has-bar' : ''
  app.innerHTML = html`${page.tab && !page.nav ? '' : html`<header class="nav">${page.tab ? '' : html`<button data-act="_back" aria-label="返回">${icon('back')}</button>`}${page.title}</header>`}
  <main>${page.view()}</main>
  ${bar ? html`<div class="bar">${bar}</div>` : ''}
  ${page.tab ? html`<nav class="tabbar">${TABS.map(([to, i, t]) => html`<a href="#${to}" class="${page.tab === t ? 'on' : ''}">${icon(i)}${t}</a>`)}</nav>` : html`<a class="homebtn" href="#/" aria-label="回到首页">${icon('home')}</a>`}`.s
  app.querySelectorAll('.scroll,.seg').forEach((x, i) => { x.scrollLeft = keep[i] || 0 })
  window.scrollTo(0, top)
  if (page.mounted) page.mounted(app)
}

async function load(scrollTop) {
  const my = ++token
  const [pathname, qs] = path().split('?')
  let hit, params
  for (const r of routes) { const m = r.re.exec(pathname); if (m) { hit = r; params = { ...m.groups }; break } }
  if (!hit) return go('/', true)
  const ctx = { params, query: Object.fromEntries(new URLSearchParams(qs)), paint: () => { if (my === token) paint() } }
  try {
    const p = await hit.load(ctx)
    if (my !== token || !p) return
    page = p
  } catch (e) {
    if (my !== token) return
    if (e.code === 'UNAUTHORIZED') return toLogin()
    page = { title: '提示', view: () => empty(e.message, html`<button class="btn" data-act="_retry">重试</button>`), actions: { _retry: refresh } }
    if (!e.code) console.error(e)
  }
  paint()
  if (scrollTop) window.scrollTo(0, 0)
  document.title = page.title || config.brand
  const share = page.share || { title: `${config.brand} ${config.slogan}`, desc: '在家门口，和小伙伴一起拼班上体育课', path: '/' }
  setShare(share)
}
export const refresh = () => load(false)

async function run(name, arg) {
  const f = name === '_back' ? back : page && page.actions && page.actions[name]
  if (!f) return
  try { await f(arg) } catch (e) {
    if (e.code === 'UNAUTHORIZED') return toLogin()
    if (!e.code) console.error(e)
    toast(e.message || '操作失败')
  }
}
/** 点击期间锁定同一按钮，防止重复提交 */
const busy = new Set()
app.addEventListener('click', async e => {
  const el = e.target.closest('[data-act]')
  if (!el || el.disabled) return
  const key = el.dataset.act + '|' + (el.dataset.v || '')
  if (busy.has(key)) return
  busy.add(key)
  try { await run(el.dataset.act, { v: el.dataset.v, el }) } finally { busy.delete(key) }
})
app.addEventListener('submit', e => { e.preventDefault(); const b = e.target.querySelector('[data-submit]'); if (b) b.click() })
for (const type of ['input', 'change']) app.addEventListener(type, e => { if (page && page[type]) page[type](e.target) })

setInterval(() => {
  let expired = false
  document.querySelectorAll('[data-cd]').forEach(el => {
    const left = +el.dataset.cd - Date.now()
    if (left <= 0) { if (!el.dataset.done) { el.dataset.done = 1; expired = left > -3000 } }
    el.textContent = countdownText(left)
  })
  if (expired && !document.querySelector('.mask')) refresh()
}, 1000)

export function start() {
  // 分享链接 ?r=/class/118 → #/class/118。只改 hash，保持 JSSDK 签名所用 URL 不变
  const r = new URLSearchParams(location.search).get('r')
  if (!location.hash && r && /^\/[^/\\]/.test(r)) location.replace('#' + r)
  if (inWechat) document.documentElement.classList.add('wx')
  addEventListener('hashchange', () => { closeLayer(); load(true) })
  load(true)
}
export { api }
