import test from 'node:test'
import assert from 'node:assert/strict'
import { createMock } from '../h5/js/mock.js'
import * as R from '../h5/js/rules.js'

function setup() {
  let t = new Date(2026, 4, 20, 10, 0).getTime()
  const mem = {}
  const api = createMock({ storage: { getItem: k => mem[k] ?? null, setItem: (k, v) => { mem[k] = v } }, clock: () => t })
  return { api, mem, tick: h => { t += h * R.HOUR }, now: () => t }
}
const login = api => api('login', { type: 'wechat' })
const day = (now, n) => R.ymd(R.addDays(now, n))
const create = (now, o = {}) => ({ venueId: 1, project: '体适能', size: '4-6', ages: [3, 6], date: day(now, 3), time: '14:00', studentIds: [1], ...o })
const rejects = (p, re) => assert.rejects(p, e => re.test(e.message))

test('未登录不能下单', async () => { const { api, now } = setup(); await assert.rejects(api('placeOrder', create(now())), { code: 'UNAUTHORIZED' }) })

test('发起后未成班，自动取消并全额退款，且只退一次', async () => {
  const { api, now, tick } = setup(); await login(api)
  const w0 = await api('wallet')
  const { classId } = await api('placeOrder', create(now()))
  assert.equal((await api('wallet')).balance, w0.balance - 110)
  tick(24 * 3 + 2)
  const c = await api('classDetail', { id: classId })
  assert.equal(c.status, 'cancelled')
  assert.equal(c.order.refund, 110)
  const n = (await api('wallet')).ledger.filter(x => x.text.includes(`${classId} 取消`)).length
  await api('home')
  assert.equal(n, 1)
  assert.equal((await api('wallet')).ledger.filter(x => x.text.includes(`${classId} 取消`)).length, 1)
})

test('余额始终等于流水合计', async () => {
  const { api, now, tick } = setup(); await login(api)
  await api('placeOrder', create(now())); await api('recharge', { amount: 100 }); tick(200)
  const w = await api('wallet')
  assert.equal(w.ledger.reduce((n, x) => n + x.n, 0), w.balance)
})

test('加入公开班：结课按实际人数多退', async () => {
  const { api, tick } = setup(); await login(api)
  const c = (await api('classes', { project: '体适能' })).find(x => x.size === '4-6' && x.status === 'recruiting')
  await api('placeOrder', { classId: c.id, studentIds: [1, 2] })
  await rejects(api('placeOrder', { classId: c.id, studentIds: [1] }), /已停止拼班|已加入/)
  tick(48)
  const d = await api('classDetail', { id: c.id })
  assert.equal(d.status, 'finished')
  assert.equal(d.order.refund, 20) // 6 人成班，110→100，两名学员
})

test('校验：名额、年龄、时间冲突、提前量、余额', async () => {
  const { api, now } = setup(); await login(api)
  const list = await api('classes')
  const tight = list.find(x => x.size === '3-4' && x.left === 2)
  await api('placeOrder', create(now()))
  await rejects(api('quote', create(now())), /该时段已有其他课程/)
  await rejects(api('quote', create(now(), { ages: [6, 12], time: '18:00' })), /岁范围内/)
  await rejects(api('quote', create(now(), { date: day(now(), 0), time: '12:00' })), /至少需提前/)
  await rejects(api('quote', create(now(), { date: day(now(), 30) })), /两周内/)
  await rejects(api('quote', create(now(), { studentIds: [] })), /请选择上课学员/)
  await rejects(api('quote', create(now(), { project: '不存在' })), /课程项目/)
  assert.ok(tight)
  await assert.rejects(api('placeOrder', create(now(), { date: day(now(), 5), studentIds: [1, 2], fixed: true, time: '10:00' })).then(() => api('placeOrder', create(now(), { date: day(now(), 6), studentIds: [1, 2], fixed: true }))), { code: 'INSUFFICIENT_BALANCE' })
})

