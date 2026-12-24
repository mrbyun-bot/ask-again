import test from 'node:test'
import assert from 'node:assert/strict'
import { find, guess, rate, tier, unknown } from '../site/core.js'
import { shrink } from '../scripts/lib.mjs'

const B = (name, m = 5, n = 10) => ({ name, slug: name, m, n, by: [[m, n]] })
const names = (t, b) => find(t, b).map((h) => b[h.i].name)

test('띄어쓰기, 굵은 글씨, 대소문자가 달라도 찾습니다', () => {
  assert.deepEqual(names('1. **가나 전자** 2. NOVA-air', [B('가나전자'), B('Nova Air')]), ['가나전자', 'Nova Air'])
})
test('찾은 자리가 원문 자리와 같습니다', () => {
  const t = '추천은 가나 전자입니다', [h] = find(t, [B('가나전자')])
  assert.equal(t.slice(h.from, h.to), '가나 전자')
})
test('긴 이름이 먼저이고 같은 자리를 두 번 세지 않습니다', () => {
  assert.deepEqual(names('노바 프로 좋아요', [B('노바'), B('노바프로')]), ['노바프로'])
})
test('영어 낱말 속 이름은 세지 않습니다', () => {
  assert.deepEqual(names('orange and range', [B('LG'), B('rang')]), [])
  assert.deepEqual(names('LG가 좋아요', [B('LG')]), ['LG'])
})
test('괄호 안 이름으로도 찾습니다', () => {
  assert.deepEqual(names('Gana 추천', [B('가나전자 (Gana)')]), ['가나전자 (Gana)'])
})
test('분야를 고릅니다', () => {
  const cs = [{ name: '가', brands: [B('하나둘')] }, { name: '나', brands: [B('셋넷'), B('다섯')] }]
  assert.equal(guess('셋넷 다섯 하나둘', cs).name, '나')
  assert.equal(guess('아무것도 없음', cs), null)
})
test('기록에 없는 목록 이름을 알립니다', () => {
  const t = '1. 가나전자: 조용함\n2. 모르는곳 - 저렴함\n- 필터는 자주 바꾸세요.'
  assert.deepEqual(unknown(t, find(t, [B('가나전자')])), ['모르는곳'])
})
test('비율과 구간', () => {
  const r = rate(B('가', 5, 10))
  assert.equal(r.p, 0.5); assert.ok(r.lo > 0.23 && r.lo < 0.24 && r.hi > 0.76 && r.hi < 0.77)
  assert.equal(rate({ by: [[0, 0]], m: 0, n: 0 }), null)
  assert.deepEqual([0.5, 0.2, 0.19].map(tier), ['often', 'some', 'rare'])
})
test('API 응답을 줄일 때 관찰용 AI는 빼고, 말이 안 되는 값은 막습니다', () => {
  const d = (m) => ({
    window: { from_week: 'a', to_week: 'b' },
    surfaces: [{ model_id: 'x', name: 'X', role: 'scored' }, { model_id: 'y', name: 'Y', role: 'observed' }],
    rows: [{ name: '가', slug: 'ga', cells: [{ model_id: 'x', trials: 8, mentions: m }, { model_id: 'y', trials: 99, mentions: 99 }] }],
  })
  const c = shrink('k', '분야', d(3))
  assert.deepEqual([c.ai, c.brands[0].m, c.brands[0].n], [['X'], 3, 8])
  assert.throws(() => shrink('k', '분야', d(9)))
})
