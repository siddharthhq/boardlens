// Local server: serves the app, keeps uploaded boards in data/, and adds your own key to AI requests. The website doesn't use it.
import { createServer } from 'node:http'
import { readFile, writeFile, mkdir, readdir, rename } from 'node:fs/promises'
import { randomBytes } from 'node:crypto'
import { parseEnv } from 'node:util'
import { join } from 'node:path'
import { cleanBoard } from './src/check.js'
import { fail, findParts, explainParts } from './src/ai.js'

const ROOT = import.meta.dirname, DATA = process.env.DATA_DIR ?? join(ROOT, 'data'), PORT = +(process.env.PORT ?? 5273)
const ID = /^[a-f0-9]{12}$/
const file = (id, name) => join(DATA, id, name), read = async id => JSON.parse(await readFile(file(id, 'board.json'), 'utf8').catch(() => { throw fail(404, 'That board isn’t in your library.') }))
const save = async (id, raw) => { const board = cleanBoard(raw); await writeFile(file(id, 'new.json'), JSON.stringify(board, null, 1)); await rename(file(id, 'new.json'), file(id, 'board.json')); return board } // swap in whole, so a crash can't leave half a file
async function body(req) { const bits = []; let n = 0; for await (const b of req) { if ((n += b.length) > 60e6) throw fail(413, 'That photo is too big. Try a smaller one.'); bits.push(b) } try { return JSON.parse(Buffer.concat(bits).toString() || '{}') } catch { throw fail(400, 'That request wasn’t readable.') } }

async function ai() {
  const env = { ...parseEnv(await readFile(join(ROOT, '.env.local'), 'utf8').catch(() => '')), ...process.env }
  if (!env.GEMINI_API_KEY) throw fail(400, 'No API key yet. Get a free one from Google AI Studio and put GEMINI_API_KEY=your-key in a file called .env.local in the project folder.')
  return { key: env.GEMINI_API_KEY, model: env.GEMINI_MODEL, base: process.env.GEMINI_BASE }
}

/* ---------- requests ---------- */
async function handle(req, res) {
  const host = req.headers.host, local = [`localhost:${PORT}`, `127.0.0.1:${PORT}`].includes(host)
  if (!local || (req.method !== 'GET' && (req.headers.origin !== `http://${host}`))) throw fail(403, 'Only this computer can use this.') // stops other websites from using the key or the library
  const { pathname } = new URL(req.url, 'http://x'), send = (type, data) => { res.writeHead(200, { 'Content-Type': type, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-cache' }); res.end(data) }, json = o => send('application/json', JSON.stringify(o)), m = req.method
  if (m === 'GET' && pathname === '/') return send('text/html; charset=utf-8', (await readFile(join(ROOT, 'dist/index.html'), 'utf8')).replace('<html', '<html data-server')) // tells the page to keep boards here, not in the browser
  const pic = pathname.match(/^\/data\/([a-f0-9]{12})\/photo\.jpg$/); if (m === 'GET' && pic) return send('image/jpeg', await readFile(file(pic[1], 'photo.jpg')).catch(() => { throw fail(404, 'Not found.') }))
  if (pathname === '/api/boards' && m === 'GET') { const ids = (await readdir(DATA).catch(() => [])).filter(d => ID.test(d)), all = await Promise.all(ids.map(id => read(id).then(b => ({ id, name: b.name, parts: b.parts.length })).catch(() => null))); return json({ boards: all.filter(Boolean) }) }
  if (pathname === '/api/boards' && m === 'POST') { const { name, photo } = await body(req), jpg = Buffer.from(typeof photo === 'string' ? photo : '', 'base64'); if (jpg[0] !== 0xff || jpg[1] !== 0xd8) throw fail(400, 'That isn’t a photo.'); const id = randomBytes(6).toString('hex'); await mkdir(join(DATA, id), { recursive: true }); await writeFile(file(id, 'photo.jpg'), jpg); await save(id, { name }); return json({ id }) }
  const [, id, act] = pathname.match(/^\/api\/boards\/([a-f0-9]{12})(?:\/(find|explain))?$/) ?? []; if (!id) throw fail(404, 'Not found.')
  if (act && m === 'POST') { const b = await body(req); const board = await read(id), photo = await readFile(file(id, 'photo.jpg'), 'base64'); return json(await save(id, await (act === 'find' ? findParts(await ai(), board, photo, b.pieces) : explainParts(await ai(), board, photo, b.crops)))) }
  if (!act && m === 'GET') return json(await read(id))
  if (!act && m === 'PUT') { await read(id); return json(await save(id, await body(req))) }
  if (!act && m === 'DELETE') { await read(id); await mkdir(join(DATA, 'removed'), { recursive: true }); await rename(join(DATA, id), join(DATA, 'removed', id)); return json({}) } // kept in data/removed, so a mistake can be undone
  throw fail(405, 'Not allowed.')
}
createServer((req, res) => handle(req, res).catch(e => { if (!e.status) console.error(e); if (res.headersSent) return res.end(); res.writeHead(e.status ?? 500, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: e.status ? e.message : 'Something went wrong on the local server.' })) })).listen(PORT, '127.0.0.1', () => console.log(`BoardLens is running at http://localhost:${PORT}`))
