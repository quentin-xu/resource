/** 教练端：工作台、接单、时间管理、课程详情、学员、资料 */
import { api, refresh } from '../router.js'
import { html, icon, avatar, empty, calendar, shiftMonth, confirmBox, promptBox, toast, field, formData, stars } from '../ui.js'
import { STATUS } from '../parts.js'
import * as R from '../rules.js'

const link = (img, t, to, extra) => html`<a href="#${to}"><img src="img/icons/${img}.png" alt=""><span class="grow">${t}</span>${extra}${icon('right')}</a>`
const lesson = (c, right) => html`<div class="cls"><a href="#/work/class/${c.id}"><div class="line"><b>${c.project}</b><span class="grow muted">拼班号 ${c.id}</span><span class="tag o">${STATUS[c.status]}</span></div><p class="muted">${R.span(c)}</p><p class="muted">${c.venue.district} ${c.venue.name} · ${c.ages.join('-')}岁 · ${c.joined}/${c.max}人</p></a>${right}</div>`

export default {
  '/work': async () => {
    const d = await api('coachHome')
    return {
      title: '教练工作台',
      view: () => html`<section class="card line">${avatar(d.coach.name, 'lg')}<div class="grow"><b>${d.coach.name}</b><br>${stars(d.coach.score)} ${d.coach.score.toFixed(1)}</div><a href="#/coach/${d.coach.id}">查看主页 ›</a></section>
      <div class="list">${link('accept', '接单', '/work/jobs', d.pending ? html`<b class="red">${d.pending} 个待确认</b>` : '')}${link('time', '我的时间管理', '/work/time')}${link('record', '我的课程', '/work/classes')}${link('students', '我的学员', '/work/students')}</div>
      <div class="list">${link('card', '个人信息与提现', '/work/profile', html`<span>¥${d.balance}</span>`)}${link('bio', '我的专业简介', '/work/bio')}${link('contract', '教练合同', '/contract/coach')}</div>
      <h2 class="sec">待上课程</h2>${d.upcoming.length ? d.upcoming.map(c => lesson(c)) : empty('暂无待上课程')}<a class="btn block ghost" href="#/mine">返回我的</a>`,
    }
  },
  '/work/jobs': async () => {
    const l = await api('coachJobs')
    return {
      title: '接单',
      view: () => html`<div class="note">所有课程都需要手动确认后才会生效。</div>${l.length ? l.map(c => html`<div class="cls"><div class="line"><b>${c.project}</b><span class="grow muted">拼班号 ${c.id}</span><span class="tag o">${c.source}</span></div><p class="muted">${R.span(c)}</p><p class="muted">${c.venue.district} ${c.venue.name} · ${c.ages.join('-')}岁 · 已有 ${c.joined} 人</p><div class="cls-f"><div class="grow"></div><button class="lk" data-act="no" data-v="${c.id}">不接</button><button class="btn sm green" data-act="yes" data-v="${c.id}">确认接单</button></div></div>`) : empty('暂无待接课程')}`,
      actions: {
        async yes({ v }) { await api('coachAccept', { id: v, on: true }); toast('接单成功'); refresh() },
        async no({ v }) { if (await confirmBox('不接此单', '课程将转给其他教练，确定吗？')) { await api('coachAccept', { id: v, on: false }); refresh() } },
      },
    }
  },
  '/work/time': async ({ paint }) => {
    let { closed } = await api('coachTime')
    const own = await api('coachClasses')
    let month = R.ymd(Date.now()).slice(0, 7)
    const set = p => async () => { closed = (await api('setCoachTime', p)).closed; paint(); toast('已更新') }
    return {
      title: '我的时间管理',
      view: () => html`<div class="scroll">${[['all', '全部开放'], ['none', '全部取消'], ['weekend', '仅周末'], ['weekday', '仅周中']].map(([k, t]) => html`<button class="chip" data-act="${k}">${t}</button>`)}</div>${calendar({ month, closed: new Set(closed), marks: new Set(own.filter(c => c.end > Date.now()).map(c => R.ymd(c.start))) })}<div class="note">点击日期切换开放或关闭，可设置未来 60 天。划线为已关闭，绿点为已有课程；关闭日期不影响已接的课。</div><div class="note">累计 ${R.RULES.badReviewLimit} 次差评，将取消授课资格。</div>`,
      actions: { all: set({ mode: 'all' }), none: set({ mode: 'none' }), weekend: set({ mode: 'weekend' }), weekday: set({ mode: 'weekday' }), async day({ v }) { closed = (await api('setCoachTime', { date: v })).closed; paint() }, month: ({ v }) => { month = shiftMonth(month, +v); paint() } },
    }
  },
  '/work/classes': async () => { const l = await api('coachClasses'); return { title: '我的课程', view: () => (l.length ? l.map(c => lesson(c)) : empty('暂无课程')) } },
  '/work/class/:id': async ({ params }) => {
    const c = await api('coachClass', params)
    const n = c.notes
    const can = c.coachAccepted && c.start - Date.now() > R.RULES.cancelHours * R.HOUR
    return {
      title: '课程详情',
      view: () => html`${lesson(c)}<form id="f"><section class="card"><h2>备课</h2><textarea name="plan" maxlength="1000" placeholder="教学目标、热身、主课内容与器材">${n.plan}</textarea></section>
      <section class="card"><h2>出勤情况</h2>${c.members.length ? c.members.map((m, i) => html`<div class="stu"><label><input type="checkbox" name="p${i}" ${n.absent.includes(i) ? '' : html`checked`}>${m.name}<span class="muted">${m.sex}</span></label></div>`) : html`<p class="muted">暂无学员</p>`}<p class="muted">取消勾选表示缺勤</p></section>
      <section class="card"><h2>课堂总结</h2><textarea name="summary" maxlength="1000" placeholder="课堂表现与下次建议">${n.summary}</textarea></section></form>`,
      bar: () => html`${can ? html`<button class="btn ghost" data-act="leave">请假</button>` : ''}<button class="btn" data-act="save">保存</button>`,
      actions: {
        async save() { const d = formData(document.getElementById('f')); await api('saveCoachClass', { id: c.id, plan: d.plan, summary: d.summary, absent: c.members.map((_, i) => i).filter(i => !(`p${i}` in d)) }); toast('已保存') },
        async leave() { if (await confirmBox('请假', '课程将释放给其他教练代课，确定请假吗？')) { await api('coachLeave', { id: c.id }); toast('已请假，平台将安排代课'); location.replace('#/work') } },
      },
    }
  },
  '/work/students': async () => { const l = await api('coachStudents'); return { title: '我的学员', view: () => (l.length ? html`<div class="list">${l.map(s => html`<div>${avatar(s.name)}<div class="grow">${s.name} <small class="muted">${s.sex}</small><br><small class="muted">${s.projects.join('、')}</small></div><small>已上 ${s.done} · 待上 ${s.todo}</small></div>`)}</div>` : empty('暂无学员')) } },
  '/work/profile': async () => {
    const [d, { user }, w] = await Promise.all([api('coachHome'), api('session'), api('withdraws')])
    return {
      title: '我的个人信息',
      view: () => html`<div class="list"><div><span class="grow">花名</span>${d.coach.name}</div><div><span class="grow">电话</span>${user.phone}</div><div><span class="grow">余额</span><b>¥${d.balance}</b><button class="btn sm green" data-act="cash">提现</button></div></div><div class="note">银行卡与实名信息由客服线下核验登记。</div>${w.length ? html`<h2 class="sec">提现记录</h2><div class="list">${w.map(x => html`<div><span class="grow">${R.ymd(x.t)}</span>¥${x.amount}<span class="org">${x.status}</span></div>`)}</div>` : ''}`,
      actions: { async cash() { const v = await promptBox('提现金额', { mode: 'numeric', ph: `最多 ¥${d.balance}`, max: 6 }); if (v === undefined) return; await api('withdraw', { amount: /^\d+$/.test(v) ? +v : 0 }); toast('提现申请已提交'); refresh() } },
    }
  },
  '/work/bio': async () => {
    const d = await api('coachHome')
    const b = d.bio || { school: d.coach.school, certs: d.coach.certs.map(c => c[0]).join('\n'), intro: d.coach.intro }
    return {
      title: '我的专业简介',
      view: () => html`<form id="f"><section class="card">${field('毕业院校', 'school', b.school)}</section><section class="card"><h2>证书（每行一项）</h2><textarea name="certs" maxlength="500">${b.certs}</textarea></section><section class="card"><h2>自我介绍</h2><textarea name="intro" maxlength="500">${b.intro}</textarea></section></form>${b.status ? html`<div class="note">当前状态：${b.status}，审核通过后更新到主页。</div>` : ''}<button class="btn block" data-act="ok">提交</button>`,
      actions: { async ok() { await api('saveBio', formData(document.getElementById('f'))); toast('已提交审核'); refresh() } },
    }
  },
}
