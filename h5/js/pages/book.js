/** 约课：加入拼班 / 发起拼班 / 我的拼班 / 历史记录，及详情、确认、评价、学员 */
import { api, go, back, refresh } from '../router.js'
import { html, icon, art, avatar, cd, km, seg, empty, sheet, pick, confirmBox, toast, calendar, shiftMonth, field, radios, formData } from '../ui.js'
import { topBar, changePlace, share, classShare, classCard, myStatus, moneyLine, openMap, STATUS } from '../parts.js'
import * as R from '../rules.js'

const TABS = [['join', '加入拼班']]
const tabs = cur => html`<div class="tabs">${TABS.map(([k, t]) => html`<a href="#/book/${k}" class="${k === cur ? 'on' : ''}">${t}</a>`)}</div>`

/* ---------- 跨页保留的草稿（去添加学员再回来时不丢失） ---------- */
const blank = () => ({ venueId: null, project: '', size: '', ages: null, date: '', time: '', coachId: null, coachName: '', fixed: false, studentIds: [] })
let draft = blank()
let filter = {}
let order = null // 待确认的订单

/* ---------- 我的拼班操作 ---------- */
async function cancelClass(c) {
  const q = c.order.cancel
  if (!q.ok) return toast(q.reason)
  const text = q.penalty ? `已截止拼班，取消将扣除违约金 ¥${q.penalty}，退回 ¥${q.refund}。` : `预付款 ¥${q.refund} 将全部退回会员卡余额。`
  if (!await confirmBox('取消拼班', text, '确认取消', '再想想')) return
  await api('cancelOrder', { id: c.order.id })
  toast('已取消'); refresh()
}
async function toggleFixed(c) {
  const on = !c.order.fixed
  const lock = R.fixedLock(c.order.prepay, c.order.studentIds.length)
  const text = on ? `固定班有固定教学体系，教练基本固定。将从余额中锁定 ¥${lock}（后续 ${R.RULES.fixedLessons - 1} 次课），锁定部分不能用于其他拼班，可随时取消。` : '取消固定后，锁定的余额会立即释放。'
  if (!await confirmBox(on ? '申请固定' : '取消固定', text)) return
  await api('setFixed', { id: c.order.id, fixed: on })
  toast(on ? '已设为固定' : '已取消固定'); refresh()
}
function mineButtons(c) {
  const s = myStatus(c)
  const act = (name, text, cls = 'btn sm') => html`<button class="${cls}" data-act="${name}" data-v="${c.id}">${text}</button>`
  if (s === 'recruiting') return html`${act('cancel', '取消', 'lk')}${act('invite', '邀请拼班')}`
  if (s === 'waiting') return html`${c.order.cancel.ok ? act('cancel', '取消', 'lk') : ''}${c.order.fixed ? act('fixed', '取消固定', 'lk') : ''}<a class="btn sm ghost" href="#/class/${c.id}">查看</a>`
  if (s === 'finished') return html`${c.order.reviewed ? html`<span class="lk">已评价</span>` : html`<a class="lk grn" href="#/review/${c.order.id}">评价教练</a>`}${act('fixed', c.order.fixed ? '取消固定' : '申请固定')}`
  return html`<a class="lk" href="#/class/${c.id}">详情</a>`
}
const mineActions = get => ({
  place: changePlace,
  cancel: ({ v }) => cancelClass(get(v)), fixed: ({ v }) => toggleFixed(get(v)), invite: ({ v }) => share(classShare(get(v))),
})

