import { mkdir, writeFile } from 'node:fs/promises'
const wait = (s) => new Promise((r) => setTimeout(r, s * 1000))
const out = { sets: [], open: {}, errors: [] }
const SLUGS = ['mountain-trails-beginners-ko', 'mountains-hiking-ko', 'travel-mountains-best-general', 'travel-mountains-best-general-2', 'hiking-destinations-breathtaking-ko',
  'neighborhoods-live-ko', 'places-live-families-ko', 'areas-offer-value-homebuyers-ko', 'realestate-best-general', 'realestate-best-general-2', 'realestate-best-general-3']
const HILL = /해발|고도|계단|경사|가파|오르막|언덕|완만|\d[\d,.]*\s?m(?![a-z])|\d[\d.]*\s?(?:km|시간|분)/gi
for (const slug of SLUGS) {
  await wait(6.3)
  try {
    const r = await fetch(`https://www.genrank.com/api/v2/questions/${slug}/results?language=ko`, { headers: { Authorization: `Bearer ${process.env.GENRANK_API_KEY}` } })
    out.limit ??= Object.fromEntries([...r.headers].filter(([k]) => /ratelimit|quota/i.test(k)))
    if (!r.ok) { out.errors.push([slug, r.status]); if (r.status === 429 || r.status === 401) break; continue }
    const d = await r.json()
    out.sets.push({ slug, text: d.question?.text, week: d.week_start, answers: d.responses.map((x) => {
      const t = x.response_text ?? ''
      return { ai: x.model_id, len: t.length, names: x.entities.map((e) => e.name).slice(0, 20), hits: [...t.matchAll(HILL)].map((m) => [m[0], t.slice(Math.max(0, m.index - 14), m.index + 16).replace(/\s+/g, ' ')]).slice(0, 12) }
    }) })
  } catch (e) { out.errors.push([slug, e.message]) }
}
async function open(name, url, opt = {}) { try { const r = await fetch(url, { signal: AbortSignal.timeout(25000), ...opt, headers: { 'user-agent': 'ask-again-probe/1.0 (github.com/mrbyun-bot/ask-again)', ...opt.headers } }); out.open[name] = [r.status, r.headers.get('content-type'), /image/.test(r.headers.get('content-type') ?? '') ? '' : (await r.text()).slice(0, 500)] } catch (e) { out.open[name] = e.message } }
await open('open-meteo', 'https://api.open-meteo.com/v1/elevation?latitude=37.5714,37.5524&longitude=127.1037,127.0896')
await open('terrarium', 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/12/3494/1586.png')
await open('nominatim', 'https://nominatim.openstreetmap.org/search?format=json&limit=2&q=' + encodeURIComponent('아차산'))
await open('overpass', 'https://overpass-api.de/api/interpreter', { method: 'POST', body: 'data=' + encodeURIComponent('[out:json][timeout:20];node[natural=peak][name~"^(아차산|인왕산|청계산|덕유산)"](33,124,39,132);out 8;'), headers: { 'content-type': 'application/x-www-form-urlencoded' } })
await mkdir('out', { recursive: true }); await writeFile('out/probe.json', JSON.stringify(out, null, 1))
