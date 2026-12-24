import { find, guess, rate, tier, unknown } from './core.js'

const $ = (id) => document.getElementById(id)
const { up, key } = document.body.dataset
const loading = fetch(`${up}data.json`).then((r) => { if (!r.ok) throw new Error(r.status); return r.json() })
let data, cat, text = '', ai = -1

const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n }
const day = (s) => { const [, m, d] = s.split('-'); return `${+m}월 ${+d}일` }
const brandUrl = (b) => `https://www.genrank.com/ko-kr/e/${encodeURIComponent(b.slug)}`
const join = (list) => list.map((b) => b.name).join(', ')

function row(b, r) {
  const n = Math.round(r.p * 10), lo = Math.floor(r.lo * 10), hi = Math.ceil(r.hi * 10)
  const ticks = el('span', { className: 'ticks', ariaHidden: 'true' })
  for (let i = 0; i < 10; i++) ticks.append(el('i', { className: i < n ? 'on' : i < hi ? 'may' : '' }))
  const times = n === 0 ? '10번에 1번도 어려움' : `약 ${n}번`
  return el('li', {}, el('a', { href: brandUrl(b), textContent: b.name }), el('span', { className: 'times', textContent: times }), ticks,
    el('small', { textContent: `답변 ${r.n}건 중 ${r.m}건에 나옴. 우연을 감안하면 10번 중 ${lo}~${hi}번` }))
}

function draw() {
  const hits = find(text, cat.brands)
  const seen = [...new Set(hits.map((h) => h.i))].map((i) => ({ b: cat.brands[i], r: rate(cat.brands[i], ai) })).filter((x) => x.r)
  const often = seen.filter((x) => tier(x.r.p) === 'often')
  const all = cat.brands.map((b) => ({ b, r: rate(b, ai) })).filter((x) => x.r)

  $('verdict').textContent = !seen.length ? `${cat.name} 기록에서 아는 이름을 찾지 못했습니다`
    : often.length === seen.length ? `${seen.length > 1 ? `${seen.length}개 모두` : '찾은 이름 1개는'} 다시 물어도 절반 넘게 나옵니다`
    : often.length ? `${seen.length}개 중 ${often.length}개만 다시 물어도 절반 넘게 나옵니다`
    : `${seen.length > 1 ? `${seen.length}개 모두` : '찾은 이름 1개는'} 다시 물으면 안 나올 때가 더 많습니다`

  const paper = $('paper'); paper.replaceChildren(); let at = 0
  for (const h of hits) {
    const r = rate(cat.brands[h.i], ai)
    paper.append(text.slice(at, h.from), r ? el('mark', { className: tier(r.p), title: `10번 중 약 ${Math.round(r.p * 10)}번`, textContent: text.slice(h.from, h.to) }) : text.slice(h.from, h.to))
    at = h.to
  }
  paper.append(text.slice(at))

  const n = Math.max(0, ...all.map((x) => x.r.n))
  $('basis').textContent = `${cat.name} 분야 질문에 대한 답변 ${n}건 기준입니다(${ai < 0 ? `AI ${cat.ai.length}곳` : cat.ai[ai]}, ${day(cat.from)} 주부터 ${day(cat.to)} 주까지). 빗금은 우연에 따라 달라질 수 있는 폭입니다.`
  $('names').replaceChildren(...seen.sort((a, b) => b.r.p - a.r.p).map((x) => row(x.b, x.r)))

  const lost = unknown(text, hits)
  $('lost').replaceChildren(...(lost.length ? [el('h3', { textContent: '기록에서 찾지 못한 이름' }),
    el('p', { textContent: `${lost.join(', ')}. 이 분야에서 많이 나온 ${cat.brands.length}개 안에 없습니다. 드물게 나오는 이름이거나, 없는 이름을 AI가 지어냈을 수도 있으니 실제로 있는지부터 확인해 보세요.` })] : []))

  const missed = all.filter((x) => tier(x.r.p) !== 'rare' && !seen.some((s) => s.b === x.b)).sort((a, b) => b.r.p - a.r.p).slice(0, 3)
  $('missed').replaceChildren(...(missed.length ? [el('h3', { textContent: '이 답에는 없지만 자주 나오는 이름' }),
    el('ol', { className: 'names' }, ...missed.map((x) => row(x.b, x.r)))] : []))

  const short = [...seen, ...missed].sort((a, b) => b.r.p - a.r.p).slice(0, 5).map((x) => x.b)
  $('next').textContent = `${cat.name} 고르는 중이야. 비교할 이름: ${join(short)}. 가격, 유지비, 고장 났을 때 수리받는 방법, 단점으로 나눠서 비교해 줘. 근거가 된 주소를 함께 적고, 확인하지 못한 내용은 모른다고 써 줘.`
  $('source').textContent = `GenRank.com에서 ${cat.name} 원문 보기`
  $('source').href = `https://www.genrank.com/ko-kr/c/${encodeURIComponent(cat.key)}`
}

function setCat(c) {
  cat = c; ai = -1
  $('cat').value = c.key
  $('ai').replaceChildren(new Option('모든 AI', -1), ...c.ai.map((n, i) => new Option(n, i)))
}

async function submit(event) {
  event?.preventDefault()
  $('message').textContent = ''
  text = $('text').value.trim()
  if (!text) { $('message').textContent = 'AI에게 받은 답을 먼저 붙여 넣어 주세요.'; $('text').focus(); return }
  try { data = await loading } catch { $('message').textContent = '기록을 불러오지 못했습니다. 잠시 뒤 새로 고쳐 주세요.'; return }
  if (!$('cat').options.length) $('cat').append(...data.categories.map((c) => new Option(c.name, c.key)))
  const found = guess(text, data.categories) ?? data.categories.find((c) => c.key === key)
  if (!found) {
    $('result').hidden = true
    $('message').textContent = `아는 이름이나 분야를 찾지 못했습니다. 지금은 ${data.categories.length}개 분야만 볼 수 있습니다. 아래 목록에 있는지 봐 주세요.`
    return
  }
  setCat(found); draw()
  $('result').hidden = false
  $('result').focus({ preventScroll: true })
  $('result').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
}

$('ask').addEventListener('submit', submit)
$('cat').addEventListener('change', (e) => { setCat(data.categories.find((c) => c.key === e.target.value)); draw() })
$('ai').addEventListener('change', (e) => { ai = Number(e.target.value); draw() })
$('example').addEventListener('click', async () => {
  try { data = await loading } catch { $('message').textContent = '기록을 불러오지 못했습니다. 잠시 뒤 새로 고쳐 주세요.'; return }
  const c = data.categories.find((x) => x.key === key) ?? data.categories[0], b = c.brands
  const p = [b[0], b[Math.floor(b.length * 0.3)], b[Math.floor(b.length * 0.6)], b[b.length - 1]]
  $('text').value = `(예시로 만든 글) ${c.name} 추천 네 가지입니다.\n\n1. ${p[0].name}: 가장 무난한 선택입니다.\n2. ${p[1].name}: 비슷한 값에서 견줘 볼 만합니다.\n3. ${p[2].name}: 써 본 사람이 많지는 않습니다.\n4. ${p[3].name}: 값이 가장 눈에 띕니다.`
  submit()
})
$('copy').addEventListener('click', async () => {
  let done = true
  try { await navigator.clipboard.writeText($('next').textContent) } catch { done = false; getSelection().selectAllChildren($('next')) }
  $('copy').textContent = done ? '복사했습니다' : '글을 골라 두었습니다. 직접 복사해 주세요'
  setTimeout(() => { $('copy').textContent = '질문 복사하기' }, 2500)
})
