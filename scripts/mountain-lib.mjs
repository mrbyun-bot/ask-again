const clean = (t) => t.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/https?:\/\/\S+/g, '').replace(/[*#|_`]+/g, ' ').replace(/\s+/g, ' ').trim()
// 답변이 무엇을 숫자로 말했는지 봅니다. climb는 "오르는 높이"만, elev는 해발 높이입니다.
export function read(text, names = []) {
  const t = clean(text), around = (m) => t.slice(Math.max(0, m.index - 18), m.index + m[0].length + 12)
  const all = (re) => [...t.matchAll(re)].map(around)
  const say = {}
  for (const n of names) {
    const i = t.indexOf(n); if (i < 0) continue
    const s = t.slice(i, i + 70), m = s.match(/완만|가파|험|쉬|초보|입문|낮/)
    say[n] = m ? m[0] : ''
  }
  return {
    gentle: /완만/.test(t), hours: /\d\s?(시간|분)/.test(t), km: /\d\s?km/i.test(t),
    elev: all(/\d[\d,]{2,}(\.\d+)?\s?(m(?![a-z²])|미터)/gi).slice(0, 8),
    climb: all(/(오르는 높이|고도\s?차|표고\s?차|누적\s?(상승|고도)|상승\s?고도|획득\s?고도)[^.]{0,20}\d/g).slice(0, 5), say
  }
}

// 산 이름 바로 뒤, 다음 산 이름이 나오기 전까지에서 AI가 말한 걸리는 시간을 찾습니다.
const T = /(\d+(?:\.\d+)?)\s?시간(?:\s?(\d+)\s?분|\s?(반))?|(\d+)\s?분/
const one = (m) => m[4] ? +m[4] : Math.round(+m[1] * 60) + (m[2] ? +m[2] : m[3] ? 30 : 0)
export function times(text, names) {
  const t = clean(text), out = {}
  for (const n of names) {
    let i = -1
    while ((i = t.indexOf(n, i + 1)) >= 0) {
      let end = Math.min(t.length, i + 170)
      for (const o of names) { if (o.includes(n) || n.includes(o)) continue; const j = t.indexOf(o, i + n.length); if (j > 0 && j < end) end = j }
      const part = t.slice(i + n.length, end), a = part.match(T); if (!a) continue
      if (/남(고|아|은|으)/.test(part.slice(Math.max(0, a.index - 10), a.index))) continue // 정상까지 남은 시간
      const rest = part.slice(a.index + a[0].length), r = rest.match(/^\s?(?:~|∼|-|–|에서)\s?/), b = r && rest.slice(r[0].length).match(T)
      let lo = one(a), hi = b && b.index === 0 ? one(b) : lo
      const bare = part.slice(Math.max(0, a.index - 6), a.index).match(/(\d+(?:\.\d+)?)\s?(?:~|∼|-|–)\s?$/) // "1~2시간"
      if (bare) lo = Math.round(+bare[1] * (a[4] ? 1 : 60))
      if (lo > hi) [lo, hi] = [hi, lo]
      if (hi < 10 || hi > 900) continue
      out[n] = { min: lo, max: hi, words: part.slice(Math.max(0, (bare ? a.index - bare[0].length : a.index) - 8), a.index + a[0].length + (b && b.index === 0 ? r[0].length + b[0].length : 0)).trim() }
      break
    }
  }
  return out
}
