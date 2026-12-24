// data/latest.json으로 정적 사이트를 만듭니다. 분야마다 검색엔진이 읽을 수 있는 쪽을 하나씩 둡니다.
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { rate, tier } from '../site/core.js'
import { sample } from './sample.mjs'

const SITE = 'https://mrbyun-bot.github.io/ask-again/'
const useSample = process.argv.includes('--sample')
const data = useSample ? sample : JSON.parse(await readFile('data/latest.json', 'utf8'))
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
const day = (s) => { const [, m, d] = s.split('-'); return `${+m}월 ${+d}일` }
const catUrl = (c) => `https://www.genrank.com/ko-kr/c/${encodeURIComponent(c.key)}`
const word = { often: '절반 넘게 나옴', some: '가끔 나옴', rare: '거의 안 나옴' }

const links = (now, up) => data.categories.map((c) => c === now
  ? `<b aria-current="page">${esc(c.name)}</b>` : `<a href="${up}c/${esc(c.key)}/">${esc(c.name)}</a>`).join('\n')

// 순위표가 되지 않도록 10개만, 많이 나온 차례가 아니라 이름 차례로 싣습니다.
function table(c) {
  const rows = c.brands.slice(0, 10).sort((a, b) => a.name.localeCompare(b.name, 'ko')).map((b) => {
    const r = rate(b)
    return `<tr><th scope="row"><a href="https://www.genrank.com/ko-kr/e/${encodeURIComponent(b.slug)}">${esc(b.name)}</a></th><td>${r.n}번 중 ${r.m}번</td><td>${Math.round(r.p * 100)}%</td><td>${word[tier(r.p)]}</td></tr>`
  }).join('\n')
  return `<section class="record"><h2>${esc(c.name)} 추천을 물었을 때 나온 이름</h2>
<p>${day(c.from)} 주부터 ${day(c.to)} 주까지 AI ${c.ai.length}곳(${c.ai.map(esc).join(', ')})이 이 분야 질문에 답한 ${c.brands[0].n}건을 셌습니다. 자주 나온 이름 가운데 10개까지만 이름 차례로 싣습니다. 순위는 GenRank.com에서 봐 주세요.</p>
<table><thead><tr><th scope="col">이름</th><th scope="col">나온 횟수</th><th scope="col">비율</th><th scope="col">다시 물으면</th></tr></thead><tbody>
${rows}
</tbody></table><p><a href="${catUrl(c)}">GenRank.com에서 ${esc(c.name)} 순위와 질문 원문 보기</a></p></section>`
}

const tpl = await readFile('site/page.html', 'utf8')
function page({ title, desc, path, up, h1, lead, c }) {
  const v = { title: esc(title), desc: esc(desc), url: SITE + path, up, h1, lead: esc(lead), key: esc(c?.key ?? ''),
    record: c ? table(c) : '', links: links(c, up), fetched: day(data.fetched), count: data.categories.length,
    notice: data.sample ? '<p class="sample">지금 보이는 이름과 숫자는 화면 확인용으로 지어낸 것입니다.</p>' : '',
    robots: data.sample ? '<meta name="robots" content="noindex">' : '' }
  return tpl.replace(/\{\{(\w+)\}\}/g, (_, k) => { if (!(k in v)) throw new Error(`빈칸: ${k}`); return v[k] })
}

await rm('dist', { recursive: true, force: true })
await mkdir('dist/c', { recursive: true })
for (const f of ['core.js', 'app.js', 'style.css', 'icon.svg']) await cp(`site/${f}`, `dist/${f}`)
await cp('site/og.png', 'dist/og.png').catch(() => {})
await writeFile('dist/data.json', JSON.stringify(data))
await writeFile('dist/index.html', page({ title: '다시 물으면: AI가 추천한 그 이름, 또 나올까요?', path: '', up: './',
  desc: 'AI가 추천해 준 답을 붙여 넣으면, 다시 물었을 때도 나올 이름과 이번에만 나온 이름을 갈라 보여 줍니다.',
  h1: 'AI가 추천한 그 이름,<br>다시 물어도 나올까요?', lead: '받은 답을 붙여 넣으세요. 다시 물어도 나올 이름은 진하게, 이번에만 나왔을 이름은 흐리게 바꿔 드립니다.' }))
for (const c of data.categories) {
  await mkdir(`dist/c/${c.key}`, { recursive: true })
  await writeFile(`dist/c/${c.key}/index.html`, page({ c, path: `c/${c.key}/`, up: '../../',
    title: `${c.name} AI 추천, 다시 물으면 또 나오는 이름 | 다시 물으면`,
    desc: `AI에게 ${c.name} 추천을 물었을 때 4주 동안 자주 나온 이름과 어쩌다 나온 이름을 횟수로 보여 줍니다.`,
    h1: `${esc(c.name)} 추천,<br>다시 물어도 나올까요?`, lead: `AI에게 받은 ${c.name} 추천을 붙여 넣으세요. 다시 물어도 나올 이름은 진하게, 이번에만 나왔을 이름은 흐리게 바꿔 드립니다.` }))
}
const urls = ['', ...data.categories.map((c) => `c/${c.key}/`)]
await writeFile('dist/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map((u) => `<url><loc>${SITE}${u}</loc><lastmod>${data.fetched}</lastmod></url>`).join('')}</urlset>\n`)
await writeFile('dist/robots.txt', `User-agent: *\nAllow: /\nSitemap: ${SITE}sitemap.xml\n`)
console.log(`분야 ${data.categories.length}개로 만들었습니다${useSample ? ' (지어낸 자료)' : ''}`)
