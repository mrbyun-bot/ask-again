import { mkdir, writeFile, readFile } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'
const wait = (s) => new Promise((r) => setTimeout(r, s * 1000)), UA = { 'user-agent': 'ask-again-probe/1.0 (github.com/mrbyun-bot/ask-again)' }
const NEAR = { 설악산:[38.119,128.465],한라산:[33.362,126.533],지리산:[35.337,127.731],덕유산:[35.860,127.747],태백산:[37.096,128.916],소백산:[36.957,128.485],계방산:[37.728,128.465],선자령:[37.725,128.745],함백산:[37.161,128.918],내장산:[35.480,126.880],오대산:[37.794,128.543],주왕산:[36.390,129.160] }
async function over(q) { for (let i = 0; i < 4; i++) { await wait(4 + i * 15); try { const r = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', headers: { ...UA, 'content-type': 'application/x-www-form-urlencoded' }, body: 'data=' + encodeURIComponent('[out:json][timeout:60];' + q), signal: AbortSignal.timeout(80000) }); if (r.ok) return (await r.json()).elements; console.log('재시도', r.status) } catch (e) { console.log(e.message) } } return [] }
const pt = (e) => ({ name: e.tags?.name, ele: e.tags?.ele, lat: e.lat ?? e.center?.lat, lon: e.lon ?? e.center?.lon })
const km = (a, b) => Math.hypot((a.lat - b.lat) * 111.2, (a.lon - b.lon) * 88.5)
await mkdir('out/geo', { recursive: true })
const index = {}, tiles = new Set()
for (const [name, peak, start] of JSON.parse(await readFile('geo/list.json', 'utf8'))) {
  const far = NEAR[name], [la, lo] = far ?? [37.575, 127.0], R = far ? 6000 : 23000
  const peaks = (await over(`(node[natural=peak][name~"^(${peak})$"](around:${R},${la},${lo});node[tourism=viewpoint][name~"^(${peak})$"](around:${R},${la},${lo}););out;`)).map(pt)
  const starts = (await over(start[0] === 'S' ? `node[railway=station][name~"^${start.slice(1)}(역)?$"](around:25000,37.575,127.0);out;` : `nwr[name~"^(${start.slice(1)})$"](around:9000,${la},${lo});out center;`)).map(pt)
  let best = null
  for (const p of peaks) for (const s of starts) { const d = km(p, s); if (!best || d < best.d) best = { p, s, d } }
  index[name] = { peaks: peaks.slice(0, 8), starts: starts.slice(0, 12), best }
  console.log(name, best ? `${best.s.name} → ${best.p.name} ${best.p.ele} ${best.d.toFixed(1)}km` : '못 찾음')
  if (!best || best.d > 9) continue
  const m = 0.012, b = [Math.min(best.p.lat, best.s.lat) - m, Math.min(best.p.lon, best.s.lon) - m, Math.max(best.p.lat, best.s.lat) + m, Math.max(best.p.lon, best.s.lon) + m]
  const ways = await over(`way[highway][highway!~"motorway|trunk|construction|proposed|raceway"][foot!=no][access!~"private|no"](${b});out geom;`)
  await writeFile(`out/geo/${name}.json.gz`, gzipSync(JSON.stringify(ways.map((w) => ({ h: w.tags.highway, n: w.nodes, g: w.geometry.map((g) => [+g.lat.toFixed(6), +g.lon.toFixed(6)]) })))))
  index[name].ways = ways.length
  const z = 14, X = (lon) => Math.floor((lon + 180) / 360 * 2 ** z), Y = (lat) => { const r = lat * Math.PI / 180; return Math.floor((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * 2 ** z) }
  for (let x = X(b[1]); x <= X(b[3]); x++) for (let y = Y(b[2]); y <= Y(b[0]); y++) tiles.add(`${x}_${y}`)
}
for (const t of tiles) { const [x, y] = t.split('_'); const r = await fetch(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/14/${x}/${y}.png`); if (r.ok) await writeFile(`out/geo/${t}.png`, Buffer.from(await r.arrayBuffer())) }
await writeFile('out/geo/index.json', JSON.stringify(index, null, 1)); console.log('타일', tiles.size)