/* ---------- 加入拼班 ---------- */
async function joinPage({ query, paint }) {
  if (query.project) filter = { project: query.project }
  if (query.coach) filter = { coachId: +query.coach, coachName: query.name }
  const [top, meta] = await Promise.all([topBar(), api('meta')])
  let list = await api('classes', filter)
  const reload = async () => { list = await api('classes', filter); paint() }
  const chip = (k, label, on, val) => html`<button class="chip ${on ? 'on' : ''}" data-act="${k}">${on ? val : label}${icon('down')}</button>`
  const choose = (title, key, options) => async () => {
    const r = await pick(title, [['', '不限'], ...options], filter[key] ?? '')
    if (r) { filter[key] = r.v || undefined; await reload() }
  }
  let timer
  const page = {
    tab: '约课', title: '约课',
    view: () => html`${top}${tabs('join')}
    <div class="search">${icon('search')}<input id="kw" type="search" value="${filter.kw || ''}" placeholder="输入关键词查看附近班级" aria-label="搜索班级"></div>
    <div class="scroll">${chip('region', '区域位置', filter.district || filter.city, filter.district || filter.city)}${chip('age', '年龄', filter.age, filter.age + '岁')}${chip('project', '课程名称', filter.project, filter.project)}${chip('date', '上课时间', filter.date, (filter.date || '').slice(5))}${chip('left', '余位', filter.left, `≥${filter.left}位`)}${chip('size', '班课人数', filter.size, filter.size + '人')}${chip('coach', '教练花名', filter.coachId, filter.coachName)}</div>
    <div id="results">${results()}</div>`,
    input(el) {
      if (el.id !== 'kw') return
      filter.kw = el.value
      clearTimeout(timer)
      timer = setTimeout(reload, 250)
    },
    actions: {
      place: changePlace,
      reset: () => { filter = {}; return reload() },
      async region() {
        let city = filter.city || Object.keys(meta.regions)[0]
        const r = await sheet('区域位置', () => html`<div class="two"><div>${Object.keys(meta.regions).map(c => html`<button data-act="city" data-v="${c}" class="${c === city ? 'on' : ''}">${c}</button>`)}</div><div><button data-act="ok" data-v="">全部</button>${meta.regions[city].map(d => html`<button data-act="ok" data-v="${d}" class="${d === filter.district ? 'on' : ''}">${d}</button>`)}</div></div><div class="btns"><button class="btn ghost" data-act="clear">不限区域</button></div>`,
          { city: ({ v, paint: p }) => { city = v; p() }, ok: ({ v, close }) => close({ city, district: v }), clear: ({ close }) => close({}) })
        if (r) { filter.city = r.city; filter.district = r.district || undefined; await reload() }
      },
      age: choose('学生年龄', 'age', Array.from({ length: 16 }, (_, i) => [i + 3, `${i + 3} 岁`])),
      project: choose('课程名称', 'project', meta.projects.map(p => [p, p])),
      date: choose('上课时间', 'date', Array.from({ length: 14 }, (_, i) => { const t = R.addDays(Date.now(), i); return [R.ymd(t), `${R.md(t)} ${R.weekday(t)}`] })),
      left: choose('剩余位置', 'left', [1, 2, 3, 4].map(n => [n, `至少 ${n} 位`])),
      size: choose('班课人数', 'size', meta.sizes.map(s => [s.id, `${s.id}人 ${s.name}`])),
      async coach() {
        const cs = await api('coaches')
        const r = await pick('教练花名', [['', '不限'], ...cs.map(c => [c.id, c.name, `${c.score.toFixed(1)}分`])], filter.coachId ?? '')
        if (r) { filter.coachId = r.v || undefined; filter.coachName = r.v ? cs.find(c => c.id === r.v).name : ''; await reload() }
      },
    },
  }
  function results() {
    if (!list.length) return empty('没有符合条件的班级', html`<button class="btn ghost" data-act="reset">清除筛选</button>`)
    return html`${list.map(c => classCard(c, c.order && c.order.status === 'active' ? html`<a class="btn sm ghost" href="#/class/${c.id}">已加入</a>` : c.status === 'recruiting' ? html`<a class="lk" href="#/class/${c.id}">详情</a><a class="btn sm" href="#/join/${c.id}">加入拼班</a>` : html`<button class="btn sm" disabled>结束拼班</button>`))}<p class="muted" style="text-align:center;padding:12px">没有更多了</p>`
  }
  return page
}

