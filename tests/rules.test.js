import test from 'node:test'
import assert from 'node:assert/strict'
import * as R from '../h5/js/rules.js'

const start = new Date(2026, 4, 22, 16, 20).getTime()
const cls = (n, size = '4-6') => ({ size, start, end: start + R.HOUR, members: Array(n).fill({}), cancelReason: '' })
const before = h => start - h * R.HOUR

test('单价随人数递减，与原型数字一致', () => {
  assert.deepEqual([4, 6, 8].map(R.unitPrice), [110, 100, 90])
  assert.equal(R.prepayPrice('4-6'), 110)
})
test('班级状态流转', () => {
  assert.equal(R.classStatus(cls(3), before(5)), 'recruiting')
  assert.equal(R.classStatus(cls(6), before(5)), 'waiting') // 满员即停止
  assert.equal(R.classStatus(cls(3), before(3)), 'cancelled') // 截止时未成班
  assert.equal(R.classStatus(cls(4), before(3)), 'waiting')
  assert.equal(R.classStatus(cls(4), start), 'ongoing')
  assert.equal(R.classStatus(cls(4), start + R.HOUR), 'finished')
  assert.equal(R.cancelReason(cls(3), before(1)), '未达拼团人数')
})
test('取消：截止前全退，之后扣违约金，2 小时内不可取消', () => {
  assert.deepEqual(R.cancelQuote(cls(4), 110, before(4)), { ok: true, penalty: 0, refund: 110 })
  assert.deepEqual(R.cancelQuote(cls(4), 110, before(2.5)), { ok: true, penalty: 22, refund: 88 })
  assert.equal(R.cancelQuote(cls(4), 110, before(2)).ok, false)
})
test('结课多退，不超过实际支付', () => {
  assert.equal(R.settleRefund(cls(6), { prepay: 110, studentIds: [1, 2], paid: 220 }), 20)
  assert.equal(R.settleRefund(cls(6), { prepay: 110, studentIds: [1], paid: 5 }), 5)
  assert.equal(R.settleRefund(cls(4), { prepay: 110, studentIds: [1], paid: 110 }), 0)
})
test('证件与年龄校验', () => {
  assert.equal(R.validIdCard('11010519491231002X'), true)
  assert.equal(R.validIdCard('110105194912310021'), false)
  assert.equal(R.validIdCard('11010519490231002X'), false)
  assert.equal(R.ageOf('2020-05-23', start), 5)
  assert.equal(R.ageOf('2020-05-22', start), 6)
})
test('日期跨月推进与倒计时', () => {
  assert.equal(R.ymd(R.addDays(new Date(2026, 0, 31, 9).getTime(), 1)), '2026-02-01')
  assert.equal(R.countdown(26 * R.HOUR), '1天 02:00:00')
})
