/** 演示后端：实现与真实接口相同的方法，数据保存在本机。所有业务校验都在这里，页面不做最终判断 */
import * as R from './rules.js'
import * as Seed from './seed.js'

const KEY = 'qd_h5_v1'

export class ApiError extends Error {
  constructor(message, code = 'BAD_REQUEST') { super(message); this.code = code }
}
const fail = (msg, code) => { throw new ApiError(msg, code) }

export function createMock({ storage, clock = () => Date.now() }) {
  let S
  const read = () => {
    try { const v = JSON.parse(storage.getItem(KEY)); if (v && v.version === 1) return v } catch { /* 无数据或已损坏则重建 */ }
    return Seed.initialState(clock())
  }
  const save = () => { try { storage.setItem(KEY, JSON.stringify(S)) } catch { /* 无痕模式下仅本次有效 */ } }

  const now = () => clock()
  const nextId = () => ++S.seq
  const user = () => S.user || fail('请先登录', 'UNAUTHORIZED')
  const coachUser = () => { const u = user(); if (u.role !== 'coach') fail('请使用教练账号登录', 'FORBIDDEN'); return u }
  const find = (list, id, name) => list.find(x => String(x.id) === String(id)) || fail(`${name}不存在或已下架`, 'NOT_FOUND')
  const locked = () => S.orders.reduce((n, o) => n + (o.lock || 0), 0)
  const available = () => S.balance - locked()
  const money = (n, text) => { if (n) { S.balance += n; S.ledger.unshift({ t: now(), n, text }) } }
  const addPoints = (n, text) => { S.points += n; S.pointLog.unshift({ t: now(), n, text }) }
  const text = (v, name, max = 200) => {
    const s = String(v ?? '').trim()
    if (!s) fail(`请填写${name}`)
    if (s.length > max) fail(`${name}不能超过 ${max} 字`)
    return s
  }
  const project = v => (Seed.PROJECTS.includes(v) ? v : fail('请选择课程项目'))
  const overlap = (a, b) => a.start < b.end && b.start < a.end

  /** 推进时间：未成班的自动取消并全额退款，已结课的多退 */
  function settle() {
    for (const o of S.orders) {
      if (o.status !== 'active') continue
      const c = S.classes.find(x => x.id === o.classId)
      const st = R.classStatus(c, now())
      if (st === 'cancelled') {
        c.cancelReason = R.cancelReason(c, now())
        closeOrder(o, 'cancelled', o.paid, `拼班 ${c.id} 取消退款`)
        returnCoupon(o)
      } else if (st === 'finished') {
        closeOrder(o, 'settled', R.settleRefund(c, o), `拼班 ${c.id} 结课多退`)
      }
    }
    // 公开班级不足时补充，保证演示始终有班可拼
    if (S.classes.filter(c => R.classStatus(c, now()) === 'recruiting' && !c.members.some(m => m.orderId)).length < 2) {
      S.classes.push(...Seed.openClasses(now(), S.seq + 1))
      S.seq += 10
    }
  }
  function closeOrder(o, status, refund, label) {
    o.status = status; o.refund = refund; o.lock = 0
    money(refund, label)
  }
  const returnCoupon = o => { if (o.couponId) { const c = S.coupons.find(x => x.id === o.couponId); if (c) c.status = 'claimed' } }

  const coachBrief = id => {
    const c = Seed.COACHES.find(x => x.id === id)
    return c ? { id: c.id, name: c.name, sex: c.sex } : null
  }
  function viewClass(c) {
    const t = now()
    const size = R.sizeOf(c.size)
    const venue = Seed.VENUES.find(v => v.id === c.venueId)
    const status = R.classStatus(c, t)
    const mine = S.user && S.orders.find(o => o.classId === c.id && o.status !== 'void')
    return {
      id: c.id, project: c.project, ages: c.ages, size: c.size, sizeName: size.name, min: size.min, max: size.max,
      start: c.start, end: c.end, closeAt: R.closeAt(c), status, cancelReason: R.cancelReason(c, t),
      joined: c.members.length, left: Math.max(0, size.max - c.members.length),
      members: c.members.map(({ name, sex }) => ({ name, sex })),
      venue: { ...venue, distance: R.distance(S.place, venue) },
      coach: coachBrief(c.coachId), coachAccepted: !!c.accepted,
      prepay: R.prepayPrice(c.size), current: R.unitPrice(Math.max(size.min, c.members.length)), best: R.unitPrice(size.max),
      order: mine && { ...mine, students: S.students.filter(s => mine.studentIds.includes(s.id)).map(s => s.nick), cancel: mine.status === 'active' ? R.cancelQuote(c, mine.paid, t) : { ok: false } },
    }
  }
  const coachView = c => {
    const rev = S.reviews.filter(r => r.coachId === c.id)
    const taught = !!S.user && S.orders.some(o => o.status === 'settled' && S.classes.find(x => x.id === o.classId).coachId === c.id)
    return { ...c, reviews: rev, followed: S.follows.includes(c.id), recommended: S.recommends.includes(c.id), taught }
  }
  const bannedCoach = id => S.reviews.filter(r => r.coachId === id && r.stars <= R.RULES.badReviewStars).length >= R.RULES.badReviewLimit

  /** 教练在某时段是否可约 */
  function coachFree(id, start, ignoreClass) {
    const slot = { start, end: start + R.RULES.lessonMinutes * 60e3 }
    if (id === 1 && S.coachSide.closed.includes(R.ymd(start))) return false
    return !S.classes.some(c => c.coachId === id && c.id !== ignoreClass && !c.cancelReason && overlap(c, slot))
  }

  function checkStudents(ids, ages, slot) {
    const list = [...new Set((ids || []).map(Number))].map(id => find(S.students, id, '学员'))
    if (!list.length) fail('请选择上课学员')
    for (const s of list) {
      const age = R.ageOf(s.birthday, slot.start)
      if (age < ages[0] || age > ages[1]) fail(`${s.nick} 上课时 ${age} 岁，不在该班 ${ages.join('-')} 岁范围内`)
      const busy = S.orders.some(o => o.status === 'active' && o.studentIds.includes(s.id) && overlap(S.classes.find(c => c.id === o.classId), slot))
      if (busy) fail(`${s.nick} 在该时段已有其他课程`)
    }
    return list
  }

  /** 校验拼班请求并报价；create/join 共用，下单时会重新执行 */
  function quote(q) {
    let cls
    if (q.classId) {
      cls = find(S.classes, q.classId, '拼班')
      if (R.classStatus(cls, now()) !== 'recruiting') fail('该班已停止拼班')
      if (S.orders.some(o => o.classId === cls.id && o.status === 'active')) fail('您已加入该班')
    } else {
      const start = R.at(q.date, q.time)
      if (!(start > 0)) fail('请选择开课时间')
      if (start < now() + R.RULES.leadHours * R.HOUR) fail(`开课时间至少需提前 ${R.RULES.leadHours} 小时`)
      if (start > R.addDays(now(), 14)) fail('只能预约未来两周内的时间')
      const h = new Date(start).getHours()
      if (h < 7 || h > 20) fail('开课时间需在 07:00-20:50 之间')
      if (!R.sizeOf(q.size)) fail('请选择上课人数')
      if (!Seed.AGES.some(a => String(a) === String(q.ages))) fail('请选择学生年龄')
      const coachId = q.coachId ? find(Seed.COACHES, q.coachId, '教练').id : null
      if (coachId && !coachFree(coachId, start)) fail('该教练此时段已被预约，请更换时间或教练')
      cls = {
        project: project(q.project), ages: q.ages, size: q.size, venueId: find(Seed.VENUES, q.venueId, '开课地点').id,
        coachId, accepted: false, start, end: start + R.RULES.lessonMinutes * 60e3, members: [], cancelReason: '',
      }
    }
    const students = checkStudents(q.studentIds, cls.ages, cls)
    const size = R.sizeOf(cls.size)
    if (cls.members.length + students.length > size.max) fail(`该班仅剩 ${size.max - cls.members.length} 个名额`)
    const prepay = R.prepayPrice(cls.size)
    const total = prepay * students.length
    let discount = 0
    if (q.couponId) {
      const c = find(S.coupons, q.couponId, '优惠券')
      if (c.status !== 'claimed' || c.until < R.ymd(now())) fail('优惠券不可用')
      discount = Math.min(c.amount, total)
    }
    const pay = total - discount
    const lock = q.fixed ? R.fixedLock(prepay, students.length) : 0
    return { cls, students, prepay, total, discount, pay, lock, need: pay + lock, available: available() }
  }

  const H = {
    async session() { return { user: S.user, place: S.place, balance: S.balance, locked: locked(), available: available(), points: S.points } },
    async login({ type, account, password, profile }) {
      if (type === 'coach') {
        if (account !== '13800000000' || password !== '123456') fail('账号或密码错误')
        S.user = { id: 1, role: 'coach', coachId: 1, name: '小龙教练', phone: '138****0000' }
      } else {
        S.user = { id: 1188, role: 'user', name: (profile && profile.nickname) || '微信用户', avatar: (profile && profile.avatar) || '', phone: S.phone || '' }
      }
      return S.user
    },
    async logout() { S.user = null },
    async updateProfile({ name, phone }) {
      const u = user()
      if (name !== undefined) u.name = text(name, '昵称', 16)
      if (phone !== undefined) { if (!R.validPhone(phone)) fail('请输入正确的手机号'); u.phone = S.phone = R.mask(phone) }
      return u
    },
    async setPlace(p) {
      if (!Number.isFinite(p.lat) || !Number.isFinite(p.lng)) fail('位置信息有误')
      S.place = { name: text(p.name, '位置', 40), city: p.city || '上海', lat: p.lat, lng: p.lng }
      return S.place
    },
    async meta() { return { venues: Seed.VENUES.map(v => ({ ...v, distance: R.distance(S.place, v) })), regions: Seed.REGIONS, projects: Seed.PROJECTS, ages: Seed.AGES, sizes: R.RULES.sizes } },

    async home() {
      const next = S.user && S.orders.filter(o => o.status === 'active').map(o => viewClass(S.classes.find(c => c.id === o.classId)))
        .filter(c => c.start > now()).sort((a, b) => a.start - b.start)[0]
      return { next: next || null, coaches: Seed.COACHES.map(({ id, name, sex }) => ({ id, name, sex, followed: S.follows.includes(id) })), courses: Seed.COURSES }
    },
    async course({ id }) { return find(Seed.COURSES, id, '课程') },

    async classes(q = {}) {
      const kw = (q.kw || '').trim().toLowerCase()
      return S.classes.filter(c => !c.cancelReason && c.start > now()).map(viewClass).filter(c =>
        (!kw || [c.id, c.project, c.venue.name, c.venue.district, c.coach && c.coach.name].join(' ').toLowerCase().includes(kw)) &&
        (!q.city || c.venue.city === q.city) && (!q.district || c.venue.district === q.district) &&
        (!q.age || (c.ages[0] <= q.age && c.ages[1] >= q.age)) &&
        (!q.project || c.project === q.project) && (!q.size || c.size === q.size) &&
        (!q.date || R.ymd(c.start) === q.date) && (!q.left || c.left >= q.left) &&
        (!q.coachId || (c.coach && c.coach.id === q.coachId)))
        .sort((a, b) => (a.status === 'recruiting' ? 0 : 1) - (b.status === 'recruiting' ? 0 : 1) || a.start - b.start)
    },
    async classDetail({ id }) { return viewClass(find(S.classes, id, '拼班')) },
    async myClasses() {
      user()
      return S.orders.filter(o => o.status !== 'void').map(o => viewClass(S.classes.find(c => c.id === o.classId))).sort((a, b) => b.start - a.start)
    },
    async quote(q) { user(); const r = quote(q); return { ...r, cls: undefined, students: r.students.map(s => ({ id: s.id, nick: s.nick })) } },
    async placeOrder(q) {
      user()
      const r = quote(q)
      if (r.need > r.available) fail(`可用余额不足，还差 ¥${r.need - r.available}`, 'INSUFFICIENT_BALANCE')
      let cls = r.cls
      const role = cls.id ? 'join' : 'create'
      if (!cls.id) { cls = { ...cls, id: nextId(), createdAt: now() }; S.classes.push(cls) }
      const orderId = nextId() + 1000
      cls.members.push(...r.students.map(s => ({ name: s.nick, sex: s.sex, studentId: s.id, orderId })))
      if (q.couponId) S.coupons.find(c => c.id === +q.couponId).status = 'used'
      // 同一班此前取消过的订单保留在支付记录中，但不再代表当前状态
      S.orders.filter(o => o.classId === cls.id).forEach(o => { o.status = 'void' })
      S.orders.push({ id: orderId, classId: cls.id, studentIds: r.students.map(s => s.id), prepay: r.prepay, couponId: q.couponId ? +q.couponId : null, discount: r.discount, paid: r.pay, refund: 0, role, fixed: !!q.fixed, lock: r.lock, status: 'active', reviewed: false, createdAt: now() })
      money(-r.pay, `拼班 ${cls.id} 预付`)
      return { orderId, classId: cls.id }
    },
    async cancelOrder({ id }) {
      user()
      const o = find(S.orders, id, '订单')
      if (o.status !== 'active') fail('订单已结束')
      const c = S.classes.find(x => x.id === o.classId)
      const q = R.cancelQuote(c, o.paid, now())
      if (!q.ok) fail(q.reason)
      c.members = c.members.filter(m => m.orderId !== o.id)
      closeOrder(o, 'cancelled', q.refund, `拼班 ${c.id} 取消退款`)
      if (!q.penalty) returnCoupon(o)
      // 还有其他学员时班级继续；截止后不足最少人数，由 classStatus 判为取消
      if (!c.members.length) c.cancelReason = '用户取消'
      return q
    },
    async setFixed({ id, fixed }) {
      user()
      const o = find(S.orders, id, '订单')
      if (o.status === 'cancelled' || o.status === 'void') fail('订单已取消')
      if (fixed && !o.fixed) {
        const lock = R.fixedLock(o.prepay, o.studentIds.length)
        if (lock > available()) fail(`固定班需锁定 ¥${lock}，可用余额不足`, 'INSUFFICIENT_BALANCE')
        o.lock = lock
      }
      if (!fixed) o.lock = 0
      o.fixed = !!fixed
    },
    async review({ id, stars, text: t }) {
      user()
      const o = find(S.orders, id, '订单')
      if (o.status !== 'settled') fail('结课后才能评价')
      if (o.reviewed) fail('您已评价过该课程')
      if (!(stars >= 1 && stars <= 5)) fail('请选择星级')
      const c = S.classes.find(x => x.id === o.classId)
      S.reviews.unshift({ coachId: c.coachId, stars: Math.round(stars), name: '匿名用户', text: text(t, '上课感受'), t: now() })
      o.reviewed = true
      addPoints(R.RULES.reviewPoints, '评价课程')
    },

    async students() { user(); return S.students.map(s => ({ ...s, age: R.ageOf(s.birthday, now()) })) },
    async saveStudent(d) {
      user()
      const old = d.id ? find(S.students, d.id, '学员') : null
      if (!old && S.students.length >= R.RULES.maxStudents) fail(`最多添加 ${R.RULES.maxStudents} 名学员`)
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d.birthday || '') || d.birthday > R.ymd(now())) fail('请选择正确的出生日期')
      if (!['男', '女'].includes(d.sex)) fail('请选择宝贝性别')
      const next = { nick: text(d.nick, '宝贝昵称', 12), sex: d.sex, birthday: d.birthday }
      // 编辑时证件留空表示不修改；证件只保存掩码
      if (!old || d.certNo || d.realName) {
        const realName = text(d.realName, '宝贝姓名', 30)
        if (!['身份证', '护照', '台胞证'].includes(d.certType)) fail('请选择证件类型')
        if (!R.validCert(d.certType, d.certNo || '')) fail('证件号码格式不正确')
        if (d.certType === '身份证' && d.certNo.slice(6, 14) !== d.birthday.replace(/-/g, '')) fail('出生日期与身份证不一致')
        Object.assign(next, { realName: realName[0] + '**', certType: d.certType, certNo: R.mask(d.certNo) })
      }
      if (old) return Object.assign(old, next)
      const s = { id: nextId(), ...next }
      S.students.push(s)
      return s
    },
    async deleteStudent({ id }) {
      user()
      const s = find(S.students, id, '学员')
      if (S.orders.some(o => o.status === 'active' && o.studentIds.includes(s.id))) fail(`${s.nick} 还有未完成的课程，暂不能删除`)
      S.students = S.students.filter(x => x !== s)
    },

    async coaches(q = {}) {
      const kw = (q.kw || '').trim()
      return Seed.COACHES.filter(c => !bannedCoach(c.id)).map(coachView).filter(c =>
        (!kw || [c.name, c.school, ...c.tags].join(' ').includes(kw)) && (!q.followed || c.followed) &&
        (!q.project || c.tags.includes(q.project)) && (!q.age || (c.ages[0] <= q.age && c.ages[1] >= q.age)))
        .sort((a, b) => (q.sort === 'hours' ? b.hours - a.hours : b.score - a.score))
    },
    async coach({ id }) {
      const c = coachView(find(Seed.COACHES, id, '教练'))
      return { ...c, classes: S.classes.filter(x => x.coachId === c.id && !x.cancelReason && x.start > now()).map(viewClass).sort((a, b) => a.start - b.start) }
    },
    async coachSlots({ id, date }) {
      const out = {}
      for (let h = 7; h <= 20; h++) for (let m = 0; m < 60; m += 10) {
        const time = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
        const t = R.at(date, time)
        out[time] = t >= now() + R.RULES.leadHours * R.HOUR && (!id || coachFree(+id, t))
      }
      return out
    },
    async follow({ id, on }) { user(); S.follows = S.follows.filter(x => x !== +id); if (on) S.follows.push(+id) },
    async recommend({ id }) {
      user()
      if (!coachView(find(Seed.COACHES, id, '教练')).taught) fail('上过该教练的课后才能推荐')
      if (!S.recommends.includes(+id)) S.recommends.push(+id)
    },
    async complain({ id, text: t }) {
      user()
      if (!coachView(find(Seed.COACHES, id, '教练')).taught) fail('上过该教练的课后才能投诉')
      S.feedback.unshift({ id: nextId(), t: now(), type: '投诉教练', coachId: +id, text: text(t, '投诉内容', 500), status: '处理中' })
    },
    async application() { user(); return S.application },
    async saveApplication({ submit, ...d }) {
      user()
      if (S.application && S.application.status === 'submitted') fail('申请已提交，正在审核中')
      const keep = {}
      for (const k of ['alias', 'name', 'sex', 'birthday', 'phone', 'city', 'experience', 'school', 'honor', 'realName', 'idNo', 'photos']) keep[k] = String(d[k] ?? '').trim().slice(0, 500)
      if (submit) {
        for (const [k, n] of [['alias', '花名'], ['name', '姓名'], ['sex', '性别'], ['birthday', '出生日期'], ['phone', '联系电话'], ['city', '所在城市'], ['realName', '真实姓名']]) text(keep[k], n)
        if (!R.validPhone(keep.phone)) fail('请输入正确的联系电话')
        if (!R.validIdCard(keep.idNo)) fail('证件号码格式不正确')
        keep.idNo = R.mask(keep.idNo); keep.phone = R.mask(keep.phone)
      } else keep.idNo = '' // 草稿不落盘完整证件号
      S.application = { ...keep, status: submit ? 'submitted' : 'draft', t: now() }
      return S.application
    },

    async activities({ mine } = {}) {
      if (mine) user()
      return Seed.activities(now()).map(a => {
        const on = S.activityJoined.includes(a.id)
        return { ...a, joined: a.joined + (on && a.id !== 5 ? 1 : 0), signed: !!S.user && on, ended: !!a.start && a.start < now() }
      }).filter(a => (mine ? a.signed : !a.ended))
    },
    async activity({ id }) { const all = [...await H.activities(), ...(S.user ? await H.activities({ mine: true }) : [])]; return find(all, id, '活动') },
    async signActivity({ id, on }) {
      user()
      const a = await H.activity({ id })
      if (a.ended) fail('活动已结束')
      if (on && !a.signed && a.limit && a.joined >= a.limit) fail('报名人数已满')
      S.activityJoined = S.activityJoined.filter(x => x !== a.id)
      if (on) S.activityJoined.push(a.id)
    },

    async wallet() { user(); return { balance: S.balance, locked: locked(), available: available(), ledger: S.ledger } },
    async recharge({ amount }) {
      user()
      if (!Number.isInteger(amount) || amount < 1 || amount > 10000) fail('充值金额需为 1-10000 的整数')
      money(amount, '会员卡充值（演示）')
    },
    async orders() { user(); return S.orders.map(o => ({ ...o, project: S.classes.find(c => c.id === o.classId).project })).sort((a, b) => b.createdAt - a.createdAt) },
    async coupons() { return S.coupons.map(c => ({ ...c, status: S.user ? c.status : 'new' })) },
    async claimCoupon({ id }) { user(); const c = find(S.coupons, id, '优惠券'); if (c.status !== 'new') fail('您已领取过'); c.status = 'claimed' },
    async points() { user(); return { points: S.points, log: S.pointLog } },
    async shared() {
      if (!S.user || S.lastShareDay === R.ymd(now())) return { points: 0 }
      S.lastShareDay = R.ymd(now())
      addPoints(R.RULES.sharePoints, '每日分享')
      return { points: R.RULES.sharePoints }
    },
    async goods() { return Seed.GOODS },
    async goodsDetail({ id }) { return find(Seed.GOODS, id, '商品') },
    async redeem({ id, spec }) {
      user()
      const g = find(Seed.GOODS, id, '商品')
      for (const [k, list] of Object.entries(g.specs)) if (!spec || !list.includes(spec[k])) fail(`请选择${k}`)
      if (S.points < g.points) fail('积分不足')
      addPoints(-g.points, `兑换 ${g.name}`)
      S.redeems.unshift({ id: nextId(), t: now(), name: g.name, art: g.art, spec: Object.values(spec).join(' / '), points: g.points, status: '待发放' })
    },
    async redeems() { user(); return S.redeems },
    async feedback({ text: t }) { user(); S.feedback.unshift({ id: nextId(), t: now(), type: '意见反馈', text: text(t, '反馈内容', 500), status: '处理中' }) },
    async feedbacks() { user(); return S.feedback },

    /* ---------- 教练端 ---------- */
    async coachHome() {
      const { coachId } = coachUser()
      const own = S.classes.filter(c => c.coachId === coachId && !c.cancelReason && c.end > now())
      return {
        coach: coachView(Seed.COACHES.find(c => c.id === coachId)), balance: S.coachSide.balance, bio: S.coachSide.bio,
        pending: S.classes.filter(c => canTake(c, coachId)).length, upcoming: own.filter(c => c.accepted).map(viewClass).sort((a, b) => a.start - b.start),
      }
    },
    async coachJobs() { const { coachId } = coachUser(); return S.classes.filter(c => canTake(c, coachId)).map(c => ({ ...viewClass(c), source: c.leave ? '代课' : c.coachId ? '用户指定' : '系统推荐' })).sort((a, b) => a.start - b.start) },
    async coachAccept({ id, on }) {
      const { coachId } = coachUser()
      const c = find(S.classes, id, '拼班')
      if (!canTake(c, coachId)) fail('该课程已被接单或已取消')
      if (!on) { if (c.coachId === coachId) c.coachId = null; c.declined = true; return }
      if (!coachFree(coachId, c.start, c.id)) fail('该时段您已有课程或未开放')
      Object.assign(c, { coachId, accepted: true, leave: false })
    },
    async coachLeave({ id }) {
      const { coachId } = coachUser()
      const c = find(S.classes, id, '拼班')
      if (c.coachId !== coachId || !c.accepted) fail('这不是您的课程')
      if (now() >= c.start - R.RULES.cancelHours * R.HOUR) fail(`上课前 ${R.RULES.cancelHours} 小时内请联系客服请假`)
      Object.assign(c, { coachId: null, accepted: false, leave: true, declined: true })
    },
    async coachTime() { coachUser(); return { closed: S.coachSide.closed } },
    async setCoachTime({ mode, date }) {
      coachUser()
      const days = Array.from({ length: 60 }, (_, i) => R.ymd(R.addDays(now(), i)))
      const weekend = d => [0, 6].includes(new Date(d + 'T00:00:00').getDay())
      const set = new Set(S.coachSide.closed)
      if (mode === 'all') set.clear()
      else if (mode === 'none') days.forEach(d => set.add(d))
      else if (mode === 'weekend') days.forEach(d => (weekend(d) ? set.delete(d) : set.add(d)))
      else if (mode === 'weekday') days.forEach(d => (weekend(d) ? set.add(d) : set.delete(d)))
      else if (days.includes(date)) set.has(date) ? set.delete(date) : set.add(date)
      else fail('只能设置未来 60 天')
      S.coachSide.closed = [...set]
      return { closed: S.coachSide.closed }
    },
    async coachClass({ id }) {
      const { coachId } = coachUser()
      const c = find(S.classes, id, '拼班')
      if (c.coachId !== coachId) fail('这不是您的课程', 'FORBIDDEN')
      return { ...viewClass(c), notes: S.coachSide.notes[c.id] || { plan: '', summary: '', absent: [] } }
    },
    async saveCoachClass({ id, plan, summary, absent }) {
      const c = await H.coachClass({ id })
      S.coachSide.notes[c.id] = { plan: String(plan || '').slice(0, 1000), summary: String(summary || '').slice(0, 1000), absent: (absent || []).map(Number) }
    },
    async coachClasses() { const { coachId } = coachUser(); return S.classes.filter(c => c.coachId === coachId && c.accepted).map(viewClass).sort((a, b) => b.start - a.start) },
    async coachStudents() {
      const { coachId } = coachUser()
      const map = {}
      for (const c of S.classes.filter(x => x.coachId === coachId && x.accepted && !x.cancelReason)) for (const m of c.members) {
        const s = map[m.name] || (map[m.name] = { name: m.name, sex: m.sex, done: 0, todo: 0, projects: [] })
        c.end < now() ? s.done++ : s.todo++
        if (!s.projects.includes(c.project)) s.projects.push(c.project)
      }
      return Object.values(map)
    },
    async saveBio({ school, certs, intro }) { coachUser(); S.coachSide.bio = { school: text(school, '毕业院校', 60), certs: String(certs || '').slice(0, 500), intro: String(intro || '').slice(0, 500), status: '待审核' } },
    async withdraw({ amount }) {
      coachUser()
      if (!Number.isInteger(amount) || amount < 1) fail('请输入提现金额')
      if (amount > S.coachSide.balance) fail('余额不足')
      S.coachSide.balance -= amount
      S.coachSide.withdraws.unshift({ t: now(), amount, status: '处理中' })
    },
    async withdraws() { coachUser(); return S.coachSide.withdraws },
  }
  const canTake = (c, coachId) => !c.accepted && !c.declined && !c.cancelReason && c.start > now() &&
    R.classStatus(c, now()) !== 'cancelled' && (!c.coachId || c.coachId === coachId)

  /** 每次调用：读最新数据（兼容多标签页）→ 结算 → 执行 → 保存；抛错则不写入 */
  return async (name, params) => {
    if (!H[name]) fail('接口不存在: ' + name)
    S = read()
    settle()
    save()
    const out = await H[name](params || {})
    save()
    return out === undefined ? null : JSON.parse(JSON.stringify(out))
  }
}