/* ---------- 拼班详情 ---------- */
async function detailPage({ params }) {
  const c = await api('classDetail', params)
  const s = myStatus(c)
  const joined = c.order && c.order.status === 'active'
  const spots = c.status === 'recruiting' ? c.left : 0
  return {
    title: `拼班 ${c.id}`, share: classShare(c),
    view: () => html`<section class="card"><div class="line"><b>${c.project}</b><span class="grow muted">拼班号 ${c.id}</span><button data-act="share">${icon('share')} 分享</button></div><div class="photos">${art('park')}${art(c.project)}${art('park')}</div></section>
    <section class="card"><h2>上课地点</h2><button class="line" data-act="map" style="width:100%;text-align:left">${icon('pin')}<span class="grow">${c.venue.city}${c.venue.district} ${c.venue.name}</span><span class="org muted">${km(c.venue.distance)} ›</span></button><h2 style="margin-top:8px">上课时间</h2><div class="line"><span class="grow">${R.span(c)}</span></div>
    <div>${c.status === 'recruiting' ? cd('拼班倒计时', c.closeAt) : c.status === 'waiting' ? cd('上课倒计时', c.start) : ''}</div></section>
    <section class="card"><h2>班课基本详情</h2><div class="row"><span>课程</span><div>${c.project}</div></div><div class="row"><span>学员年龄</span><div>${c.ages.join('-')}岁</div></div><div class="row"><span>人数</span><div>${c.size}人 ${c.sizeName}</div></div><div class="row"><span>教练</span><div>${c.coach ? html`<a class="org" href="#/coach/${c.coach.id}">${c.coach.name} ›</a>${c.coachAccepted ? '' : '（待确认）'}` : '由平台推荐'}</div></div><div class="row"><span>场地费</span><div>${c.venue.fee ? `约 ¥${c.venue.fee}，由家长平摊` : '免费'}</div></div>${joined ? html`<div class="row"><span>设为固定</span><div>${c.order.fixed ? '是' : '否'} <button class="org" data-act="fixed" style="padding:6px">更改</button></div></div>` : ''}</section>
    <section class="card"><div class="line"><b>拼班实时状态</b><span class="tag o">${STATUS[s]}</span></div>${s === 'cancelled' ? html`<p class="red">${c.cancelReason || '您已退出该班'}</p>` : ''}<p class="muted" style="margin-bottom:10px">已加入 ${c.joined} 位${spots ? `，剩余 ${spots} 位` : ''}${c.status === 'recruiting' && c.joined < c.min ? `，还差 ${c.min - c.joined} 位成班` : ''}</p>
    <div class="mem">${c.members.map(m => html`<div>${avatar(m.name)}${m.name}</div>`)}${Array.from({ length: spots }, () => html`<div><span class="add">${icon('plus')}</span>待加入</div>`)}</div></section>
    <section class="card"><h2>费用</h2><p>${moneyLine(c)}</p>${s === 'cancelled' || s === 'finished' ? '' : html`<p class="muted">按当前人数预估每人 ¥${c.current}。预付按最少人数收取，结课后按实际人数多退。</p>`}${joined ? html`<p class="muted">学员：${c.order.students.join('、')}</p>` : ''}</section>
    ${joined && c.order.cancel.ok ? html`<button class="btn block ghost" data-act="cancel">取消拼班</button>` : ''}`,
    bar: () => (c.status === 'recruiting' ? (joined ? html`<button class="btn" data-act="share">邀请加入</button>` : html`<button class="btn ghost" data-act="share">邀请拼团</button><a class="btn" href="#/join/${c.id}">立即加入</a>`)
      : s === 'finished' && c.order && !c.order.reviewed ? html`<a class="btn" href="#/review/${c.order.id}">评价教练</a>` : html`<a class="btn ghost" href="#/book/join">查看其他班级</a>`),
    actions: { share: () => share(classShare(c)), map: () => openMap(c.venue), cancel: () => cancelClass(c), fixed: () => toggleFixed(c) },
  }
}

export default {
  '/book': () => { go('/book/join', true) },
  '/book/join': joinPage,
  '/class/:id': detailPage,
}
