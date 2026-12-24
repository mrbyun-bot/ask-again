// data/latest.json으로 정적 사이트를 만듭니다. 분야마다 검색엔진이 읽을 수 있는 쪽을 하나씩 둡니다.
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { rate, tier } from '../site/core.js'
import { sample } from './sample.mjs'

const SITE = 'https://mrbyun-bot.github.io/ask-again/'
const useSample = process.argv.includes('--sample')
const data = useSample ? sample : JSON.parse(await readFile('data/latest.json', 'utf8'))
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
const day = (s) => { const [, m, d] = s.split('-'); return `${+m}월 ${+d}일` }
const word = { often: '절반 넘게 나옴', some: '가끔 나옴', rare: '거의 안 나옴' }
const cats = [...new Set(data.questions.map((q) => q.cat))]
const path = (q) => `q/${q.slug}/`

const links = (now, up) => cats.map((c) => `<h3>${esc(c)}</h3>\n` + data.questions.filter((q) => q.cat === c).map((q) => q === now
  ? `<b aria-current="page">${esc(q.text)}</b>` : `<a href="${up}${path(q).split('/').map(encodeURIComponent).join('/')}">${esc(q.text)}</a>`).join('\n')).join('\n')

// 순위표가 되지 않도록 10개만, 많이 나온 차례가 아니라 이름 차례로 싣습니다.
function table(q) {
  const rows = q.brands.slice(0, 10).sort((a, b) => a.name.localeCompare(b.name, 'ko')).map((b) => {
    const r = rate(q, b)
    return `<tr><th scope="row"><a href="https://www.genrank.com/ko-kr/e/${encodeURIComponent(b.slug)}">${esc(b.name)}</a></th><td>${r.n}번 중 ${r.m}번</td><td>${word[tier(r.p)]}</td></tr>`
  }).join('\n')
  return `<section class="record"><h2>이 질문을 ${q.n}번 물었을 때</h2>
<p>${day(q.from)} 주부터 ${day(q.to)} 주까지 AI ${q.ai.length}곳(${q.ai.map((a) => esc(a.name)).join(', ')})에 물은 기록입니다. 자주 나온 이름 가운데 10개까지만 이름 차례로 싣습니다.</p>
<table><thead><tr><th scope="col">이름</th><th scope="col">나온 횟수</th><th scope="col">다시 물으면</th></tr></thead><tbody>
${rows}
</tbody></table><p><a href="https://www.genrank.com/ko-kr/c/${encodeURIComponent(q.key)}">GenRank.com에서 ${esc(q.cat)} 순위와 답변 원문 보기</a></p></section>`
}

const tpl = await readFile('site/page.html', 'utf8')
function page({ title, desc, at, up, h1, lead, q }) {
  const v = { title: esc(title), desc: esc(desc), url: SITE + encodeURI(at), up, h1, lead: esc(lead), key: esc(q?.slug ?? ''), asked: esc(q?.text ?? ''),
    record: q ? table(q) : '', links: links(q, up), fetched: day(data.fetched), count: data.questions.length,
    notice: data.sample ? '<p class="sample">지금 보이는 이름과 숫자는 화면 확인용으로 지어낸 것입니다.</p>' : '',
    robots: data.sample ? '<meta name="robots" content="noindex">' : '' }
  return tpl.replace(/\{\{(\w+)\}\}/g, (_, k) => { if (!(k in v)) throw new Error(`빈칸: ${k}`); return v[k] })
}

await rm('dist', { recursive: true, force: true })
await mkdir('dist/q', { recursive: true })
for (const f of ['core.js', 'app.js', 'style.css', 'icon.svg']) await cp(`site/${f}`, `dist/${f}`)
await cp('site/og.png', 'dist/og.png').catch(() => {})
await writeFile('dist/data.json', JSON.stringify(data))
await writeFile('dist/index.html', page({ title: '다시 물으면: AI가 추천한 그 이름, 또 나올까요?', at: '', up: './',
  desc: 'AI가 추천해 준 답을 붙여 넣으면, 다시 물었을 때도 나올 이름과 이번에만 나온 이름을 갈라 보여 줍니다.',
  h1: 'AI가 추천한 그 이름,<br>다시 물어도 나올까요?', lead: '받은 답을 붙여 넣으세요. 다시 물어도 나올 이름은 진하게, 이번에만 나왔을 이름은 흐리게 바꿔 드립니다.' }))
for (const q of data.questions) {
  await mkdir(`dist/${path(q)}`, { recursive: true })
  await writeFile(`dist/${path(q)}index.html`, page({ q, at: path(q), up: '../../',
    title: `"${q.text}" 다시 물으면 또 나오는 이름`,
    desc: `"${q.text}"라고 AI에게 ${q.n}번 물었을 때 자주 나온 이름과 어쩌다 나온 이름을 횟수로 보여 줍니다.`,
    h1: `“${esc(q.text)}”<br>다시 물어도 같은 답일까요?`, lead: '이 질문으로 받은 답을 붙여 넣으세요. 다시 물어도 나올 이름은 진하게, 이번에만 나왔을 이름은 흐리게 바꿔 드립니다.' }))
}
const urls = ['', ...data.questions.map((q) => encodeURI(path(q)))]
await writeFile('dist/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map((u) => `<url><loc>${SITE}${u}</loc><lastmod>${data.fetched}</lastmod></url>`).join('')}</urlset>\n`)
await writeFile('dist/robots.txt', `User-agent: *\nAllow: /\nSitemap: ${SITE}sitemap.xml\n`)
console.log(`질문 ${data.questions.length}개로 만들었습니다${useSample ? ' (지어낸 자료)' : ''}`)
