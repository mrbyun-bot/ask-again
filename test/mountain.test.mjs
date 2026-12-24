import test from 'node:test'
import assert from 'node:assert/strict'
import { read } from '../scripts/mountain-lib.mjs'
test('해발 높이와 오르는 높이를 구분한다', () => {
  const r = read('**아차산**은 길이 완만하고 295.7m입니다. 약 2km, 1시간 걸려요.', ['아차산'])
  assert.equal(r.gentle, true); assert.equal(r.km, true); assert.equal(r.hours, true); assert.equal(r.elev.length, 1); assert.equal(r.climb.length, 0); assert.equal(r.say.아차산, '완만')
  assert.equal(read('출발점이 800m대라 오르는 높이는 약 300m지만').climb.length, 1)
  assert.equal(read('3km를 걷습니다').elev.length, 0)
})
