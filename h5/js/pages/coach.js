/** 教练列表、教练详情、教练申请 */
import { api, refresh } from '../router.js'
import { html, icon, avatar, stars, seg, empty, promptBox, toast, sheet, pick, art, field, radios, formData } from '../ui.js'
import { share } from '../parts.js'
import * as R from '../rules.js'

let q = {}
async function listPage({ paint }) {
  let list = await api('coaches', q)
  const meta = await api('meta')
  const reload = async () => { list = await api('coaches', q); paint() }
  const mode = () => (q.followed ? 'follow' : q.project ? 'project' : q.age ? 'age' : q.sort === 'hours' ? 'hours' : 'all')
  return {
    title: '教练团队',
    view: () => html`<form class="search">${icon('search')}<input id="kw" type="search" value="${q.kw || ''}" placeholder="教练名字 / 项目类别" aria-label="搜索教练"><button type="button" class="org" data-act="search" data-submit>搜索</button></form>
    ${seg([['follow', '我的关注'], ['all', '全部'], ['project', q.project || '按擅长项'], ['age', q.age ? q.age + '岁' : '按适龄'], ['hours', '按课时']], mode(), 'seg')}
    ${list.length ? list.map(c => html`<a class="media" href="#/coach/${c.id}">${avatar(c.name, 'lg')}<div class="grow"><h3>${c.name} <small class="muted">助教：${c.assistant}</small></h3><span>${stars(c.score)} ${c.score.toFixed(1)}分</span><span class="muted">擅长：${c.tags.join('、')}</span><span class="muted">适合 ${c.ages.join('-')}岁 · 累计 ${c.hours} 课时 · ${c.reviews.length} 条评价</span></div></a>`) : empty('没有找到教练')}`,
    actions: {
      search: () => { q.kw = document.getElementById('kw').value; return reload() },
      async seg({ v }) {
        const kw = q.kw
        if (v === 'project') { const r = await pick('擅长项', meta.projects.map(p => [p, p]), q.project); if (!r) return; q = { kw, project: r.v } }
        else if (v === 'age') { const r = await pick('孩子年龄', Array.from({ length: 16 }, (_, i) => [i + 3, `${i + 3} 岁`]), q.age); if (!r) return; q = { kw, age: r.v } }
        else q = { kw, ...(v === 'follow' ? { followed: true } : v === 'hours' ? { sort: 'hours' } : {}) }
        await reload()
      },
    },
  }
}

async function detailPage({ params, paint }) {
  const c = await api('coach', params)
  let day = R.ymd(R.addDays(Date.now(), 1))
  const me = { title: `推荐教练：${c.name}`, desc: `擅长${c.tags.join('、')}，${c.score.toFixed(1)}分`, path: `/coach/${c.id}` }
  const media = name => () => sheet(name, () => html`<div class="goods">${c.tags.slice(0, 2).map(t => html`<div>${art(t)}<p class="muted">${t}</p></div>`)}</div><p class="note">教练尚未上传${name.slice(2)}，以上为示意图。</p>`)
  return {
    title: '教练详情', share: me,
    view: () => {
      const l = c.classes.filter(x => R.ymd(x.start) === day)
      return html`<section class="card"><div class="cls-m">${avatar(c.name, 'lg')}<div class="grow"><h3 style="font-size:18px;color:var(--ink)">${c.name} <small>${c.sex}</small></h3><div>${stars(c.score)} ${c.score.toFixed(1)}分</div><div>助教：${c.assistant} · 累计 ${c.hours} 课时</div></div></div></section>
      <section class="card"><h2>详细介绍</h2><div class="row"><span>毕业院校</span><div>${c.school}</div></div><div class="row"><span>专业</span><div>${c.major}</div></div><div class="row"><span>擅长</span><div>${c.tags.join('、')}，${c.ages.join('-')}岁</div></div><p>${c.intro}</p></section>
      <section class="card"><h2>荣誉或证书</h2>${c.certs.map(([n, s]) => html`<div class="row"><span>${n}</span><div class="${s === '待审核' ? 'org' : 'grn'}">${s}</div></div>`)}</section>
      <section class="card"><div class="tools"><button data-act="photo">${icon('image')}往期照片</button><button data-act="video">${icon('play')}往期视频</button><button data-act="follow" class="${c.followed ? 'on' : ''}">${icon('star')}${c.followed ? '已关注' : '关注'}</button><button data-act="recommend" class="${c.recommended ? 'on' : ''}">${icon('thumb')}推荐</button><button data-act="complain">${icon('warn')}投诉</button></div>${c.taught ? '' : html`<p class="muted" style="margin-top:8px">上过该教练的课后可推荐或投诉</p>`}</section>
      <h2 class="sec">可约时间</h2><div class="scroll days">${Array.from({ length: 14 }, (_, i) => { const t = R.addDays(Date.now(), i); const d = R.ymd(t); return html`<button data-act="day" data-v="${d}" class="${d === day ? 'on' : ''}">${i ? R.weekday(t) : '今天'}<br>${d.slice(5)}</button>` })}</div>
      <div class="list">${l.map(x => html`<a href="#/class/${x.id}"><div class="grow">${R.hm(x.start)}-${R.hm(x.end)} ${x.project}<br><small class="muted">${x.venue.name} · 剩余 ${x.left} 位</small></div><b class="${x.status === 'recruiting' ? 'grn' : 'muted'}">${x.status === 'recruiting' ? '参与拼团' : '已满'}</b></a>`)}<a href="#/book/create?coach=${c.id}&name=${encodeURIComponent(c.name)}&date=${day}"><div class="grow">其他时间</div><b class="grn">发起拼团</b></a></div>
      <section class="card"><h2>评价记录 ${c.reviews.length} 条</h2>${c.reviews.length ? c.reviews.map(r => html`<div style="padding:10px 0;border-top:1px solid var(--line)"><div class="line">${avatar(r.name)}<span class="grow">${r.name}</span>${stars(r.stars)}</div><p class="prose">${r.text}</p></div>`) : html`<p class="muted">暂无评价</p>`}</section>`
    },
    bar: () => html`<button class="btn ghost" data-act="share">分享教练</button><a class="btn" href="#/book/create?coach=${c.id}&name=${encodeURIComponent(c.name)}&date=${day}">预约教练</a>`,
    actions: {
      day: ({ v }) => { day = v; paint() }, share: () => share(me), photo: media('往期照片'), video: media('往期视频'),
      async follow() { await api('follow', { id: c.id, on: !c.followed }); refresh() },
      async recommend() { await api('recommend', { id: c.id }); toast('感谢推荐'); refresh() },
      async complain() {
        if (!c.taught) return toast('上过该教练的课后才能投诉')
        const t = await promptBox('投诉教练', { ph: '请描述遇到的问题', max: 200 }, '提交')
        if (t !== undefined) { await api('complain', { id: c.id, text: t }); toast('已提交，客服会尽快联系您') }
      },
    },
  }
}

