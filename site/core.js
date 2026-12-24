// 붙여 넣은 글에서 이름을 찾고, 다시 나올 비율을 계산합니다. 글은 이 브라우저를 벗어나지 않습니다.
const SKIP = /[\s\-_.·'’"“”®™*]/

function squash(text) {
  let s = ''; const at = []
  for (let i = 0; i < text.length; i++) {
    if (SKIP.test(text[i])) continue
    for (const ch of text[i].normalize('NFKC').toLowerCase()) { s += ch; at.push(i) }
  }
  return { s, at }
}

function aliases(name) {
  const parts = [name, name.replace(/\([^)]*\)/g, '')]
  for (const m of name.matchAll(/\(([^)]+)\)/g)) parts.push(m[1])
  return [...new Set(parts.map((p) => squash(p).s))].filter((p) => p.length >= 2)
}

const LATIN = /[a-z0-9]/
export function find(text, brands) {
  const { s, at } = squash(text)
  const used = new Uint8Array(s.length), hits = []
  const words = brands.flatMap((b, i) => aliases(b.name).map((w) => [w, i])).sort((a, b) => b[0].length - a[0].length)
  for (const [w, i] of words) {
    for (let p = s.indexOf(w); p >= 0; p = s.indexOf(w, p + 1)) {
      const e = p + w.length
      if (used.subarray(p, e).some(Boolean)) continue
      // 영문 이름이 다른 영어 낱말 속에 든 경우는 세지 않습니다. 원문에서 붙어 있는지 봅니다.
      const left = text[at[p] - 1]?.toLowerCase() ?? '', right = text[at[e - 1] + 1]?.toLowerCase() ?? ''
      if ((LATIN.test(w[0]) && LATIN.test(left)) || (LATIN.test(w.at(-1)) && LATIN.test(right))) continue
      // 두 글자 한글 이름은 다른 낱말의 가운데일 수 있어 앞이 한글이면 뺍니다.
      if (w.length <= 2 && /[가-힣]/.test(left)) continue
      used.fill(1, p, e)
      hits.push({ i, from: at[p], to: at[e - 1] + 1 })
    }
  }
  return hits.sort((a, b) => a.from - b.from)
}

const pairs = (t) => { const { s } = squash(t.replace(/추천(해|좀)?\s*(줘|주세요|해줘)?|알려\s*줘|어떤\s*게|좋을까요?|[?!,]/g, ' ')); return new Set(Array.from({ length: Math.max(0, s.length - 1) }, (_, i) => s.slice(i, i + 2))) }

// 물어본 문장이 비슷할수록, 답에 나온 이름이 많이 겹칠수록 가까운 질문입니다.
export function guess(asked, text, questions) {
  const a = pairs(asked), t = pairs(text)
  let best = null
  for (const q of questions) {
    const p = pairs(q.text), share = (x) => (p.size ? [...p].filter((w) => x.has(w)).length / p.size : 0)
    const names = new Set(find(text, q.brands).map((h) => h.i)).size
    const like = a.size ? share(a) : 0
    const score = names + like * 8 + share(t) * 2
    if ((names || like >= 0.3) && (!best || score > best.score)) best = { q, score }
  }
  return best?.q ?? null
}

// 번호나 글머리표로 시작하는데 아는 이름이 없는 줄은 기록에 없는 이름일 수 있어 따로 알립니다.
export function unknown(text, hits) {
  const out = []; let pos = 0
  for (const line of text.split('\n')) {
    const from = pos, to = pos + line.length; pos = to + 1
    const m = line.match(/^\s*(?:\d{1,2}[.)]|[-*•])\s+(.+)$/)
    if (!m || hits.some((h) => h.from >= from && h.from < to)) continue
    const name = m[1].replace(/\*\*/g, '').split(/[:：(—–]|\s-\s/)[0].trim()
    if (name.length >= 2 && name.length <= 20 && !/[.?!]$|다$|요$/.test(name)) out.push(name)
  }
  return [...new Set(out)]
}

// 답변 n건 중 m건에 나왔을 때의 비율과 95% 신뢰구간(윌슨 구간)
export function rate(q, brand, ai = -1) {
  const m = ai < 0 ? brand.m : brand.by[ai], n = ai < 0 ? q.n : q.ai[ai].n
  const z2 = 1.96 ** 2, p = m / n, d = 1 + z2 / n
  const mid = (p + z2 / (2 * n)) / d, half = (1.96 * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n))) / d
  return { m, n, p, lo: Math.max(0, mid - half), hi: Math.min(1, mid + half) }
}

export const tier = (p) => (p >= 0.5 ? 'often' : p >= 0.2 ? 'some' : 'rare')
