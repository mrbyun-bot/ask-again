import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'
const type = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' }
const port = Number(process.env.PORT) || 4173
createServer(async (q, r) => {
  let p = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)).replace(/^\/ask-again/, '')
  if (p.endsWith('/') || !p) p += '/index.html'
  try { const b = await readFile(join('dist', p)); r.writeHead(200, { 'content-type': (type[extname(p)] ?? 'text/plain') + '; charset=utf-8' }); r.end(b) }
  catch { r.writeHead(404); r.end('없는 주소입니다') }
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}/ask-again/`))