async function applyPage() {
  const a = await api('application')
  if (a && a.status === 'submitted') return { title: '申请成为教练', view: () => empty(html`提交成功，等待审核<br>提交时间 ${R.ymd(a.t)}`, html`<a class="btn" href="#/">返回首页</a>`) }
  const v = a || {}
  const area = (name, ph) => html`<textarea name="${name}" maxlength="500" placeholder="${ph}">${v[name] || ''}</textarea>`
  const save = submit => async () => {
    const d = formData(document.getElementById('f'))
    const files = document.getElementById('photos').files
    await api('saveApplication', { ...d, photos: [...files].map(f => f.name).join('、') || v.photos || '', submit })
    toast(submit ? '提交成功，等待审核' : '保存成功，可继续编辑')
    if (submit) refresh()
  }
  return {
    title: '申请成为教练',
    view: () => html`<form id="f"><section class="card"><h2>填写资料（必填）</h2>${field('花名（系统展示）', 'alias', v.alias)}${field('姓名', 'name', v.name)}${radios('性别', 'sex', ['男', '女'], v.sex)}${field('出生日期', 'birthday', v.birthday, { type: 'date', maxDate: R.ymd(Date.now()) })}${field('联系电话', 'phone', v.phone, { mode: 'tel', max: 11 })}${field('所在城市', 'city', v.city)}<p style="padding:10px 0">相关经验</p>${area('experience', '请填写相关经验')}</section>
    <section class="card"><h2>教育背景</h2>${field('毕业院校（最高）', 'school', v.school)}<p style="padding:10px 0">荣誉奖章</p>${area('honor', '请填写相关荣誉成绩')}<label style="display:block;padding:12px 0">学历学位或奖章照片<input type="file" id="photos" accept="image/*" multiple style="display:block;margin-top:8px;max-width:100%"></label>${v.photos ? html`<p class="muted">已选：${v.photos}</p>` : ''}</section>
    <section class="card"><h2>证件信息（必填）</h2>${field('真实姓名', 'realName', v.realName)}${field('证件号码', 'idNo', '', { max: 18, ph: '请输入身份证号' })}</section><div class="note">正式教练的证件用于购买保险。保存草稿时不会保存证件号码。</div></form>`,
    bar: () => html`<button class="btn ghost" data-act="save">保存</button><button class="btn" data-act="submit">提交申请</button>`,
    actions: { save: save(false), submit: save(true) },
  }
}

export default { '/coaches': listPage, '/coach/:id': detailPage, '/coach-apply': applyPage }
