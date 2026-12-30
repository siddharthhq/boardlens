// Board data rules, shared by the page, the server and the tests. Anything from the AI or a request goes through cleanBoard.
export const KINDS = { chip: 0.3, module: 0.5, connector: 1.3, header: 1.1, capacitor: 0.9, small: 0.14, coil: 0.6, crystal: 0.4, button: 0.5, light: 0.2, diode: 0.25, transistor: 0.35, heatsink: 1.2, battery: 0.9, other: 0.35 } // how tall each kind stands
const text = (v, max) => typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : ''
const words = w => ({ does: text(w?.does, 400), here: text(w?.here, 400) })
export function cleanBox(b) { // [x, y, w, h] as fractions of the photo
  if (!Array.isArray(b) || b.length !== 4 || !b.every(Number.isFinite)) return null
  const x = Math.min(1, Math.max(0, b[0])), y = Math.min(1, Math.max(0, b[1])), w = Math.min(1 - x, b[2]), h = Math.min(1 - y, b[3])
  return w < 0.004 || h < 0.004 ? null : [x, y, w, h].map(n => +n.toFixed(4))
}
export const fromGemini = b => Array.isArray(b) && b.length === 4 ? [b[1], b[0], b[3] - b[1], b[2] - b[0]].map(n => n / 1000) : null // [ymin, xmin, ymax, xmax] on 0-1000
export function cleanBoard(raw) {
  const seen = new Set(), parts = []
  for (const p of Array.isArray(raw?.parts) ? raw.parts.slice(0, 150) : []) {
    const box = cleanBox(p?.box), name = text(p?.name, 60); if (!box || !name) continue
    let id = /^[a-z0-9]{1,12}$/.test(p.id) && !seen.has(p.id) ? p.id : ''; for (let n = 1; !id; n++) if (!seen.has('p' + n)) id = 'p' + n
    seen.add(id); parts.push({ id, name, kind: Object.hasOwn(KINDS, p.kind) ? p.kind : 'other', box, marking: text(p.marking, 60), certainty: ['read', 'guess', 'hand'].includes(p.certainty) ? p.certainty : 'guess', simple: words(p.simple), expert: words(p.expert), died: text(p.died, 300) })
  }
  const list = v => Array.isArray(v) ? v.slice(0, 80) : []
  return { name: text(raw?.name, 60) || 'My board', summary: text(raw?.summary, 200), parts,
    flow: list(raw?.flow).filter(e => Array.isArray(e) && e[0] !== e[1] && seen.has(e[0]) && seen.has(e[1])).map(e => [e[0], e[1]]), flowNote: text(raw?.flowNote, 200),
    tour: list(raw?.tour).filter(s => Array.isArray(s) && seen.has(s[0]) && text(s[1], 1)).slice(0, 8).map(s => [s[0], text(s[1], 200)]) }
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
