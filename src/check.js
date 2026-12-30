// Board data rules, shared by the page, the server and the tests. Anything from the AI or a request goes through cleanBoard.
export const KINDS = { chip: 0.3, module: 0.5, connector: 1.3, header: 1.1, capacitor: 0.9, small: 0.14, coil: 0.6, crystal: 0.4, button: 0.5, light: 0.2, diode: 0.25, transistor: 0.35, heatsink: 1.2, battery: 0.9, other: 0.35 } // how tall each kind stands
// every drawing the AI may choose, with the kind it belongs to
export const LOOK_KIND = { quad: 'chip', dual: 'chip', block: 'chip', shield: 'module', sot: 'transistor', tab: 'transistor', to92: 'transistor', cap: 'capacitor', disc: 'capacitor', can: 'capacitor', res: 'small', axial: 'small', trimmer: 'small', led: 'light', dome: 'light', diode: 'diode', coil: 'coil', crystal: 'crystal', button: 'button', toggle: 'button', usb: 'connector', usba: 'connector', lan: 'connector', audio: 'connector', ribbon: 'connector', socket: 'header', pins: 'header', terminal: 'connector', pads: 'connector', fins: 'heatsink', battery: 'battery', cell: 'battery', speaker: 'other' }
const text = (v, max) => typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : ''
const words = w => ({ does: text(w?.does, 400), here: text(w?.here, 400) })
export function cleanBox(b) { // [x, y, w, h] as fractions of the photo
  if (!Array.isArray(b) || b.length !== 4 || !b.every(Number.isFinite)) return null
  const x = Math.min(1, Math.max(0, b[0])), y = Math.min(1, Math.max(0, b[1])), w = Math.min(1 - x, b[2]), h = Math.min(1 - y, b[3])
  return w < 0.004 || h < 0.004 ? null : [x, y, w, h].map(n => +n.toFixed(4))
}
export const fromGemini = b => Array.isArray(b) && b.length === 4 ? [b[1], b[0], b[3] - b[1], b[2] - b[0]].map(n => n / 1000) : null // [ymin, xmin, ymax, xmax] on 0-1000
// Close-ups sent along with the whole photo, so tiny parts can be seen: [left, top, share of the photo]
export const PIECES = [[0, 0, 0.56], [0.44, 0, 0.56], [0, 0.44, 0.56], [0.44, 0.44, 0.56]]
const shared = (a, b) => Math.max(0, Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1])), size = b => b[2] * b[3]
// Keeps the first of any boxes that cover the same part, biggest parts first.
export function dropRepeats(parts) {
  const kept = []; for (const p of parts) { if (p.box && !kept.some(q => { const s = shared(p.box, q.box), a = size(p.box), b = size(q.box); return s / (a + b - s) > 0.45 || s / Math.min(a, b) > 0.8 && Math.max(a, b) < Math.min(a, b) * 2 })) kept.push(p) }
  return kept.sort((a, b) => size(b.box) - size(a.box))
}
export function cleanBoard(raw) {
  const seen = new Set(), parts = []
  for (const p of Array.isArray(raw?.parts) ? raw.parts.slice(0, 150) : []) {
    const box = cleanBox(p?.box), name = text(p?.name, 60); if (!box || !name) continue
    let id = /^[a-z0-9]{1,12}$/.test(p.id) && !seen.has(p.id) ? p.id : ''; for (let n = 1; !id; n++) if (!seen.has('p' + n)) id = 'p' + n
    const kind = Object.hasOwn(KINDS, p.kind) ? p.kind : LOOK_KIND[p.look] ?? 'other'
    seen.add(id); parts.push({ id, name, kind, look: Object.hasOwn(LOOK_KIND, p.look) && LOOK_KIND[p.look] === kind ? p.look : '', faces: ['l', 'r', 't', 'b'].includes(p.faces) ? p.faces : '', pins: Number.isInteger(p.pins) && p.pins > 0 && p.pins <= 100 ? p.pins : 0, box, marking: text(p.marking, 60), certainty: ['read', 'guess', 'hand'].includes(p.certainty) ? p.certainty : 'guess', simple: words(p.simple), expert: words(p.expert), died: text(p.died, 300) })
  }
  const list = v => Array.isArray(v) ? v.slice(0, 80) : []
  const pairs = v => list(v).filter(e => Array.isArray(e) && e[0] !== e[1] && seen.has(e[0]) && seen.has(e[1])).map(e => [e[0], e[1]])
  return { type: raw?.type === 'diagram' ? 'diagram' : 'board', name: text(raw?.name, 60) || 'My board', summary: text(raw?.summary, 200), parts,
    holes: list(raw?.holes).map(cleanBox).filter(Boolean).slice(0, 12), labels: list(raw?.labels).map(l => ({ text: text(l?.text, 24), box: cleanBox(l?.box) })).filter(l => l.text && l.box).slice(0, 40), wires: pairs(raw?.wires), flow: pairs(raw?.flow), flowNote: text(raw?.flowNote, 200),
    tour: list(raw?.tour).filter(s => Array.isArray(s) && seen.has(s[0]) && text(s[1], 1)).slice(0, 8).map(s => [s[0], text(s[1], 200)]) }
}