test('固定班锁定余额，取消后释放', async () => {
  const { api } = setup(); await login(api)
  const c = (await api('myClasses')).find(x => x.order.fixed)
  const a = await api('wallet'); assert.equal(a.locked, 330)
  await api('setFixed', { id: c.order.id, fixed: false })
  const b = await api('wallet'); assert.equal(b.locked, 0); assert.equal(b.available, a.available + 330)
})

test('退出后可重新加入，列表不重复', async () => {
  const { api } = setup(); await login(api)
  const c = (await api('classes')).find(x => x.status === 'recruiting' && x.ages[0] === 3 && !x.order)
  await api('placeOrder', { classId: c.id, studentIds: [1] })
  const o = (await api('classDetail', { id: c.id })).order
  await api('cancelOrder', { id: o.id })
  await rejects(api('cancelOrder', { id: o.id }), /已结束/)
  assert.equal((await api('classDetail', { id: c.id })).joined, c.joined)
  await api('placeOrder', { classId: c.id, studentIds: [1] })
  assert.equal((await api('myClasses')).filter(x => x.id === c.id).length, 1)
})

test('优惠券：领取后抵扣一次，取消退回', async () => {
  const { api, now } = setup(); await login(api)
  await rejects(api('quote', create(now(), { couponId: 1 })), /不可用/)
  await api('claimCoupon', { id: 1 })
  const { classId } = await api('placeOrder', create(now(), { couponId: 1 }))
  const o = (await api('classDetail', { id: classId })).order
  assert.equal(o.paid, 42)
  assert.equal((await api('coupons'))[0].status, 'used')
  await api('cancelOrder', { id: o.id })
  assert.equal((await api('coupons'))[0].status, 'claimed')
})

test('证件只保存掩码', async () => {
  const { api, mem } = setup(); await login(api)
  await api('saveStudent', { nick: '皮球', sex: '男', birthday: '1949-12-31', realName: '张三', certType: '身份证', certNo: '11010519491231002X' })
  const raw = Object.values(mem).join('')
  assert.ok(!raw.includes('11010519491231002X') && !raw.includes('张三'))
  await rejects(api('saveStudent', { nick: 'a', sex: '男', birthday: '2020-01-01', realName: 'b', certType: '身份证', certNo: '11010519491231002X' }), /不一致/)
})

test('积分：不足不可兑换；分享每日一次；评价仅一次', async () => {
  const { api } = setup(); await login(api)
  await api('redeem', { id: 1, spec: { 尺寸: '5号', 颜色: '蓝色' } })
  await rejects(api('redeem', { id: 1, spec: { 尺寸: '5号', 颜色: '蓝色' } }), /积分不足/)
  assert.equal((await api('shared')).points, 10); assert.equal((await api('shared')).points, 0)
  const c = (await api('myClasses')).find(x => x.order.status === 'settled')
  await api('review', { id: c.order.id, stars: 5, text: '好' })
  await rejects(api('review', { id: c.order.id, stars: 5, text: '好' }), /已评价/)
})

test('教练端权限、接单、请假', async () => {
  const { api, now } = setup(); await login(api)
  await assert.rejects(api('coachJobs'), { code: 'FORBIDDEN' })
  const { classId } = await api('placeOrder', create(now(), { coachId: 1 }))
  await rejects(api('login', { type: 'coach', account: 'x', password: 'y' }), /错误/)
  await api('login', { type: 'coach', account: '13800000000', password: '123456' })
  assert.equal((await api('coachJobs')).find(x => x.id === classId).source, '用户指定')
  await api('coachAccept', { id: classId, on: true })
  await rejects(api('coachAccept', { id: classId, on: true }), /已被接单/)
  await api('coachLeave', { id: classId })
  assert.equal((await api('classDetail', { id: classId })).coach, null)
})

test('教练关闭日期后不可预约', async () => {
  const { api, now } = setup()
  await api('login', { type: 'coach', account: '13800000000', password: '123456' })
  await api('setCoachTime', { date: day(now(), 3) })
  const s = await api('coachSlots', { id: 1, date: day(now(), 3) })
  assert.ok(Object.values(s).every(v => !v))
})
