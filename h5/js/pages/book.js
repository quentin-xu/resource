/** 约课：加入拼班 / 发起拼班 / 我的拼班 / 历史记录，及详情、确认、评价、学员 */
import { api, go, back, refresh } from '../router.js'
import { html, icon, art, avatar, cd, km, seg, empty, sheet, pick, confirmBox, toast, calendar, shiftMonth, field, radios, formData } from '../ui.js'
import { topBar, changePlace, share, classShare, classCard, myStatus, moneyLine, openMap, STATUS } from '../parts.js'
import * as R from '../rules.js'

const TABS = [['join', '加入拼班'], ['create', '发起拼班'], ['mine', '我的拼班'], ['history', '历史记录']]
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
      // 只更新结果区，保持输入法焦点
      timer = setTimeout(async () => { list = await api('classes', filter); const r = document.getElementById('results'); if (r) r.innerHTML = results().s }, 250)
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
    if (!list.length) return empty('没有符合条件的班级', html`<button class="btn ghost" data-act="reset">清除筛选</button> <a class="btn" href="#/book/create">发起拼班</a>`)
    return html`${list.map(c => classCard(c, c.order && c.order.status === 'active' ? html`<a class="btn sm ghost" href="#/class/${c.id}">已加入</a>` : c.status === 'recruiting' ? html`<a class="lk" href="#/class/${c.id}">详情</a><a class="btn sm" href="#/join/${c.id}">加入拼班</a>` : html`<button class="btn sm" disabled>结束拼班</button>`))}<p class="muted" style="text-align:center;padding:12px">没有更多了</p>`
  }
  return page
}

/* ---------- 学员选择 ---------- */
const studentList = (students, d) => html`<section class="card"><div class="line"><b>上课学员</b><span class="grow muted">最多 ${R.RULES.maxStudents} 名</span><a href="#/student/new">＋ 添加学员</a></div>
${students.length ? students.map(s => html`<div class="stu"><label><input type="checkbox" name="stu" value="${s.id}" ${d.studentIds.includes(s.id) ? html`checked` : ''}>${s.nick}<span class="muted">${s.sex} · ${s.age}岁</span></label><a href="#/student/${s.id}">编辑</a><button data-act="delStudent" data-v="${s.id}">删除</button></div>`) : html`<p class="muted">还没有学员，请先添加。证件信息用于购买保险。</p>`}</section>`
const studentActions = (students, d) => ({
  async delStudent({ v }) {
    const s = students.find(x => x.id === +v)
    if (!await confirmBox('删除学员', `确定删除“${s.nick}”的信息吗？`, '删除')) return
    await api('deleteStudent', { id: s.id })
    if (d) d.studentIds = d.studentIds.filter(x => x !== s.id)
    refresh()
  },
})
const onStudent = (el, d, paint) => {
  if (el.name !== 'stu') return
  d.studentIds = el.checked ? [...d.studentIds, +el.value] : d.studentIds.filter(x => x !== +el.value)
  paint()
}
const fixedField = (d, prepay) => html`<section class="card"><div class="field"><span>申请固定</span><div class="radios"><label><input type="radio" name="fixed" value="1" ${d.fixed ? html`checked` : ''}>是</label><label><input type="radio" name="fixed" value="" ${d.fixed ? '' : html`checked`}>否</label></div></div>
<p class="muted">固定教练与时段，需余额足够支付 ${R.RULES.fixedLessons} 次课${prepay ? `（每人 ¥${prepay * R.RULES.fixedLessons}）` : ''}，可随时取消。</p></section>`

