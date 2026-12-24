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
