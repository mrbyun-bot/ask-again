import { find, guess, rate, tier, unknown } from './core.js'

const $ = (id) => document.getElementById(id)
const { up, key } = document.body.dataset
const loading = fetch(`${up}data.json`).then((r) => { if (!r.ok) throw new Error(r.status); return r.json() })
let data, q, text = '', ai = -1

const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n }
const day = (s) => { const [, m, d] = s.split('-'); return `${+m}월 ${+d}일` }
const brandUrl = (b) => `https://www.genrank.com/ko-kr/e/${encodeURIComponent(b.slug)}`
const join = (list) => list.map((b) => b.name).join(', ')

const POINTS = [
  ['software-', '가격, 쓸 수 있는 기기, 자료를 다른 앱으로 옮기는 방법'],
  ['services-financial', '연회비, 혜택을 받는 조건, 월 한도'],
  ['services-', '비용, 추가금이 붙는 경우, 문제가 생겼을 때 보상'],
  ['products-pets', '가격, 원료와 성분, 맞지 않는 경우'],
  ['products-baby-diapering', '가격, 원료와 성분, 맞지 않는 경우'],
  ['', '가격, 유지비, 고장 났을 때 수리받는 방법'],
]

function row(b, r) {
  const n = Math.round(r.p * 10), lo = Math.floor(r.lo * 10), hi = Math.ceil(r.hi * 10)
  const ticks = el('span', { className: 'ticks', ariaHidden: 'true' })
  for (let i = 0; i < 10; i++) ticks.append(el('i', { className: i < n ? 'on' : i < hi ? 'may' : '' }))
  const times = n === 0 ? '10번에 1번도 어려움' : `약 ${n}번`
  return el('li', {}, el('a', { href: brandUrl(b), textContent: b.name }), el('span', { className: 'times', textContent: times }), ticks,
    el('small', { textContent: `답변 ${r.n}건 중 ${r.m}건에 나옴. 우연을 감안하면 10번 중 ${lo}~${hi}번` }))
}

function draw() {
  const hits = find(text, q.brands)
  const seen = [...new Set(hits.map((h) => h.i))].map((i) => ({ b: q.brands[i], r: rate(q, q.brands[i], ai) }))
  const often = seen.filter((x) => tier(x.r.p) === 'often')
  const all = q.brands.map((b) => ({ b, r: rate(q, b, ai) }))

  $('verdict').textContent = !seen.length ? '이 질문의 기록에 있는 이름을 찾지 못했습니다'
    : often.length === seen.length ? `${seen.length > 1 ? `${seen.length}개 모두` : '찾은 이름 1개는'} 다시 물어도 절반 넘게 나옵니다`
    : often.length ? `${seen.length}개 중 ${often.length}개만 다시 물어도 절반 넘게 나옵니다`
    : `${seen.length > 1 ? `${seen.length}개 모두` : '찾은 이름 1개는'} 다시 물으면 안 나올 때가 더 많습니다`

  const paper = $('paper'); paper.replaceChildren(); let at = 0
  for (const h of hits) {
    const r = rate(q, q.brands[h.i], ai)
    paper.append(text.slice(at, h.from), el('mark', { className: tier(r.p), title: `10번 중 약 ${Math.round(r.p * 10)}번`, textContent: text.slice(h.from, h.to) }))
    at = h.to
  }
  paper.append(text.slice(at))

  $('basis').textContent = `위 질문을 ${ai < 0 ? `AI ${q.ai.length}곳` : q.ai[ai].name}에 ${ai < 0 ? q.n : q.ai[ai].n}번 물은 기록입니다(${day(q.from)} 주부터 ${day(q.to)} 주까지). 빗금은 우연에 따라 달라질 수 있는 폭입니다.`
  $('names').replaceChildren(...seen.sort((a, b) => b.r.p - a.r.p).map((x) => row(x.b, x.r)))

  const lost = unknown(text, hits)
  $('lost').replaceChildren(...(lost.length ? [el('h3', { textContent: '기록에서 찾지 못한 이름' }),
    el('p', { textContent: `${lost.join(', ')}. 이 질문에서 많이 나온 이름 ${q.brands.length}개 안에 없습니다. 드물게 나오는 이름이거나 표기가 다를 수 있습니다. 없는 이름을 AI가 지어냈을 수도 있으니, 실제로 있는지부터 확인해 보세요.` })] : []))

  const missed = all.filter((x) => tier(x.r.p) !== 'rare' && !seen.some((s) => s.b === x.b)).sort((a, b) => b.r.p - a.r.p).slice(0, 3)
  $('missed').replaceChildren(...(missed.length ? [el('h3', { textContent: '이 답에는 없지만 다른 때 나온 이름' }),
    el('ol', { className: 'names' }, ...missed.map((x) => row(x.b, x.r)))] : []))

  const short = [...seen, ...missed].sort((a, b) => b.r.p - a.r.p).slice(0, 5).map((x) => x.b)
  $('next').textContent = `${q.cat} 고르는 중이야. 내 조건은 "${q.text}"와 같아. 비교할 이름: ${join(short)}. ${POINTS.find(([k]) => q.key.startsWith(k))[1]}, 단점으로 나눠서 비교해 줘. 근거가 된 주소를 함께 적고, 확인하지 못한 내용은 모른다고 써 줘.`
  $('source').textContent = `GenRank.com에서 ${q.cat} 원문 보기`
  $('source').href = `https://www.genrank.com/ko-kr/c/${encodeURIComponent(q.key)}`
}

