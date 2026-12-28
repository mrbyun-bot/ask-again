const clean = (t) => t.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/https?:\/\/\S+/g, '').replace(/[*#|_`]+/g, ' ').replace(/\s+/g, ' ').trim()
// 산 이름 뒤 70자 가운데, 다른 산 이름이나 문장 끝이 나오기 전까지. 옆 산을 두고 한 말을 가져오지 않습니다.
function parts(t, n, names) {
  const out = []
  for (let i = t.indexOf(n); i >= 0; i = t.indexOf(n, i + n.length)) {
    let s = t.slice(i + n.length, i + 70)
    for (const o of names) { if (o.includes(n) || n.includes(o)) continue; const j = s.indexOf(o); if (j >= 0) s = s.slice(0, j) }
    out.push(s.split(/[.!?](?=\s|$)/)[0])
  }
  return out
}
// "완만하지 않다", "초보에게는 힘들다"처럼 뒤집힌 말은 그 말을 한 것으로 치지 않습니다.
const HARD = /빡[세셀]|어렵|어려|힘들|힘든|무리|피하|위험|버거|부담(?!이?\s?(없|적|스럽지))|비추|않/
const word = (s) => { for (const m of s.matchAll(/완만|가파|험|쉬|초보|입문|낮/g)) { const next = s.slice(m.index + m[0].length); if (/초보|입문/.test(m[0]) ? !HARD.test(next.slice(0, 24)) : !/^[가-힣]{0,3}지[는도]?\s?(않|못)/.test(next)) return m[0] } return '' }
// 초보에게 힘들다고만 한 산. 초보 코스 답변에 이름이 나와도 꼽은 것으로 세지 않습니다.
export function warned(text, names) {
  const t = clean(text)
  return names.filter((n) => { const L = parts(t, n, names); return !L.some(word) && L.some((s) => { const m = s.match(/초보|입문/); return m && HARD.test(s.slice(m.index, m.index + 28)) }) })
}
// 답변이 무엇을 숫자로 말했는지 봅니다. climb는 "오르는 높이"만, elev는 해발 높이입니다.
export function read(text, names = []) {
  const t = clean(text), around = (m) => t.slice(Math.max(0, m.index - 18), m.index + m[0].length + 12)
  const all = (re) => [...t.matchAll(re)].map(around)
  const say = {}
  for (const n of names) if (t.includes(n)) say[n] = parts(t, n, names).map(word).find(Boolean) ?? ''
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
