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

export function guess(text, categories) {
  let best = null
  const flat = text.replace(/\s/g, '')
  for (const c of categories) {
    const n = new Set(find(text, c.brands).map((h) => h.i)).size
    const score = n + (flat.includes(c.name.replace(/\s/g, '')) ? 2.5 : 0)
    if (score && (!best || score > best.score)) best = { c, score, n }
  }
  return best?.c ?? null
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

export function rate(brand, ai = -1) {
  const [m, n] = ai < 0 ? [brand.m, brand.n] : brand.by[ai]
  if (!n) return null
  const z2 = 1.96 ** 2, p = m / n, d = 1 + z2 / n
  const mid = (p + z2 / (2 * n)) / d, half = (1.96 * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n))) / d
  return { m, n, p, lo: Math.max(0, mid - half), hi: Math.min(1, mid + half) }
}

export const tier = (p) => (p >= 0.5 ? 'often' : p >= 0.2 ? 'some' : 'rare')