/* ---------- 发起拼班 ---------- */
async function slotSheet() {
  let date = draft.date || R.ymd(R.addDays(Date.now(), 1))
  let hour = draft.time ? draft.time.slice(0, 2) : ''
  let slots = await api('coachSlots', { id: draft.coachId, date })
  const free = h => Object.keys(slots).some(t => t.startsWith(h) && slots[t])
  const hours = Array.from({ length: 14 }, (_, i) => String(i + 7).padStart(2, '0'))
  const r = await sheet(draft.coachId ? `${draft.coachName}的上门时间` : '平台推荐教练上门时间', () => html`<div class="scroll days" data-keep>${Array.from({ length: 14 }, (_, i) => { const t = R.addDays(Date.now(), i); const d = R.ymd(t); return html`<button data-act="date" data-v="${d}" class="${d === date ? 'on' : ''}">${i ? R.weekday(t) : '今天'}<br>${d.slice(5)}</button>` })}</div>
  <div class="grid">${hours.map(h => html`<button class="chip ${h === hour ? 'on' : ''}" data-act="hour" data-v="${h}" ${free(h) ? '' : html`disabled`}>${h}:00</button>`)}</div>
  ${hour && free(hour) ? html`<p class="muted" style="padding:0 14px 6px">选择开始时间</p><div class="grid">${Object.keys(slots).filter(t => t.startsWith(hour)).map(t => html`<button class="chip" data-act="time" data-v="${t}" ${slots[t] ? '' : html`disabled`}>${t}</button>`)}</div>` : html`<p class="muted" style="padding:0 14px 20px">请选择时段，灰色表示不可约</p>`}`, {
    async date({ v, paint }) { date = v; hour = ''; slots = await api('coachSlots', { id: draft.coachId, date }); paint() },
    hour({ v, paint }) { hour = v; paint() },
    time({ v, close }) { close({ date, time: v }) },
  })
  if (!r) return
  if (R.at(r.date, r.time) - Date.now() < R.RULES.nearHours * R.HOUR) {
    await confirmBox('温馨提示', `您选择的上门时间为 ${R.md(R.at(r.date, r.time))} ${r.time}，距离现在已经很近。上课前 ${R.RULES.closeHours} 小时内取消将扣除违约金，上课前 ${R.RULES.cancelHours} 小时内不可取消。预付费按班型最少人数计算，结课后按实际人数多退。`, '我知道了', '')
  }
  Object.assign(draft, r)
}

async function createPage({ query, paint }) {
  if (query.project) draft.project = query.project
  if (query.coach) { draft.coachId = +query.coach; draft.coachName = query.name; if (query.date) draft.date = query.date }
  const [top, meta, session] = await Promise.all([topBar(), api('meta'), api('session')])
  const students = session.user ? await api('students') : []
  draft.studentIds = draft.studentIds.filter(id => students.some(s => s.id === id))
  const val = (v, ph) => html`<div class="val ${v ? 'set' : ''}">${v || ph}</div>${icon('right')}`
  const f = (act, label, v, ph) => html`<button class="field" data-act="${act}"><span>${label}</span>${val(v, ph)}</button>`
  const set = (title, key, options) => async () => { const r = await pick(title, options, draft[key]); if (r) { draft[key] = r.v; paint() } }
  return {
    tab: '约课', title: '发起拼班',
    view: () => {
      const venue = meta.venues.find(v => v.id === draft.venueId)
      const size = R.sizeOf(draft.size)
      return html`${top}${tabs('create')}<section class="card">
      ${f('venue', '开课地点', venue && `${venue.name}（${km(venue.distance)}）`, '选择开课地点')}
      ${f('project', '课程项目', draft.project, '选择课程项目')}
      ${f('size', '上课人数', size && `${size.id}人 ${size.name}`, '选择团课人数')}
      ${f('ages', '学生年龄', draft.ages && `${draft.ages.join('-')}岁`, '选择适合年龄')}
      ${f('coach', '教练', draft.coachId ? draft.coachName : '由系统推荐', '')}
      ${f('slot', '开课时间', draft.time && `${draft.date} ${R.weekday(R.at(draft.date, draft.time))} ${draft.time}`, '选择开课时间')}</section>
      ${fixedField(draft, size && R.prepayPrice(size.id))}
      ${session.user ? studentList(students, draft) : html`<div class="note">登录后可选择上课学员</div>`}
      <button class="btn block" data-act="submit">发起拼班</button>`
    },
    change(el) { if (el.name === 'fixed') draft.fixed = !!el.value; else onStudent(el, draft, paint) },
    actions: {
      place: changePlace, ...studentActions(students, draft),
      venue: set('开课地点', 'venueId', meta.venues.map(v => [v.id, v.name, `${v.district} · ${km(v.distance)} · ${v.fee ? '场地费约¥' + v.fee : '免费'}`])),
      project: set('课程项目', 'project', meta.projects.map(p => [p, p])),
      size: set('上课人数', 'size', meta.sizes.map(s => [s.id, `${s.id}人 ${s.name}`, `预付 ¥${R.prepayPrice(s.id)}/人`])),
      ages: set('学生年龄', 'ages', meta.ages.map(a => [a, `${a.join('-')}岁`])),
      async slot() { await slotSheet(); paint() },
      coach: async () => { await coachSheet(); paint() },
      submit: () => submit({ ...draft }),
    },
  }
}
async function coachSheet() {
  const list = await api('coaches', { project: draft.project || undefined })
  const r = await sheet('请选择教练', () => html`<div class="opts"><button data-act="ok" data-v="-1"><span>由平台推荐</span><small>按时间与距离匹配</small></button>${list.map((c, i) => html`<button data-act="ok" data-v="${i}" class="${c.id === draft.coachId ? 'on' : ''}">${avatar(c.name)}<span style="flex:1">${c.name}<br><small>${c.age}岁 · ${c.school} · 累计服务 ${c.hours} 课时</small></span><small>${c.score.toFixed(1)}分</small></button>`)}</div>`, { ok: ({ v, close }) => close({ c: list[+v] }) })
  if (!r) return
  draft.coachId = r.c ? r.c.id : null
  draft.coachName = r.c ? r.c.name : ''
  if (draft.time && draft.coachId && !(await api('coachSlots', { id: draft.coachId, date: draft.date }))[draft.time]) {
    draft.time = ''; toast('该教练此时段不可约，请重新选择时间')
  }
}
async function submit(q) {
  if (!q.classId) {
    for (const [k, t] of [['venueId', '开课地点'], ['project', '课程项目'], ['size', '上课人数'], ['ages', '学生年龄'], ['time', '开课时间']]) if (!q[k]) return toast('请选择' + t)
  }
  await api('quote', q)
  order = q
  go('/confirm')
}

