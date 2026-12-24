// 받은 답변 수(trials)와 이름이 나온 답변 수(mentions)만으로 계산합니다. 순위나 점수는 만들지 않습니다.
export function normalize(s) {
  return String(s ?? '').normalize('NFKC').toLowerCase().replace(/[\s\-_.·'’"“”®™]/g, '')
}

// API 응답 한 건을 화면에 필요한 값으로 줄입니다. 점수 산정에 쓰이는 AI(scored)만 셉니다.
export function shrink(key, name, data, top = 30) {
  const used = data.surfaces.filter((s) => s.role === 'scored')
  if (!used.length) throw new Error(`${key}: 측정에 쓰인 AI가 없습니다`)
  const brands = data.rows.slice(0, top).map((r) => {
    const by = used.map((s) => {
      const c = r.cells.find((x) => x.model_id === s.model_id)
      return c ? [c.mentions, c.trials] : [0, 0]
    })
    return {
      name: r.name, slug: r.slug, by,
      m: by.reduce((a, b) => a + b[0], 0), n: by.reduce((a, b) => a + b[1], 0),
    }
  }).filter((b) => b.n > 0)
  for (const b of brands) {
    if (b.m > b.n || b.by.some(([m, n]) => m > n || m < 0)) throw new Error(`${key}/${b.slug}: 나온 횟수가 답변 수보다 많습니다`)
  }
  return { key, name, from: data.window.from_week, to: data.window.to_week, ai: used.map((s) => s.name), brands }
}
