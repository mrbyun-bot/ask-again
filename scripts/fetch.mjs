// 고른 분야의 4주 측정값만 받아 data/latest.json에 저장합니다. 키는 환경 변수로만 받습니다.
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { normalize, shrink } from './lib.mjs'

const BASE = 'https://www.genrank.com/api/v2'
const KEY = process.env.GENRANK_API_KEY
if (!KEY) { console.error('GENRANK_API_KEY가 없습니다. README의 "직접 돌려 보기"를 봐 주세요.'); process.exit(1) }
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

async function get(path, params = {}) {
  const url = new URL(BASE + path)
  url.search = new URLSearchParams({ language: 'ko', ...params })
  for (let n = 1; ; n++) {
    const res = await fetch(url, { headers: { Authorization: `Bearer ${KEY}` }, signal: AbortSignal.timeout(30000) })
    if (res.ok) return res.json()
    const body = await res.json().catch(() => ({}))
    const retry = (res.status === 429 && body.code !== 'QUOTA_EXCEEDED') || res.status >= 500
    if (!retry || n === 4) throw new Error(`${path}: ${res.status} ${body.code ?? ''}`)
    await wait((Number(res.headers.get('retry-after')) || n * 10) * 1000)
  }
}

// 이름이 똑같은 분야를 먼저 고르고, 없으면 이름이 들어간 분야 중 질문이 가장 많은 것을 고릅니다.
export function pick(names, all) {
  const chosen = new Map(), missing = []
  for (const name of names) {
    const q = normalize(name)
    const free = all.filter((c) => !chosen.has(c.key) && c.questions > 0)
    const hit = free.find((c) => normalize(c.name_ko) === q)
      ?? free.filter((c) => normalize(c.name_ko).includes(q)).sort((a, b) => b.questions - a.questions)[0]
    hit ? chosen.set(hit.key, hit.name_ko) : missing.push(name)
  }
  return { chosen, missing }
}

const { names } = JSON.parse(await readFile('categories.json', 'utf8'))
const { categories } = await get('/categories')
const { chosen, missing } = pick(names, categories)
if (missing.length) console.log('찾지 못한 분야:', missing.join(', '))

const out = []
for (const [key, name] of chosen) {
  await wait(6500) // 기본 한도(분당 10회) 안에서 받습니다.
  try {
    const c = shrink(key, name, await get(`/categories/${key}/matrix`, { limit: 30 }))
    if (c.brands.length < 5) { console.log(`건너뜀(이름이 5개 미만): ${name}`); continue }
    out.push(c)
    console.log(`${name}: 이름 ${c.brands.length}개, 답변 ${c.brands[0].n}건`)
  } catch (e) { console.log(`건너뜀: ${name} (${e.message})`) }
}
// 반쪽짜리 결과로 덮어쓰지 않습니다.
if (out.length < 10) throw new Error(`받은 분야가 ${out.length}개뿐이라 저장하지 않았습니다`)
await mkdir('data', { recursive: true })
await writeFile('data/latest.json', JSON.stringify({ source: 'GenRank.com', fetched: new Date().toISOString().slice(0, 10), categories: out }) + '\n')
console.log(`저장: 분야 ${out.length}개`)
