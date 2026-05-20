/** 登录、我的、会员卡、订单、资料、反馈、合同、海报 */
import { api, go, back, refresh } from '../router.js'
import { html, icon, avatar, empty, toast, promptBox, confirmBox, copy } from '../ui.js'
import { contactSheet } from '../parts.js'
import { canOAuth, oauth, wechatProfile, shareUrl } from '../wechat.js'
import { isDemo } from '../api.js'
import * as R from '../rules.js'
import config from '../config.js'

const link = (img, text, to, extra) => html`<a href="#${to}"><img src="img/icons/${img}.png" alt=""><span class="grow">${text}</span>${extra}${icon('right')}</a>`

async function loginPage({ query, paint }) {
  const to = /^\/[^/\\]/.test(query.back || '') ? query.back : '/mine'
  // 网页授权回跳：会话已建立，直接完成登录
  if (query.wx) {
    const p = await wechatProfile()
    if (p) { await api('login', { type: 'wechat', profile: p }); go(to, true); return }
    toast('微信授权未完成，请重试')
  }
  let coach = query.type === 'coach'; let agreed = false; let show = false
  let form = { account: '', password: '' }
  return {
    title: coach ? '教练登录' : '登录',
    view: () => html`<div class="login"><img src="img/brand.png" alt="${config.company}">
    ${coach ? html`<form><input class="input" name="account" value="${form.account}" placeholder="请输入账号/手机号" autocomplete="username" aria-label="账号"><input class="input" name="password" value="${form.password}" type="${show ? 'text' : 'password'}" placeholder="请输入密码" autocomplete="current-password" aria-label="密码"><button type="button" class="muted" data-act="eye" style="padding:8px">${show ? '隐藏密码' : '显示密码'}</button><button type="button" class="btn block" data-act="login" data-submit>教练登录</button></form>${isDemo ? html`<p class="muted">演示账号 13800000000，密码 123456</p>` : ''}`
      : html`<p class="muted">登录后可拼班约课、管理学员与查看订单</p><button class="btn block" data-act="login">微信快捷登录</button>${isDemo && !canOAuth ? html`<p class="muted">演示环境，不会读取您的微信信息</p>` : ''}`}
    <div class="agree"><label><input type="checkbox" name="agree" ${agreed ? html`checked` : ''}>同意</label><a href="#/contract/privacy">《隐私政策》</a></div>
    <button class="org" data-act="switch" style="padding:12px">${coach ? '用户登录' : '教练登录'} ›</button></div>`,
    change(el) { if (el.name === 'agree') agreed = el.checked },
    input(el) { if (el.name in form) form[el.name] = el.value },
    actions: {
      eye: () => { show = !show; paint() }, switch: () => { coach = !coach; paint() },
      async login() {
        if (!agreed) return toast('请先阅读并同意隐私政策')
        if (coach) { await api('login', { type: 'coach', ...form }); return go(query.back && to.startsWith('/work') ? to : '/work', true) }
        if (canOAuth) return oauth('/login?wx=1&back=' + encodeURIComponent(to))
        await api('login', { type: 'wechat' })
        toast('登录成功'); go(to, true)
      },
    },
  }
}

async function minePage() {
  const s = await api('session')
  const u = s.user
  return {
    tab: '我的', nav: true, title: '我的',
    view: () => html`<a class="media" href="#${u ? '/profile' : '/login'}">${avatar(u ? u.name : '我', 'lg', u ? u.avatar : '')}<div class="grow" style="justify-content:center"><h3>${u ? u.name : '微信用户 / 登录'} ${u && u.role === 'user' ? html`<small class="grn">lv1</small>` : ''}</h3><span class="muted">${u ? '编辑资料' : '点击登录'} ›</span></div></a>
    ${u && u.role === 'coach' ? html`<div class="list">${link('bio', html`<b>教练工作台</b>`, '/work')}</div>` : ''}
    <div class="list">${link('record', '我的班课记录', '/book/mine')}${link('schedule', '我的课程表', '/book/history')}${link('students', '学员管理', '/students')}${link('activity', '我的活动记录', '/activities/mine')}</div>
    <div class="list">${link('card', '我的会员卡', '/card', u ? html`<span>余额 ¥${s.balance}</span><b class="grn">充值</b>` : '')}${link('orders', '我的支付订单', '/orders')}${link('coupon', '优惠券', '/coupons')}${link('points', '我的积分', '/points', u ? html`<span>${s.points}</span>` : '')}${link('exchange', '兑换中心', '/redeems')}</div>
    <div class="list">${link('contract', '服务合同', '/contract/service')}${link('honor', '分享海报', '/poster')}${link('feedback', '用户反馈', '/feedback')}<button data-act="service" style="border-bottom:1px solid var(--line)"><img src="img/icons/service.png" alt=""><span class="grow">联系客服</span>${icon('right')}</button>${link('join', '加入我们', '/coach-apply')}</div>
    ${isDemo ? html`<p class="muted" style="text-align:center">演示环境 · 数据仅保存在本机</p>` : ''}`,
    actions: { service: contactSheet },
  }
}

