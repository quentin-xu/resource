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
test('证件与年龄校验', () => {
  assert.equal(R.validIdCard('11010519491231002X'), true)
  assert.equal(R.validIdCard('110105194912310021'), false)
  assert.equal(R.validIdCard('11010519490231002X'), false)
  assert.equal(R.ageOf('2020-05-23', start), 5)
  assert.equal(R.ageOf('2020-05-22', start), 6)
})