/* ---------- 我的拼班 / 历史记录 ---------- */
async function minePage({ paint }) {
  const [top, all] = await Promise.all([topBar(), api('myClasses')])
  const live = all.filter(c => ['recruiting', 'waiting', 'ongoing'].includes(myStatus(c))).reverse()
  let cur = 'all'
  const f = { all: () => true, create: c => c.order.role === 'create', join: c => c.order.role === 'join', fixed: c => c.order.fixed }
  return {
    tab: '约课', title: '我的拼班',
    view: () => { const l = live.filter(f[cur]); return html`${top}${tabs('mine')}${seg([['all', '全部'], ['create', '我的发起'], ['join', '我的加入'], ['fixed', '我的固定']], cur, 'seg')}${l.length ? l.map(c => classCard(c, mineButtons(c))) : empty('暂无进行中的拼班', html`<a class="btn" href="#/book/join">去拼班</a>`)}` },
    actions: { ...mineActions(id => all.find(c => c.id === +id)), seg: ({ v }) => { cur = v; paint() } },
  }
}
async function historyPage({ paint, query }) {
  const [top, all] = await Promise.all([topBar(), api('myClasses')])
  let cur = query.s || 'cal'
  let day = R.ymd(Date.now())
  let month = day.slice(0, 7)
  return {
    tab: '约课', title: '历史记录',
    view: () => {
      const l = all.filter(c => (cur === 'cal' ? R.ymd(c.start) === day : myStatus(c) === cur))
      return html`${top}${tabs('history')}${seg([['cal', '日程表'], ['recruiting', '拼班中'], ['waiting', '待上课'], ['finished', '已结课'], ['cancelled', '已取消']], cur, 'seg')}
      ${cur === 'cal' ? html`${calendar({ month, selected: day, marks: new Set(all.map(c => R.ymd(c.start))) })}<p class="sec">${day}<small>${l.length ? `${l.length} 节课` : '当日没有任何安排'}</small></p>` : ''}
      ${l.length ? l.map(c => classCard(c, mineButtons(c))) : cur === 'cal' ? '' : empty('暂无记录')}`
    },
    actions: { ...mineActions(id => all.find(c => c.id === +id)), seg: ({ v }) => { cur = v; paint() }, day: ({ v }) => { day = v; paint() }, month: ({ v }) => { month = shiftMonth(month, +v); paint() } },
  }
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

/* ---------- 加入拼班（只能选学员与固定） ---------- */
let joinDraft = { studentIds: [] }
async function joinForm({ params, paint }) {
  const [c, students] = await Promise.all([api('classDetail', params), api('students')])
  if (joinDraft.classId !== c.id) joinDraft = { classId: c.id, studentIds: [], fixed: false }
  return {
    title: '加入拼班',
    view: () => html`<section class="card"><div class="row"><span>开课地点</span><div>${c.venue.name}（${km(c.venue.distance)}）</div></div><div class="row"><span>课程项目</span><div>${c.project}</div></div><div class="row"><span>上课人数</span><div>${c.size}人，剩余 ${c.left} 位</div></div><div class="row"><span>学生年龄</span><div>${c.ages.join('-')}岁</div></div><div class="row"><span>开课时间</span><div>${R.span(c)}</div></div><div class="row"><span>教练</span><div>${c.coach ? c.coach.name : '由平台推荐'}</div></div></section>
    ${fixedField(joinDraft, c.prepay)}${studentList(students, joinDraft)}`,
    bar: () => html`<div class="sum"><small>预付 ${joinDraft.studentIds.length} 人</small><b>¥${c.prepay * joinDraft.studentIds.length}</b></div><button class="btn" data-act="ok">加入拼班</button>`,
    change(el) { if (el.name === 'fixed') joinDraft.fixed = !!el.value; else onStudent(el, joinDraft, paint) },
    actions: { ...studentActions(students, joinDraft), ok: () => submit({ ...joinDraft }) },
  }
}

/* ---------- 确认订单 ---------- */
async function confirmPage({ paint }) {
  if (!order) { go('/book/join', true); return }
  let [q, meta, coupons] = await Promise.all([api('quote', order), api('meta'), api('coupons')])
  const c = order.classId ? await api('classDetail', { id: order.classId }) : null
  const start = c ? c.start : R.at(order.date, order.time)
  const venue = c ? c.venue : meta.venues.find(v => v.id === order.venueId)
  const usable = coupons.filter(x => x.status === 'claimed' && x.until >= R.ymd(Date.now()))
  let agreed = false
  const project = c ? c.project : order.project
  const short = () => q.need - q.available
  return {
    title: c ? '确认加入拼班' : '确认发起拼班',
    view: () => html`<section class="card"><div class="cls-m">${art(project)}<div class="grow"><h3 style="font-size:16px;color:var(--ink)">${project}</h3><div>${venue.name}${c ? ` · 拼班号 ${c.id}` : ''}</div><div>${R.span({ start, end: start + R.RULES.lessonMinutes * 6e4 })}</div><div>${(c ? c.ages : order.ages).join('-')}岁 · ${c ? c.size : order.size}人</div><div>${(c ? c.coach && c.coach.name : order.coachName) || '由平台推荐教练'} · ${order.fixed ? '固定' : '不固定'}</div></div></div>${venue.fee ? html`<p class="red" style="font-size:13px;margin-top:8px">上课过程中若产生场地费，需家长平摊</p>` : ''}</section>
    <section class="card"><h2>青少年运动责任保险</h2><p class="org">平台免费赠送，价值 ¥${R.RULES.insurance} × ${q.students.length}</p>${q.students.map(s => html`<div class="row"><span>被保险人</span><div>${s.nick}</div></div>`)}</section>
    <section class="card"><div class="row"><span>预付课费</span><div>¥${q.prepay} × ${q.students.length}</div></div><button class="field" data-act="coupon"><span>优惠券</span><div class="val ${q.discount ? 'set' : ''}">${q.discount ? `-¥${q.discount}` : usable.length ? `${usable.length} 张可用` : '暂无可用'}</div>${icon('right')}</button>${q.lock ? html`<div class="row"><span>固定班锁定余额</span><div>¥${q.lock}</div></div>` : ''}<div class="row"><span>会员卡可用余额</span><div class="${short() > 0 ? 'red' : ''}">¥${q.available}</div></div></section>
    <div class="note">预付费按班型最少人数收取，结课后按实际人数多退，退至会员卡余额。未成班全额退款。</div>
    <div class="agree"><label><input type="checkbox" name="agree" ${agreed ? html`checked` : ''}>同意</label><a href="#/contract/service">《上门运动课合同》</a><a href="#/contract/safety">《安全与保险须知》</a></div>`,
    bar: () => html`<div class="sum"><small>预付</small><b>¥${q.pay}</b></div>${short() > 0 ? html`<a class="btn" href="#/card?need=${short()}">余额不足，去充值</a>` : html`<button class="btn" data-act="pay">确认支付</button>`}`,
    change(el) { if (el.name === 'agree') agreed = el.checked },
    actions: {
      async coupon() {
        if (!usable.length) return toast('暂无可用优惠券')
        const r = await pick('选择优惠券', [['', '不使用'], ...usable.map(x => [x.id, `${x.name} ¥${x.amount}`, `有效期至 ${x.until}`])], order.couponId || '')
        if (r) { order.couponId = r.v || undefined; q = await api('quote', order); paint() }
      },
      async pay() {
        if (!agreed) return toast('请先阅读并同意合同与须知')
        const r = await api('placeOrder', order)
        const created = !order.classId
        order = null; draft = blank(); joinDraft = { studentIds: [] }
        go('/class/' + r.classId, true)
        toast(created ? '发起成功，快邀请小伙伴吧' : '加入成功')
      },
    },
  }
}

/* ---------- 评价 ---------- */
async function reviewPage({ params, paint }) {
  const c = (await api('myClasses')).find(x => x.order.id === +params.id)
  if (!c) throw Object.assign(new Error('订单不存在'), { code: 'NOT_FOUND' })
  let n = 0; let text = ''
  return {
    title: '课程评价',
    view: () => html`<section class="card" style="text-align:center"><h2>请给教练做个评价吧</h2><p class="muted" style="margin-bottom:12px">${c.coach ? c.coach.name : '平台教练'} · ${c.project} · ${R.md(c.start)}</p><div class="rate">${[1, 2, 3, 4, 5].map(i => html`<button data-act="star" data-v="${i}" class="${i <= n ? 'on' : ''}" aria-label="${i} 星">${icon('star')}</button>`)}</div></section>
    <section class="card"><textarea name="t" maxlength="200" placeholder="聊聊这次上课您的感受">${text}</textarea><p class="muted" style="text-align:right" id="cnt">${text.length}/200</p></section><button class="btn green block" data-act="ok">提交评价</button>`,
    input(el) { if (el.name === 't') { text = el.value; document.getElementById('cnt').textContent = `${text.length}/200` } },
    actions: { star: ({ v }) => { n = +v; paint() }, async ok() { await api('review', { id: c.order.id, stars: n, text }); toast(`感谢评价，积分 +${R.RULES.reviewPoints}`); back() } },
  }
}

/* ---------- 学员信息 ---------- */
async function studentPage({ params }) {
  const list = await api('students')
  const s = params.id === 'new' ? {} : list.find(x => x.id === +params.id)
  if (!s) throw Object.assign(new Error('学员不存在'), { code: 'NOT_FOUND' })
  return {
    title: s.id ? '编辑学生信息' : '添加学生信息',
    view: () => html`<form id="f"><section class="card"><h2>学生信息（必填）</h2>${field('宝贝昵称', 'nick', s.nick, { ph: '请输入孩子昵称', max: 12 })}${radios('宝贝性别', 'sex', ['男', '女'], s.sex)}${field('宝贝出生日期', 'birthday', s.birthday, { type: 'date', maxDate: R.ymd(Date.now()) })}</section>
    <section class="card"><h2>证件信息（必填）</h2>${field('宝贝姓名', 'realName', '', { ph: s.realName || '请输入姓名', max: 30 })}${radios('证件类型', 'certType', ['身份证', '护照', '台胞证'], s.certType || '身份证')}${field('证件号码', 'certNo', '', { ph: s.certNo || '请输入证件号码', max: 20 })}</section>
    <div class="note">正式课用户的证件用于购买保险。${s.id ? '不修改证件请留空。' : ''}</div><button type="button" class="btn block" data-act="ok" data-submit>保存</button></form>`,
    actions: { async ok() { const d = formData(document.getElementById('f')); await api('saveStudent', { ...d, id: s.id }); toast('已保存'); back() } },
  }
}

export default {
  '/book': () => { go('/book/join', true) },
  '/book/join': joinPage, '/book/create': createPage, '/book/mine': minePage, '/book/history': historyPage,
  '/class/:id': detailPage, '/join/:id': joinForm, '/confirm': confirmPage, '/review/:id': reviewPage, '/student/:id': studentPage,
}