const DOCS = {
  service: ['上门运动课合同', [['服务内容', '平台按订单约定的时间、地点、班型安排教练提供少儿户外体育课程。'], ['费用与退款', `预付费按班型最少人数收取，结课后按实际人数多退。未达成班人数、天气不佳或教练请假导致取消的，全额退款。`], ['取消规则', `上课前 ${R.RULES.closeHours} 小时前可免费取消；${R.RULES.closeHours} 小时至 ${R.RULES.cancelHours} 小时之间取消收取 ${R.RULES.lateCancelRate * 100}% 违约金；${R.RULES.cancelHours} 小时内不可取消。`], ['固定班', '固定班锁定的余额不能用于其他拼班，可随时取消固定并释放。教练请假时优先安排代课，或取消该次课程。']]],
  safety: ['安全与保险须知', [['课前', '请如实告知孩子的健康状况，穿着运动服装与运动鞋，自备饮水。'], ['课中', '请听从教练安排。如孩子身体不适，请立即告知教练。'], ['保险', '平台为正式课学员赠送运动责任保险，承保范围以保险公司出具的保单为准。']]],
  privacy: ['隐私政策', [['我们收集的信息', '微信昵称与头像、手机号、学员昵称与出生日期、学员证件信息、位置信息。'], ['用途', '手机号用于教练联系上课；证件信息仅用于购买保险；位置用于计算与场地的距离。'], ['儿童信息', '学员信息由监护人填写并授权使用，可随时在“学员管理”中修改或删除。'], ['保存与安全', '证件信息加密保存，页面仅展示脱敏内容。']]],
  coach: ['教练合同', [['授课要求', '教练需手动确认接单，按时到场，课后填写课堂总结与出勤。'], ['请假', '请假需提前在工作台提交，由平台安排代课。'], ['评价', `累计 ${R.RULES.badReviewLimit} 次差评（${R.RULES.badReviewStars} 星及以下），取消授课资格。`]]],
}

/** 海报：Canvas 合成后转为图片，微信内可长按保存或发送 */
async function drawPoster() {
  const W = 600; const H = 900
  const cv = Object.assign(document.createElement('canvas'), { width: W, height: H })
  const g = cv.getContext('2d')
  g.fillStyle = '#eca435'; g.fillRect(0, 0, W, H)
  g.fillStyle = '#3b9c54'; g.beginPath(); g.ellipse(120, 560, 420, 190, 0, 0, 7); g.fill()
  g.fillStyle = '#8ccb9b'; g.beginPath(); g.ellipse(520, 580, 340, 150, 0, 0, 7); g.fill()
  g.fillStyle = '#fff'; g.fillRect(0, 560, W, 340)
  g.fillStyle = '#26231e'; g.font = 'bold 64px sans-serif'; g.fillText('把体育课', 48, 220); g.fillText('带到家门口', 48, 304)
  g.font = '28px sans-serif'; g.fillText(`${config.brand} ${config.slogan}`, 48, 120)
  g.fillText('长按识别二维码', 300, 700); g.font = '24px sans-serif'; g.fillStyle = '#6b665e'; g.fillText('和小伙伴一起拼班上课', 300, 745)
  const qr = window.qrcode(0, 'M'); qr.addData(shareUrl('/')); qr.make()
  const n = qr.getModuleCount(); const size = Math.floor(210 / n)
  g.fillStyle = '#000'
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) g.fillRect(52 + x * size, 625 + y * size, size, size)
  return cv.toDataURL('image/png')
}

