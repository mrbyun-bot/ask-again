// 키 없이 화면을 볼 때만 쓰는 지어낸 자료입니다. 배포본에는 들어가지 않습니다.
const ai = ['가상 AI 1', '가상 AI 2', '가상 AI 3', '가상 AI 4']
const list = { '소음 적은 공기청정기 추천해 줘': ['맑은바람', '숨결전자', '노바에어', '하늘필터', '푸른솔', '에어로직', '산들', '클린하우스'],
  '반려동물 키우는 집에 좋은 로봇청소기 추천해 줘': ['또르르', '구석구석', '바닥왕', '모비클린', '먼지잡이', '둥글이', '스윕원'] }
export const sample = {
  source: '지어낸 예시', fetched: '2026-12-24', sample: true,
  questions: Object.entries(list).map(([text, names], k) => ({
    slug: `sample-${k}`, text, key: `s${k}`, cat: k ? '로봇청소기' : '공기청정기', from: '2026-11-29', to: '2026-12-20', n: 16,
    ai: ai.map((name) => ({ name, n: 4 })),
    brands: names.map((name, i) => {
      const by = ai.map((_, a) => Math.max(0, 4 - Math.floor((i + (a % 2)) / 1.8)))
      return { name, slug: `s${k}-${i}`, by, m: by.reduce((x, y) => x + y) }
    }).filter((b) => b.m),
  })),
}