function choose(x) {
  q = x; ai = -1
  $('cat').value = q.slug
  $('ai').replaceChildren(new Option('모든 AI', -1), ...q.ai.map((a, i) => new Option(a.name, i)))
}

async function submit(event) {
  event?.preventDefault()
  $('message').textContent = ''
  text = $('text').value.trim()
  if (!text) { $('message').textContent = 'AI에게 받은 답을 먼저 붙여 넣어 주세요.'; $('text').focus(); return }
  try { data = await loading } catch { $('message').textContent = '기록을 불러오지 못했습니다. 잠시 뒤 새로 고쳐 주세요.'; return }
  if (!$('cat').options.length) for (const c of new Set(data.questions.map((x) => x.cat))) {
    $('cat').append(el('optgroup', { label: c }, ...data.questions.filter((x) => x.cat === c).map((x) => new Option(x.text, x.slug))))
  }
  const found = data.questions.find((x) => x.slug === key) ?? guess($('asked').value, text, data.questions)
  if (!found) {
    $('result').hidden = true
    $('message').textContent = `가까운 질문을 찾지 못했습니다. 지금은 아래 질문 ${data.questions.length}개만 견줄 수 있습니다.`
    return
  }
  choose(found); draw()
  $('result').hidden = false
  $('result').focus({ preventScroll: true })
  $('result').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
}

$('ask').addEventListener('submit', submit)
$('cat').addEventListener('change', (e) => { choose(data.questions.find((x) => x.slug === e.target.value)); draw() })
$('ai').addEventListener('change', (e) => { ai = Number(e.target.value); draw() })
$('example').addEventListener('click', async () => {
  try { data = await loading } catch { $('message').textContent = '기록을 불러오지 못했습니다. 잠시 뒤 새로 고쳐 주세요.'; return }
  const x = data.questions.find((x) => x.slug === key) ?? data.questions[0], b = x.brands
  const p = [b[0], b[Math.floor(b.length * 0.3)], b[Math.floor(b.length * 0.6)], b[b.length - 1]]
  $('asked').value = x.text
  $('text').value = `(예시로 만든 글) 이런 제품이 있습니다.\n\n${p.map((b, i) => `${i + 1}. ${b.name}`).join('\n')}`
  submit()
})
$('copy').addEventListener('click', async () => {
  let done = true
  try { await navigator.clipboard.writeText($('next').textContent) } catch { done = false; getSelection().selectAllChildren($('next')) }
  $('copy').textContent = done ? '복사했습니다' : '글을 골라 두었습니다. 직접 복사해 주세요'
  setTimeout(() => { $('copy').textContent = '질문 복사하기' }, 2500)
})