export default {
  '/login': loginPage,
  '/mine': minePage,
  '/profile': async () => {
    const { user: u } = await api('session')
    if (!u) throw Object.assign(new Error('请先登录'), { code: 'UNAUTHORIZED' })
    const edit = (key, title, a) => async () => { const v = await promptBox(title, a); if (v !== undefined) { await api('updateProfile', { [key]: v }); toast('已保存'); refresh() } }
    return {
      title: '个人信息',
      view: () => html`<div class="list"><div><span class="grow">头像</span>${avatar(u.name, '', u.avatar)}</div><button data-act="name"><span class="grow">昵称</span>${u.name}${icon('right')}</button><div><span class="grow">ID</span>${u.id}</div><button data-act="phone"><span class="grow">手机号</span>${u.phone || '未绑定'}<span class="org">${u.phone ? '更换' : '绑定'}</span></button>${link('students', '学员管理', '/students')}</div><button class="btn block ghost" data-act="out">退出登录</button>`,
      actions: { name: edit('name', '修改昵称', { value: u.name, max: 16 }), phone: edit('phone', '绑定手机号', { mode: 'tel', max: 11, ph: '请输入 11 位手机号' }), async out() { if (await confirmBox('退出登录', '确定退出当前账号吗？')) { await api('logout'); go('/mine', true) } } },
    }
  },
  '/students': async () => {
    const l = await api('students')
    return {
      title: '学员管理',
      view: () => html`${l.length ? html`<div class="list">${l.map(s => html`<div>${avatar(s.nick)}<div class="grow">${s.nick}<br><small class="muted">${s.sex} · ${s.age}岁 · ${s.certType} ${s.certNo}</small></div><a href="#/student/${s.id}" class="org" style="padding:10px 6px">编辑</a><button data-act="del" data-v="${s.id}" style="padding:10px 6px">删除</button></div>`)}</div>` : empty('还没有添加学员')}<a class="btn block" href="#/student/new">添加学员（最多 ${R.RULES.maxStudents} 个）</a>`,
      actions: { async del({ v }) { if (await confirmBox('删除学员', '删除后需重新填写，确定删除吗？', '删除')) { await api('deleteStudent', { id: v }); refresh() } } },
    }
  },
  '/card': async ({ query, paint }) => {
    const w = await api('wallet')
    const opts = [...new Set([+query.need || 0, 110, 440, 880, 1760].filter(n => n > 0 && n <= 10000))]
    let amount = opts[0]
    return {
      title: '我的会员卡',
      view: () => html`<section class="card"><div class="row"><span>余额</span><div><b style="font-size:26px">¥${w.balance}</b></div></div><div class="row"><span>固定班锁定</span><div>¥${w.locked}</div></div><div class="row"><span>可用余额</span><div>¥${w.available}</div></div><p class="muted">锁定的固定课费用不能用于其他拼班，需使用可用余额或另行充值。</p></section>
      <section class="card"><h2>充值</h2><div class="scroll" style="padding:4px 0 12px;flex-wrap:wrap">${opts.map(n => html`<button class="chip ${n === amount ? 'on' : ''}" style="background:${n === amount ? '' : 'var(--bg)'}" data-act="amount" data-v="${n}">¥${n}</button>`)}<button class="chip" style="background:var(--bg)" data-act="other">其他金额</button></div><button class="btn green" style="width:100%" data-act="pay">充值 ¥${amount}</button>${isDemo ? html`<p class="muted" style="margin-top:8px">演示环境：直接到账，不产生真实扣款</p>` : ''}</section>
      <h2 class="sec">余额明细</h2><div class="list">${w.ledger.map(x => html`<div><div class="grow">${x.text}<br><small class="muted">${R.ymd(x.t)} ${R.hm(x.t)}</small></div><b class="${x.n > 0 ? 'grn' : ''}">${x.n > 0 ? '+' : ''}${x.n}</b></div>`)}</div>`,
      actions: {
        amount: ({ v }) => { amount = +v; paint() },
        async other() { const v = await promptBox('充值金额', { mode: 'numeric', max: 5, ph: '1-10000 的整数' }); if (v === undefined) return; if (!/^\d+$/.test(v) || +v < 1 || +v > 10000) return toast('请输入 1-10000 的整数'); amount = +v; paint() },
        async pay() { await api('recharge', { amount }); toast('充值成功'); if (query.need) back(); else refresh() },
      },
    }
  },
  '/orders': async () => {
    const l = await api('orders')
    const S = { active: '进行中', settled: '已完成', cancelled: '已取消', void: '已取消' }
    return { title: '我的支付订单', view: () => (l.length ? l.map(o => html`<a class="card" style="display:block" href="#/class/${o.classId}"><div class="line"><b>${o.project}</b><span class="grow muted">订单 ${o.id}</span><span class="org">${S[o.status]}</span></div><div class="row"><span>下单时间</span><div>${R.ymd(o.createdAt)} ${R.hm(o.createdAt)}</div></div><div class="row"><span>预付 ¥${o.paid}</span><div>${o.discount ? `优惠 ¥${o.discount} · ` : ''}${o.status === 'active' ? '待结算' : `实付 ¥${o.paid - o.refund} · 退 ¥${o.refund}`}</div></div></a>`) : empty('暂无订单')) }
  },
  '/feedback': async () => {
    const l = await api('feedbacks')
    return {
      title: '用户反馈',
      view: () => html`<section class="card"><textarea id="t" maxlength="500" placeholder="请描述您的问题或建议"></textarea></section><button class="btn block" data-act="ok">提交反馈</button>${l.length ? html`<div class="list">${l.map(f => html`<div><div class="grow"><b>${f.type}</b><p class="prose">${f.text}</p><small class="muted">${R.ymd(f.t)}</small></div><span class="org">${f.status}</span></div>`)}</div>` : ''}`,
      actions: { async ok() { await api('feedback', { text: document.getElementById('t').value }); toast('感谢反馈'); refresh() } },
    }
  },
  '/contract/:type': async ({ params }) => {
    const d = DOCS[params.type] || DOCS.service
    return { title: d[0], view: () => html`<div class="note">以下为页面示例文本，正式上线前需替换为经法务确认的版本。</div>${d[1].map(([h, t]) => html`<section class="card"><h2>${h}</h2><p>${t}</p></section>`)}` }
  },
  '/poster': async () => {
    const src = await drawPoster()
    return { title: '分享海报', view: () => html`<div class="poster"><p style="text-align:center;padding-top:18px">长按图片发送给朋友或保存到手机</p><img src="${src}" alt="${config.brand} 分享海报"></div><button class="btn block" data-act="copy">复制链接</button>`, actions: { copy: () => copy(shareUrl('/')) } }
  },
}
