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
