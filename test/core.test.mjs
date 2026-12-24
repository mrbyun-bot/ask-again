import test from 'node:test'
import assert from 'node:assert/strict'
import { find, guess, rate, tier, unknown } from '../site/core.js'
import { choose, plan, shrink } from '../scripts/lib.mjs'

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
test('물은 문장과 답의 이름으로 가까운 질문을 고릅니다', () => {
  const qs = [{ text: '조용한 청소기 추천해 줘', brands: [B('하나둘')] }, { text: '강아지 사료 추천해 줘', brands: [B('셋넷'), B('다섯')] }]
  assert.equal(guess('', '셋넷 다섯 하나둘', qs).text, qs[1].text)
  assert.equal(guess('조용한 청소기 뭐가 좋아?', '모르는 이름', qs).text, qs[0].text)
  assert.equal(guess('', '아무것도 없음', qs), null)
})
test('기록에 없는 목록 이름을 알립니다', () => {
  const t = '1. 가나전자: 조용함\n2. 모르는곳 - 저렴함\n- 필터는 자주 바꾸세요.'
  assert.deepEqual(unknown(t, find(t, [B('가나전자')])), ['모르는곳'])
})
test('비율과 구간', () => {
  const q = { n: 10, ai: [{ n: 4 }] }, r = rate(q, { m: 5, by: [4] })
  assert.equal(r.p, 0.5); assert.ok(r.lo > 0.23 && r.lo < 0.24 && r.hi > 0.76 && r.hi < 0.77)
  assert.equal(rate(q, { m: 5, by: [4] }, 0).p, 1)
  assert.deepEqual([0.5, 0.2, 0.19].map(tier), ['often', 'some', 'rare'])
})
const res = (m) => ({
  question: { slug: 'q', text: '질문' }, models: [{ model_id: 'x', name: 'X', weight: 1 }, { model_id: 'y', name: 'Y', weight: 1 }, { model_id: 'z', name: 'Z', weight: 0 }],
  entities: ['a', 'b', 'c'].map((id) => ({ id, slug: id, name: id })),
  cells_4w: { from_week: '2026-11-29', to_week: '2026-12-20', cells: [
    { model_id: 'x', entity_id: 'a', trials: 4, mentions: m }, { model_id: 'x', entity_id: 'b', trials: 4, mentions: 1 }, { model_id: 'x', entity_id: 'c', trials: 4, mentions: 1 },
    { model_id: 'y', entity_id: 'a', trials: 8, mentions: 2 }, { model_id: 'z', entity_id: 'a', trials: 99, mentions: 99 }] },
})
test('질문 기록을 줄일 때 안 나온 AI의 답변 수도 세고, 관찰용 AI는 뺍니다', () => {
  const q = shrink({ key: 'k', name: '분야' }, res(3), '2026-12-24')
  assert.equal(q.n, 12); assert.deepEqual(q.ai, [{ name: 'X', n: 4 }, { name: 'Y', n: 8 }])
  assert.deepEqual(q.brands.map((b) => [b.name, b.m, b.by]), [['a', 5, [3, 2]], ['b', 1, [1, 0]], ['c', 1, [1, 0]]])
  assert.throws(() => shrink({}, res(9), '2026-12-24'))
})
test('못 받은 질문부터 분야를 돌아가며 받습니다', () => {
  const l = [{ key: 'a', questions: ['a1', 'a2'] }, { key: 'b', questions: ['b1', 'b2'] }]
  const have = [{ slug: 'a1', fetched: '2026-12-23' }, { slug: 'b1', fetched: '2026-12-10' }]
  assert.deepEqual(plan(l, have, '2026-12-24', 2).map((j) => j.slug), ['a2', 'b2', 'b1'])
})
test('지역 질문과 끝난 질문은 빼고, 공개된 질문을 먼저 고릅니다', () => {
  const q = (slug, o) => ({ slug, status: 'active', region_id: null, weeks_measured: 4, ...o })
  assert.deepEqual(choose([q('a'), q('b', { gate: { published: true } }), q('c', { region_id: 'seoul' }), q('d', { status: 'retired' })]).map((x) => x.slug), ['b', 'a'])
  assert.deepEqual(choose([q('a', { region_id: 'kr' }), q('b', { region_id: 'kr' }), q('c', { region_id: 'seoul' })]).map((x) => x.slug), ['a', 'b'])
})
test('한글과 영문 표기를 이어 줍니다', () => {
  assert.deepEqual(names('로얄 캐닌 키튼 말고 로얄캐닌', [B('Royal Canin')]), ['Royal Canin', 'Royal Canin'])
  assert.deepEqual(names('갤럭시 S26 울트라', [B('삼성 갤럭시 S26 울트라')]), ['삼성 갤럭시 S26 울트라'])
  assert.deepEqual(names('Galaxy A375', [B('삼성 갤럭시 A37')]), [])
  assert.deepEqual(names('노션과 원노트', [B('Notion'), B('Microsoft OneNote')]), ['Notion'])
})
test('실제 자료가 있으면 숫자가 서로 맞는지 봅니다', async () => {
  const { readFile } = await import('node:fs/promises')
  const raw = await readFile('data/latest.json', 'utf8').catch(() => null)
  for (const q of raw ? JSON.parse(raw).questions : []) {
    assert.equal(q.ai.reduce((a, x) => a + x.n, 0), q.n)
    for (const b of q.brands) { assert.equal(b.by.reduce((a, x) => a + x, 0), b.m); assert.ok(b.by.every((m, i) => m <= q.ai[i].n)) }
  }
})
