// 질문 하나를 4주 동안 되풀이해 물은 결과에서, AI마다 답변 수와 이름이 나온 답변 수만 남깁니다.
export function shrink(cat, res, today, top = 30) {
  const q = res.question, w = res.cells_4w
  const used = res.models.filter((m) => m.weight > 0)
  const cells = (w?.cells ?? []).filter((c) => used.some((m) => m.model_id === c.model_id))
  // 이름이 한 번도 안 나온 AI는 칸이 없으므로, 그 AI의 답변 수는 같은 AI의 다른 칸에서 가져옵니다.
  const trials = Object.fromEntries(used.map((m) => [m.model_id, Math.max(0, ...cells.filter((c) => c.model_id === m.model_id).map((c) => c.trials))]))
  const ais = used.filter((m) => trials[m.model_id] > 0)
  const n = ais.reduce((a, m) => a + trials[m.model_id], 0)
  if (!n) throw new Error('4주 기록이 없습니다')
  const brands = res.entities.map((e) => {
    const by = ais.map((m) => cells.find((c) => c.model_id === m.model_id && c.entity_id === e.id)?.mentions ?? 0)
    by.forEach((x, i) => { if (!(x >= 0 && x <= trials[ais[i].model_id])) throw new Error(`${e.slug}: 나온 횟수가 답변 수와 맞지 않습니다`) })
    return { name: e.name, slug: e.slug, by, m: by.reduce((a, b) => a + b, 0) }
  }).filter((b) => b.m > 0).sort((a, b) => b.m - a.m || a.name.localeCompare(b.name, 'ko')).slice(0, top)
  if (brands.length < 3) throw new Error('이름이 3개보다 적습니다')
  return { slug: q.slug, text: q.text, key: cat.key, cat: cat.name, from: w.from_week, to: w.to_week, fetched: today,
    ai: ais.map((m) => ({ name: m.name, n: trials[m.model_id] })), n, brands }
}

// 한 번도 못 받은 질문이 먼저이고, 분야마다 고르게 받습니다. 6일이 안 지난 것은 다시 받지 않습니다.
export function plan(lists, have, today, per) {
  const age = (d) => (Date.parse(today) - Date.parse(d)) / 864e5
  const jobs = []
  for (const l of lists) l.questions.slice(0, per).forEach((slug, i) => {
    const old = have.find((x) => x.slug === slug)
    if (!old || age(old.fetched) >= 6) jobs.push({ key: l.key, name: l.name, slug, round: old ? 100 + i : i })
  })
  return jobs.sort((a, b) => a.round - b.round)
}

// 지금 측정 중인 전국 질문을 고릅니다. 기록이 공개되고 오래 잰 질문, 많이 묻는 질문이 먼저입니다.
export function choose(questions, count = 8) {
  const regions = Object.entries(Object.groupBy(questions, (q) => String(q.region_id ?? '')))
  const home = regions.some(([r]) => r === '') ? '' : regions.sort((a, b) => b[1].length - a[1].length)[0]?.[0]
  const rank = (q) => [q.gate?.published ? 1 : 0, Math.min(4, q.weeks_measured ?? 0), q.rank?.score ?? 0]
  return questions.filter((q) => q.status !== 'retired' && String(q.region_id ?? '') === home)
    .sort((a, b) => { const x = rank(a), y = rank(b); return y[0] - x[0] || y[1] - x[1] || y[2] - x[2] }).slice(0, count)
}
