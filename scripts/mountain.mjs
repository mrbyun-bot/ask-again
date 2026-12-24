// 「몇 층짜리 산」이 쓰는 산 질문 5개를 받습니다. 답변 전문은 저장하지 않고, 부른 이름과 무엇을 말했는지만 남깁니다.
import { mkdir, writeFile } from 'node:fs/promises'
import { read } from './mountain-lib.mjs'
const KEY = process.env.GENRANK_API_KEY
if (!KEY) { console.error('GENRANK_API_KEY가 없습니다'); process.exit(1) }
const SLUGS = ['mountain-trails-beginners-ko', 'mountains-hiking-ko', 'travel-mountains-best-general', 'travel-mountains-best-general-2', 'hiking-destinations-breathtaking-ko']
const questions = []
for (const slug of SLUGS) {
  await new Promise((r) => setTimeout(r, 6300))
  const r = await fetch(`https://www.genrank.com/api/v2/questions/${slug}/results?language=ko`, { headers: { Authorization: `Bearer ${KEY}` }, signal: AbortSignal.timeout(30000) })
  if (!r.ok) throw new Error(`${slug} ${r.status}`)
  const d = await r.json()
  questions.push({ slug, text: d.question.text, week: d.week_start, answers: d.responses.map((x) => ({ ai: x.model_id, names: x.entities.map((e) => e.name), ...read(x.response_text ?? '', x.entities.map((e) => e.name)) })) })
}
await mkdir('data', { recursive: true })
await writeFile('data/mountain.json', JSON.stringify({ source: 'GenRank.com', fetched: new Date().toISOString().slice(0, 10), questions }, null, 1) + '\n')
console.log(questions.map((q) => `${q.text} 답변 ${q.answers.length}개`).join('\n'))
