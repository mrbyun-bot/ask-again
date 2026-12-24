// 키 없이 화면을 볼 때만 쓰는 지어낸 자료입니다. 배포본에는 들어가지 않습니다.
const ai = ['가상 AI 1', '가상 AI 2', '가상 AI 3', '가상 AI 4']
const list = { 공기청정기: ['맑은바람', '숨결전자', '노바에어', '하늘필터', '푸른솔', '에어로직', '산들', '클린하우스', '도담공조', '새벽공기', '휘파람', '모래톱'],
  로봇청소기: ['또르르', '구석구석', '바닥왕', '모비클린', '먼지잡이', '둥글이', '스윕원', '라온청소', '빗자루넷', '한바퀴'] }
export const sample = {
  source: '지어낸 예시', fetched: '2026-12-24', sample: true,
  categories: Object.entries(list).map(([name, names], k) => ({
    key: `sample-${k}`, name, from: '2026-11-29', to: '2026-12-20', ai,
    brands: names.map((n, i) => {
      const by = ai.map((_, a) => [Math.max(0, Math.min(24, Math.round(24 * Math.exp(-i / 3.2) * (0.72 + ((a * 7 + i * 3) % 5) / 9)))), 24])
      return { name: n, slug: `s${k}-${i}`, by, m: by.reduce((x, y) => x + y[0], 0), n: 96 }
    }).filter((b) => b.m).sort((a, b) => b.m - a.m),
  })),
}
