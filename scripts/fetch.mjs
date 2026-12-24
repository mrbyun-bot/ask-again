// 고른 분야에서 사람들이 많이 묻는 질문의 4주 기록을 받습니다. 키는 환경 변수로만 받습니다.
// 하루 한도에 닿으면 받은 데까지 저장하고, 다음 날 남은 질문을 이어서 받습니다.
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { plan, shrink } from './lib.mjs'

const BASE = 'https://www.genrank.com/api/v2'
const KEY = process.env.GENRANK_API_KEY
if (!KEY) { console.error('GENRANK_API_KEY가 없습니다. README의 "직접 돌려 보기"를 봐 주세요.'); process.exit(1) }
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const json = async (f, d) => { try { return JSON.parse(await readFile(f, 'utf8')) } catch (e) { if (e.code === 'ENOENT') return d; throw e } }
const save = (f, d) => writeFile(f, JSON.stringify(d, null, 1) + '\n')
class Quota extends Error {}
let calls = 0

async function get(path, params = {}) {
  const url = new URL(BASE + path)
  url.search = new URLSearchParams({ language: 'ko', ...params })
  for (let n = 1; ; n++) {
    if (calls++) await wait(6300) // 분당 10건 한도
    const res = await fetch(url, { headers: { Authorization: `Bearer ${KEY}` }, signal: AbortSignal.timeout(30000) })
    if (res.ok) return res.json()
    const body = await res.json().catch(() => ({}))
    if (body.code === 'QUOTA_EXCEEDED') throw new Quota()
    if (!(res.status === 429 || res.status >= 500) || n === 4) throw new Error(`${res.status} ${body.code ?? ''}`)
    await wait((Number(res.headers.get('retry-after')) || n * 10) * 1000)
  }
}

const today = new Date().toISOString().slice(0, 10)
const { categories, perCategory } = await json('categories.json')
await mkdir('data', { recursive: true })
const lists = await json('data/questions.json', []), have = await json('data/latest.json', { source: 'GenRank.com', questions: [] })
let got = 0
try {
  for (const [key, name] of Object.entries(categories)) {
    if (lists.some((l) => l.key === key)) continue
    const { questions } = await get(`/categories/${key}/questions`, { limit: 200 })
    const open = questions.filter((q) => q.status === 'active' && !q.region_id && q.gate?.published && q.weeks_measured >= 4)
    open.sort((a, b) => (b.rank?.score ?? 0) - (a.rank?.score ?? 0))
    lists.push({ key, name, questions: open.slice(0, 8).map((q) => q.slug) })
    console.log(`${name}: 쓸 수 있는 질문 ${open.length}개`)
    await save('data/questions.json', lists)
  }
  for (const job of plan(lists, have.questions, today, perCategory)) {
    try {
      const q = shrink(job, await get(`/questions/${encodeURIComponent(job.slug)}/results`), today)
      const i = have.questions.findIndex((x) => x.slug === q.slug)
      i < 0 ? have.questions.push(q) : (have.questions[i] = q)
      got++
      console.log(`${q.cat} | ${q.text} | 답변 ${q.n}건, 이름 ${q.brands.length}개`)
    } catch (e) { if (e instanceof Quota) throw e; console.log(`건너뜀: ${job.slug} (${e.message})`) }
  }
} catch (e) { if (!(e instanceof Quota)) throw e; console.log('오늘 한도를 다 써서 여기까지 저장합니다') }
if (got) { have.fetched = today; await save('data/latest.json', have) }
console.log(`새로 받은 질문 ${got}개, 모두 ${have.questions.length}개, 요청 ${calls}건`)
