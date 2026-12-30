import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { spawn } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { cleanBoard, cleanBox, fromGemini, squareTo, isConvex, parseBoard, dropRepeats, packBoard, unpackBoard, LOOK_KIND, KINDS } from './src/check.js'
import { LOOKS } from './src/drawn.js'

test('the Uno: every part has all its words, and power and tour point at real parts', () => {
  const uno = JSON.parse(readFileSync('src/uno.json')), ids = uno.parts.map(p => p.id); assert.equal(new Set(ids).size, ids.length)
  for (const p of uno.parts) for (const t of [p.ref, p.val, p.name, p.simple.does, p.simple.here, p.expert.does, p.expert.here, p.died]) assert.ok(t, p.id)
  for (const id of [...uno.flow.flat(), ...uno.tour.map(s => s[0])]) assert.ok(ids.includes(id), id)
})
for (const name of ['pi4', 'pico', 'esp32', 'l298n', 'lm2596']) test(`${name}: every part has all its words, a drawing and a place on the board`, () => {
  const b = parseBoard(readFileSync(`src/boards/${name}.txt`, 'utf8')), ids = b.parts.map(p => p.id), [w, h] = b.size; assert.equal(new Set(ids).size, ids.length)
  for (const p of b.parts) { for (const t of [p.ref, p.val, p.name, p.simple.does, p.simple.here, p.expert.does, p.expert.here, p.died]) assert.ok(t, p.id); assert.ok(LOOKS[p.look], p.look); assert.ok(p.tall > 0); for (const [x, y, pw, ph] of p.boxes) assert.ok(pw > 0 && ph > 0 && x > -4 && y > -3 && x + pw < w + 8 && y + ph < h + 4, p.id) }
  for (const id of [...b.flow.flat(), ...b.tour.map(s => s[0])]) assert.ok(ids.includes(id), id)
})
test('boxes: Gemini order is converted, and bad boxes are dropped or trimmed', () => {
  assert.deepEqual(cleanBox(fromGemini([100, 200, 300, 600])), [.2, .1, .4, .2]); assert.deepEqual(cleanBox([.9, .9, .5, .5]), [.9, .9, .1, .1])
  for (const b of [null, [0, 0, 0, 0], [0, 0, NaN, 1], [.5, .5, -.1, .1], ['0', 0, 1, 1]]) assert.equal(cleanBox(b), null)
})
test('cleanBoard survives junk and drops links to missing parts', () => {
  for (const junk of [null, 5, [], { parts: 'x' }, { parts: [null, {}] }]) assert.deepEqual(cleanBoard(junk).parts, [])
  const b = cleanBoard({ name: 'x'.repeat(500), parts: [{ id: 'a', name: 'A', kind: 'constructor', box: [0, 0, .1, .1] }, { id: 'a', name: 'B', box: [0, 0, .1, .1] }], flow: [['a', 'zz'], ['a', 'a'], ['a', 'p1']], tour: [['zz', 'no'], ['a', 'yes']] })
  assert.equal(b.name.length, 60); assert.deepEqual(b.parts.map(p => [p.id, p.kind]), [['a', 'other'], ['p1', 'other']]); assert.deepEqual(b.flow, [['a', 'p1']]); assert.deepEqual(b.tour, [['a', 'yes']])
})
test('a saved board opens the same, and files that are not one are refused', () => {
  const photo = readFileSync('src/uno-thumb.jpg', 'base64'), board = cleanBoard({ name: 'Mine', parts: [{ id: 'a', name: 'A', look: 'dual', box: [0, 0, .1, .1], simple: { does: 'Thinks.' } }], tour: [['a', 'Look']] })
  assert.deepEqual(unpackBoard(packBoard(board, photo)), { board, photo })
  for (const bad of ['', '5', 'null', '{}', packBoard(board, ''), packBoard(board, 'aGk='), packBoard(board, photo + '"><script>'), packBoard(board, photo).slice(0, -9)]) assert.throws(() => unpackBoard(bad), /isn’t a saved/)
})
test('every shape the AI may choose can be drawn', () => { for (const [look, kind] of Object.entries(LOOK_KIND)) { assert.ok(LOOKS[look], look); assert.ok(KINDS[kind], kind) } })
test('a part listed twice is kept once, and close neighbours both stay', () => {
  const at = (name, ...box) => ({ name, box }), found = dropRepeats([at('small', .1, .1, .02, .04), at('again', .101, .102, .02, .04), at('next', .123, .1, .02, .04), { name: 'no box', box: null }, at('big', .3, .3, .3, .3), at('on top', .4, .4, .05, .05)])
  assert.deepEqual(found.map(p => p.name), ['big', 'on top', 'small', 'next'])
})
test('straightening maps each corner exactly, and crossed corners are refused', () => {
  const c = [[10, 20], [300, 40], [280, 210], [30, 190]], map = squareTo(c, 200, 100)
  ;[[0, 0], [200, 0], [200, 100], [0, 100]].forEach((p, i) => map(...p).forEach((v, k) => assert.ok(Math.abs(v - c[i][k]) < 1e-6)))
  assert.ok(isConvex(c)); assert.ok(!isConvex([c[0], c[2], c[1], c[3]]))
})
test('server: saves, finds, explains, edits and removes a board, and refuses outsiders', async t => {
  let reply = { status: 200 }, asked = []
  const google = createServer(async (q, r) => { let s = ''; for await (const b of q) s += b; const b = JSON.parse(s); asked.push({ b, key: q.headers['x-goog-api-key'], url: q.url }); const out = b.response_format.schema.properties.flow ? { summary: 'Blinks.', parts: [{ id: 'p1', name: 'Brain', marking: 'ABC', certainty: 'read', simple: { does: 'Thinks.', here: 'Runs it.' }, expert: { does: 'MCU.', here: 'Core.' }, died: 'It stops.' }], wires: [{ from: 'p1', to: 'p2' }], flow: [{ from: 'p2', to: 'p1' }], flowNote: 'In, then on.', tour: [{ id: 'p1', line: 'Look.' }, { id: 'p9', line: 'Gone.' }] } : { type: 'diagram', holes: [], labels: [], parts: [{ image: 0, name: 'Chip', look: 'dual', marking: '', box_2d: [100, 200, 300, 600], faces: '', pins: 8 }, { image: 0, name: 'Plug', look: 'usb', marking: 'USB', box_2d: [500, 0, 700, 200], faces: 'l', pins: 0 }] }
    r.writeHead(b.model === reply.usedUp ? 429 : b.model === reply.busy ? 503 : reply.status); r.end(JSON.stringify({ steps: [{ type: 'user_input', content: [] }, { type: 'model_output', content: [{ type: 'text', text: JSON.stringify(out) }] }] })) }); await new Promise(r => google.listen(0, '127.0.0.1', r))
  const dir = mkdtempSync(join(tmpdir(), 'boards-')), PORT = 5000 + process.pid % 900, base = `http://localhost:${PORT}`
  const srv = spawn(process.execPath, ['server.mjs'], { env: { ...process.env, PORT, DATA_DIR: dir, GEMINI_BASE: `http://127.0.0.1:${google.address().port}`, GEMINI_API_KEY: 'test' }, stdio: ['ignore', 'pipe', 'ignore'] }); t.after(() => { srv.kill(); google.close(); rmSync(dir, { recursive: true }) }); await new Promise(r => srv.stdout.once('data', r))
  const call = async (path, method = 'GET', body, origin = base) => { const r = await fetch(base + '/api/' + path, { method, headers: { origin }, body: body && JSON.stringify(body) }); return [r.status, await r.json()] }
  const photo = readFileSync('src/uno-thumb.jpg', 'base64')
  assert.equal((await call('boards', 'POST', { name: 'x', photo }, 'http://evil.example'))[0], 403); assert.equal((await call('boards', 'POST', { name: 'x', photo: 'aGk=' }))[0], 400)
  const [, { id }] = await call('boards', 'POST', { name: 'Mine', photo }); assert.match(id, /^[a-f0-9]{12}$/)
  const [, found] = await call(`boards/${id}/find`, 'POST', { pieces: [photo, photo, photo, photo] }); assert.equal(found.type, 'diagram'); assert.deepEqual(found.parts.map(p => [p.look, p.kind, p.pins]), [['dual', 'chip', 8], ['usb', 'connector', 0]]); assert.equal(asked[0].b.input.filter(i => i.type === 'image').length, 5); assert.deepEqual(found.parts.map(p => [p.id, p.box, p.certainty]), [['p1', [.2, .1, .4, .2], 'guess'], ['p2', [0, .5, .2, .2], 'read']]); assert.equal(found.name, 'Mine')
  const [, said] = await call(`boards/${id}/explain`, 'POST', { crops: [{ id: 'p1', image: photo }, { id: 'zz', image: photo }] }); assert.equal(said.parts[0].simple.does, 'Thinks.'); assert.deepEqual(said.flow, [['p2', 'p1']]); assert.deepEqual(said.wires, [['p1', 'p2']]); assert.equal(said.tour.length, 1)
  assert.equal(asked[0].url, '/v1beta/interactions'); assert.equal(asked[0].key, 'test'); assert.equal(asked[0].b.store, false); assert.equal(asked[1].b.input.filter(i => i.type === 'image').length, 2)
  reply.usedUp = asked[0].b.model; assert.equal((await call(`boards/${id}/find`, 'POST', {}))[0], 200); const second = asked.at(-1).b.model; assert.notEqual(second, reply.usedUp); reply.busy = second; assert.equal((await call(`boards/${id}/find`, 'POST', {}))[0], 200); assert.equal(new Set(asked.slice(-3).map(a => a.b.model)).size, 3) // a used-up or busy model hands over to the next
  await call(`boards/${id}/explain`, 'POST', {})
  reply.status = 429; const [code, err] = await call(`boards/${id}/find`, 'POST', {}); assert.equal(code, 502); assert.match(err.error, /used up/); assert.equal((await call(`boards/${id}`))[1].parts[0].name, 'Brain') // a failed try keeps the old parts
  said.parts[0].name = 'Boss'; assert.equal((await call(`boards/${id}`, 'PUT', said))[1].parts[0].name, 'Boss')
  assert.equal((await fetch(`${base}/data/..%2f..%2fpackage.json`)).status, 404); assert.equal((await fetch(`${base}/.env.local`)).status, 404)
  await call(`boards/${id}`, 'DELETE'); assert.deepEqual((await call('boards'))[1].boards, [])
})
