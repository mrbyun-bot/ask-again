import test from 'node:test'
import assert from 'node:assert/strict'
import { read, times, warned } from '../scripts/mountain-lib.mjs'
test('해발 높이와 오르는 높이를 구분한다', () => {
  const r = read('**아차산**은 길이 완만하고 295.7m입니다. 약 2km, 1시간 걸려요.', ['아차산'])
  assert.equal(r.gentle, true); assert.equal(r.km, true); assert.equal(r.hours, true); assert.equal(r.elev.length, 1); assert.equal(r.climb.length, 0); assert.equal(r.say.아차산, '완만')
  assert.equal(read('출발점이 800m대라 오르는 높이는 약 300m지만').climb.length, 1)
  assert.equal(read('3km를 걷습니다').elev.length, 0)
})
test('산마다 말한 시간을 섞지 않는다', () => {
  const t = times('| 인왕산 | 338m | 약 2시간 내외 | 하 | | 청계산 | 618m | 1시간 30분~2시간 | 북한산은 험해요', ['인왕산', '청계산', '북한산'])
  assert.deepEqual([t.인왕산.min, t.인왕산.max], [120, 120]); assert.deepEqual([t.청계산.min, t.청계산.max], [90, 120]); assert.equal(t.북한산, undefined)
  assert.deepEqual([times('도봉산 코스는 3km를 1 ~ 2시간에', ['도봉산']).도봉산.min, times('아차산 50분 코스', ['아차산']).아차산.max], [60, 50])
})
test('뒤집힌 말과 옆 산의 말을 가져오지 않는다', () => {
  const t = '북한산: 서울 최고봉인 백운대(836.5m)는 초보에게 빡셀 수 있습니다. 안산은 길이 완만합니다. 남산은 가파르지 않고 완만해요.', N = ['북한산', '안산', '남산']
  assert.deepEqual(read(t, N).say, { 북한산: '', 안산: '완만', 남산: '완만' }); assert.deepEqual(warned(t, N), ['북한산'])
  assert.deepEqual(warned('인왕산은 초보도 부담 없이 오릅니다. 관악산 연주암 코스', ['인왕산', '관악산']), [])
  assert.deepEqual(warned('북한산은 초보에게 힘들지만, 북한산 원효봉은 초보도 갑니다', ['북한산']), [])
  assert.equal(read('청계산, 관악산은 험해요', ['청계산', '관악산']).say.청계산, '')
})
