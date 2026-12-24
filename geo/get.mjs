import { mkdir, writeFile, readFile } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'
const wait = (s) => new Promise((r) => setTimeout(r, s * 1000)), UA = { 'user-agent': 'ask-again-probe/1.0 (github.com/mrbyun-bot/ask-again)' }
const NEAR = { 설악산:[38.119,128.465],한라산:[33.362,126.533],지리산:[35.337,127.731],덕유산:[35.860,127.747],태백산:[37.096,128.916],소백산:[36.957,128.485],계방산:[37.728,128.465],선자령:[37.725,128.745],함백산:[37.161,128.918],내장산:[35.480,126.880],오대산:[37.794,128.543],주왕산:[36.390,129.160] }
const log = [], say = (...a) => { const t = a.join(' '); log.push(t); console.log(t) }
const T0 = Date.now(), late = () => Date.now() - T0 > 13 * 60000
async function over(q) {
  for (let i = 0; i < 3 && !late(); i++) {
    await wait(i ? 25 * i : 3); const t = Date.now()
    try {
      const r = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', headers: { ...UA, 'content-type': 'application/x-www-form-urlencoded' }, body: 'data=' + encodeURIComponent('[out:json][timeout:40];' + q), signal: AbortSignal.timeout(60000) })
      const body = await r.text(); say(r.status, Date.now() - t, 'ms', body.length)
      if (r.ok) return JSON.parse(body).elements
    } catch (e) { say(e.message, Date.now() - t, 'ms') }
  }
  return []
}
const pt = (e) => ({ name: e.tags?.name, ele: e.tags?.ele, lat: e.lat ?? e.center?.lat, lon: e.lon ?? e.center?.lon })
const km = (a, b) => Math.hypot((a.lat - b.lat) * 111.2, (a.lon - b.lon) * 88.5)
await mkdir('out/geo', { recursive: true })
const index = {}, tiles = new Set()
const list = JSON.parse(await readFile('geo/list.json', 'utf8')).filter(([, , s]) => s[0] === 'S')
const box = '(37.36,126.78,37.78,127.22)'
const all = await over(`(node[natural=peak][name]${box};node[railway=station][name]${box};);out;`)
const save = async () => { await writeFile('out/geo/index.json', JSON.stringify(index, null, 1)); await writeFile('out/geo/log.txt', log.join('\n')) }
for (const [name, peak, start] of list) {
  if (late()) { say('시간이 다 되어 멈춤', name); break }
  const P = new RegExp(`^(${peak})$`), S = new RegExp(`^${start.slice(1)}(역)?$`)
  const peaks = all.filter((e) => e.tags.natural === 'peak' && P.test(e.tags.name)).map(pt), starts = all.filter((e) => e.tags.railway === 'station' && S.test(e.tags.name)).map(pt)
  let best = null
  for (const p of peaks) for (const s of starts) { const d = km(p, s); if (!best || d < best.d) best = { p, s, d } }
  index[name] = { peaks: peaks.slice(0, 8), starts: starts.slice(0, 12), best }
  say(name, best ? `${best.s.name} → ${best.p.name} ${best.p.ele} ${best.d.toFixed(1)}km` : '못 찾음')
  if (!best || best.d > 9) continue
  const m = 0.012, b = [Math.min(best.p.lat, best.s.lat) - m, Math.min(best.p.lon, best.s.lon) - m, Math.max(best.p.lat, best.s.lat) + m, Math.max(best.p.lon, best.s.lon) + m]
  const ways = await over(`way[highway][highway!~"motorway|trunk|construction|proposed|raceway"][foot!=no][access!~"private|no"](${b});out geom;`)
  await writeFile(`out/geo/${name}.json.gz`, gzipSync(JSON.stringify(ways.map((w) => ({ h: w.tags.highway, n: w.nodes, g: w.geometry.map((g) => [+g.lat.toFixed(6), +g.lon.toFixed(6)]) })))))
  index[name].ways = ways.length; await save()
  const z = 14, X = (lon) => Math.floor((lon + 180) / 360 * 2 ** z), Y = (lat) => { const r = lat * Math.PI / 180; return Math.floor((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * 2 ** z) }
  for (let x = X(b[1]); x <= X(b[3]); x++) for (let y = Y(b[2]); y <= Y(b[0]); y++) tiles.add(`${x}_${y}`)
}
for (const t of tiles) { const [x, y] = t.split('_'); const r = await fetch(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/14/${x}/${y}.png`); if (r.ok) await writeFile(`out/geo/${t}.png`, Buffer.from(await r.arrayBuffer())) }
say('타일', tiles.size); await save()