// A saved board is one file that anyone can open. It may come from a stranger, so nothing in it is trusted.
export const packBoard = (board, photo) => JSON.stringify({ boardlens: 1, board, photo })
export function unpackBoard(file) {
  let f; try { f = JSON.parse(file) } catch {}
  if (f?.boardlens !== 1 || typeof f.photo !== 'string' || !/^\/9j\/[A-Za-z0-9+/]+=*$/.test(f.photo)) throw Error('That file isn’t a saved BoardLens board, or it’s damaged.') // /9j/ is how every JPEG starts
  return { board: cleanBoard(f.board), photo: f.photo }
}

// Straightening: the 3x3 map from a w x h rectangle to four corners in the photo (top-left, top-right, bottom-right, bottom-left)
export function squareTo(corners, w, h) {
  const m = []; [[0, 0], [w, 0], [w, h], [0, h]].forEach(([x, y], i) => { const [u, v] = corners[i]; m.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]) })
  for (let c = 0; c < 8; c++) {
    let p = c; for (let r = c + 1; r < 8; r++) if (Math.abs(m[r][c]) > Math.abs(m[p][c])) p = r
    if (Math.abs(m[p][c]) < 1e-9) return null; [m[c], m[p]] = [m[p], m[c]]
    for (let r = 0; r < 8; r++) if (r !== c) { const f = m[r][c] / m[c][c]; for (let k = c; k < 9; k++) m[r][k] -= f * m[c][k] }
  }
  const a = m.map((r, i) => r[8] / r[i]); return (x, y) => { const d = a[6] * x + a[7] * y + 1; return [(a[0] * x + a[1] * y + a[2]) / d, (a[3] * x + a[4] * y + a[5]) / d] }
}
// true when the four corners go round in order without crossing
export const isConvex = c => { const s = c.map((p, i) => { const q = c[(i + 1) % 4], r = c[(i + 2) % 4]; return Math.sign((q[0] - p[0]) * (r[1] - q[1]) - (q[1] - p[1]) * (r[0] - q[0])) }); return s.every(v => v > 0) }

// Library boards are text files: settings on the first line, then one part per line, measured in millimetres.
export function parseBoard(text) {
  const [head, ...lines] = text.trim().split('\n'), def = JSON.parse(head), t = def.turn, turn = ([x, y, w = 0, h = 0]) => t ? [y, t - x - w, h, w] : [x, y, w, h]
  def.holes = def.holes.map(h => turn(h).slice(0, 2)); def.id ??= ''
  def.parts = lines.map(l => { const [id, look, boxes, tall, name, ref, val, does, here, xdoes, xhere, died, draw] = l.split('|'); return { id, look, boxes: boxes.split(';').map(b => turn(b.split(',').map(Number))), tall: +tall, name, ref, val, simple: { does, here }, expert: { does: xdoes, here: xhere }, died, draw: JSON.parse(draw) } })
  return def
}
