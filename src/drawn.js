import * as THREE from 'three'
import { setPlan, X, Y, canvasOf, label, std, M, Kit } from './kit.js'
import { KINDS } from './check.js'

/* ---------- how each kind of part is drawn: (kit, box in plan px, height, options) ---------- */
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), many = (n, f) => Array.from({ length: n }, (_, i) => f(i))
const tint = new Map(), paint = (c, rough = 0.55, metal = 0) => { const k = [c, rough, metal].join(); if (!tint.has(k)) tint.set(k, std({ color: c, roughness: rough, metalness: metal })); return tint.get(k) }
const BLUE = paint(0x1769b5, 0.45), GREEN = paint(0x2c7d4f, 0.6), IVORY = paint(0xe9e4d6, 0.5)
const bx = (k, [x, y, w, h], z0, z1, mat, r = 3) => w > 1 && h > 1 && k.box(x, y, w, h, z0, z1, mat, r, clamp(Math.min(w, h) / 350, 0.002, 0.03))
// a frame that points the open end of a part any way: u runs from the back to the mouth, v runs across
const frame = ([x, y, w, h], dir = 'r') => { const side = dir === 'l' || dir === 'r', L = side ? w : h, A = side ? h : w; return { L, A, at: (u, v, du, dv) => dir === 'r' ? [x + u, y + v, du, dv] : dir === 'l' ? [x + w - u - du, y + v, du, dv] : dir === 'b' ? [x + v, y + u, dv, du] : [x + v, y + h - u - du, dv, du] } }
const inset = ([x, y, w, h], a, b = a) => [x + a, y + b, w - 2 * a, h - 2 * b]
function mark(k, b, z, text, col = '#dfe2e4', turned) { // fits up to three lines of text onto the top of a part
  if (!text) return; const v = turned ?? b[3] > b[2] * 1.25, w = v ? b[3] : b[2], h = v ? b[2] : b[3], words = text.split(/\s+/); let best = { size: 0 }
  for (let n = 1; n <= Math.min(3, words.length); n++) { const lines = many(n, () => ''), goal = text.length / n; let i = 0; for (const t of words) { if (lines[i] && lines[i].length + t.length / 2 > goal && i < n - 1) i++; lines[i] += (lines[i] ? ' ' : '') + t } const size = Math.min(w * 0.86 / (Math.max(...lines.map(l => l.length)) * 0.66), h * 0.72 / n / 1.15, 60); if (size > best.size) best = { size, lines } }
  if (best.size < 7) return
  k.print(...b, z, (g, pw, ph) => { g.translate(pw / 2, ph / 2); if (v) g.rotate(-Math.PI / 2); g.font = `700 ${best.size}px Tektur`; g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; best.lines.forEach((t, i) => g.fillText(t, 0, (i - (best.lines.length - 1) / 2) * best.size * 1.15)) })
}
const dot = (k, b, z) => k.add(new THREE.CylinderGeometry(0.04, 0.04, 0.004, 20).rotateX(Math.PI / 2).translate(X(b[0] + 13), Y(b[1] + b[3] - 13), z), M.grey)
const shell = (k, b, H, o, floors = 1, mat = M.metal) => { // a metal box with an open end, for USB, HDMI and network sockets
  const F = frame(b, o.dir), t = clamp(Math.min(F.L, F.A) * 0.05, 3, 8), z = t / 100
  bx(k, F.at(0, 0, F.L, F.A), 0.02, 0.02 + z, mat); bx(k, F.at(0, 0, F.L, F.A), H - z, H, mat); bx(k, F.at(0, 0, F.L, t), 0.02, H, mat); bx(k, F.at(0, F.A - t, F.L, t), 0.02, H, mat); bx(k, F.at(0, t / 2, t, F.A - t), 0.03, H - z / 2, mat); bx(k, F.at(t, t, F.L * 0.45, F.A - 2 * t), 0.04, H - z, M.hole)
  for (let i = 0; i < floors; i++) { const a = H * i / floors, c = H / floors; if (i) bx(k, F.at(0, t, F.L - 2, F.A - 2 * t), a - z, a + z, mat); bx(k, F.at(F.L * 0.4, F.A * 0.14, F.L * 0.48, F.A * 0.72), a + c * (o.tongue ?? 0.42), a + c * ((o.tongue ?? 0.42) + 0.16), o.inner ? paint(o.inner) : M.black, 1) }
  if (F.L > 70) for (const v of [0.28, 0.62]) bx(k, F.at(F.L * 0.35, F.A * v, F.L * 0.3, F.A * 0.09), H - 0.01, H + 0.006, M.grey, 4)
}
const two = (k, b, H, mat) => { const v = b[3] > b[2], [x, y, w, h] = b, e = (v ? h : w) * 0.27; v ? (bx(k, [x, y, w, e], 0.01, H, M.tin, 2), bx(k, [x, y + h - e, w, e], 0.01, H, M.tin, 2), bx(k, [x + .5, y + e - 1, w - 1, h - 2 * e + 2], 0.02, H - 0.01, mat, 1)) : (bx(k, [x, y, e, h], 0.01, H, M.tin, 2), bx(k, [x + w - e, y, e, h], 0.01, H, M.tin, 2), bx(k, [x + e - 1, y + .5, w - 2 * e + 2, h - 1], 0.02, H - 0.01, mat, 1)) }
const spots = ([x, y, w, h], nx, ny) => many(nx * ny, i => [x + w / nx * (i % nx + .5), y + h / ny * (Math.floor(i / nx) + .5)])
const grid = (b, o) => { const v = b[3] > b[2], n = o.n ?? Math.max(1, Math.round(Math.max(b[2], b[3]) / 44)), r = o.rows ?? (Math.min(b[2], b[3]) > 62 ? 2 : 1); return v ? spots(b, r, n) : spots(b, n, r) }
export const LOOKS = {
  quad(k, b, H, o) { const [x, y, w, h] = b, i = clamp(Math.min(w, h) * 0.07, 4, 13), a = clamp(Math.round(w / 13), 4, 26), c = clamp(Math.round(h / 13), 4, 26), m = Math.min(w / a, h / c) * 0.5; many(a, j => bx(k, [x + i + (w - 2 * i) * (j + .5) / a - m / 2, y, m, h], 0.01, H * 0.34, M.tin, 1)); many(c, j => bx(k, [x, y + i + (h - 2 * i) * (j + .5) / c - m / 2, w, m], 0.01, H * 0.34, M.tin, 1)); const q = inset(b, i); bx(k, q, 0.02, H, o.body ?? M.chip); dot(k, q, H); mark(k, inset(q, 6), H, o.text) },
  dual(k, b, H, o) { const [x, y, w, h] = b, v = o.legs ? o.legs === 'v' : h > w, len = v ? h : w, wid = v ? w : h, n = o.n ?? clamp(Math.round(len / 13), 2, 27), i = clamp(wid * 0.13, 4, 22), m = len / n * 0.5; many(n, j => { const c = len * (j + .5) / n - m / 2; bx(k, v ? [x, y + c, w, m] : [x + c, y, m, h], 0.01, H * 0.36, M.tin, 1) }); const q = v ? inset(b, i, 0) : inset(b, 0, i); bx(k, q, 0.02, H, o.body ?? M.chip); if (wid > 40) dot(k, q, H); mark(k, inset(q, 4), H, o.text) },
  block(k, b, H, o) { bx(k, b, 0.02, H, o.body ?? M.chip, o.r ?? 3); if (Math.min(b[2], b[3]) > 60 && !o.r) dot(k, b, H); mark(k, inset(b, 5), H, o.text, o.ink) },
  lid(k, b, H, o) { bx(k, b, 0.02, H * 0.45, GREEN); bx(k, inset(b, b[2] * 0.06), H * 0.4, H, M.alu, 12); mark(k, inset(b, b[2] * 0.14), H, o.text, '#42474d') },
  shield(k, b, H, o) { bx(k, b, 0.02, H, M.metal, 6); mark(k, inset(b, b[2] * 0.1), H, o.text, '#42474d', o.turned) },
  radio(k, b, H, o) { const [x, y, w, h] = b, t = o.antenna * w; bx(k, b, 0.02, 0.1, paint(0x15191d)); const q = [x + w * 0.035, y + h * 0.045, w - t - w * 0.06, h * 0.91]; bx(k, q, 0.08, H, M.metal, 5); mark(k, inset(q, q[2] * 0.1), H, o.text, '#42474d'); many(14, i => { const c = x + w * 0.05 + (w - t - w * 0.05) * (i + .5) / 14; for (const v of [y - 3, y + h - 6]) bx(k, [c - 5, v, 10, 9], 0.02, 0.13, M.tin, 1) })
    const ax = x + w - t * 0.86, aw = t * 0.7, n = 6; many(n, i => { const yy = y + h * (0.1 + 0.8 * i / n); bx(k, [ax, yy, aw, 6], 0.09, 0.112, M.gold, 1); bx(k, [i % 2 ? ax : ax + aw - 6, yy, 6, h * 0.8 / n + (i < n - 1 ? 6 : 0)], 0.09, 0.112, M.gold, 1) }) },
  tab(k, b, H, o) { const F = frame(b, o.dir), n = o.n ?? 3, lg = o.long ?? 0.22; bx(k, F.at(F.L * 0.7, F.A * (o.full ? 0 : 0.2), F.L * 0.3, F.A * (o.full ? 1 : 0.6)), 0.01, 0.1, M.tin); many(n, i => o.n === 3 && o.cut && i === 1 ? 0 : bx(k, F.at(0, F.A * (i + .5) / n - F.A / n * 0.24, F.L * (lg + 0.08), F.A / n * 0.48), 0.01, H * 0.32, M.tin, 2)); const q = F.at(F.L * lg, 0, F.L * (0.84 - lg), F.A); bx(k, q, 0.03, H, M.chip); mark(k, inset(q, 5), H, o.text) },
  sot(k, b, H, o) { const F = frame(b, o.dir), n = o.n ?? 3, back = Math.ceil(n / 2), front = n - back; many(back, i => bx(k, F.at(0, F.A * (back > 1 ? i / (back - 1) * 0.76 + 0.02 : 0.39), F.L * 0.4, F.A * 0.2), 0.01, H * 0.4, M.tin, 1)); many(front, i => bx(k, F.at(F.L * 0.6, F.A * (front > 1 ? i / (front - 1) * 0.76 + 0.02 : 0.39), F.L * 0.4, F.A * 0.2), 0.01, H * 0.4, M.tin, 1)); bx(k, F.at(F.L * 0.24, 0, F.L * 0.52, F.A), 0.03, H, M.chip) },
  cap: (k, b, H, o) => two(k, b, H, o.body ?? M.tan), res: (k, b, H, o) => { two(k, b, H, o.body ?? M.black); if (o.text) mark(k, inset(b, b[2] > b[3] ? b[2] * 0.27 : 1, b[2] > b[3] ? 1 : b[3] * 0.27), H, o.text, '#fff') }, led: (k, b, H) => two(k, b, H, M.cream),
  diode(k, b, H, o) { const v = b[3] > b[2], [x, y, w, h] = b, F = frame(b, v ? 'b' : 'r'); bx(k, F.at(0, F.A * 0.14, F.L, F.A * 0.72), 0.01, H * 0.4, M.tin); bx(k, F.at(F.L * 0.15, 0, F.L * 0.7, F.A), 0.03, H, M.black); const e = o.flip ? 0.2 : 0.7; bx(k, F.at(F.L * e, 0.5, F.L * 0.08, F.A - 1), H - 0.03, H + 0.004, M.pale, 1); mark(k, F.at(F.L * (o.flip ? 0.3 : 0.17), 0, F.L * 0.5, F.A), H, o.text) },
  can(k, b, H, o) { const [x, y, w, h] = b, r = Math.min(w, h) / 2, cx = x + w / 2, cy = y + h / 2, R = r / 100 * 0.95, n = Math.max(1, Math.round(Math.max(w, h) / Math.min(w, h))); for (let i = 0; i < n; i++) { const px = n > 1 && w > h ? x + w * (i + .5) / n : cx, py = n > 1 && h > w ? y + h * (i + .5) / n : cy; bx(k, [px - r, py - r, 2 * r, 2 * r], 0.02, 0.15, M.black, r * 0.3)
    k.turned([[0, 0.12], [R * .95, 0.12], [R, 0.16], [R, H * 0.2], [R * .92, H * 0.24], [R * .92, H * 0.27], [R, H * 0.31], [R, H - 0.07], [R * .95, H - 0.015], [R * .88, H], [0, H]], px, py, M.alu); const q = r * 0.86; k.print(px - q, py - q, 2 * q, 2 * q, H, (g, a) => { g.beginPath(); g.arc(q, q, q * .97, .5, Math.PI - .5); g.fillStyle = '#23262b'; g.fill(); if (o.text) label(o.text, q * 1.5 / Math.max(3, o.text.length * 0.7), '#23262b')(g, a, a * 0.68) }) } },
  coil(k, b, H, o) { const [x, y, w, h] = b, r = Math.min(w, h) / 200; bx(k, b, 0.02, H * 0.94, M.chip, Math.min(w, h) * 0.16); if (o.plain) return; k.turned([[0, H * 0.9], [r * .92, H * 0.9], [r * .92, H * 0.94], [r * .84, H * 0.98], [r * .74, H * 0.98], [r * .72, H], [0, H]], x + w / 2, y + h / 2, paint(0x33363c, 0.7)); mark(k, inset(b, w * 0.2, h * 0.3), H, o.text) },
  crystal(k, b, H, o) { const q = Math.min(b[2], b[3]); bx(k, b, 0.02, H * 0.3, M.gold, 4); bx(k, inset(b, q * 0.07), H * 0.2, H, M.metal, q * (o.round ? 0.44 : 0.1)); mark(k, inset(b, q * 0.16), H, o.text, '#3a3d42') },
  button(k, b, H, o) { const [x, y, w, h] = b, F = frame(b, w > h ? 'r' : 'b'), s = Math.min(F.A, F.L * 0.7), u = (F.L - s) / 2; for (const v of [0.08, 0.72]) bx(k, F.at(0, F.A * v, F.L, F.A * 0.2), 0.01, H * 0.2, M.tin); bx(k, F.at(u, 0, s, F.A), 0.02, H * 0.66, M.metal, 5); k.add(new THREE.CylinderGeometry(s / 320, s / 300, H * 0.42, 40).rotateX(Math.PI / 2).translate(X(x + w / 2), Y(y + h / 2), H * 0.79), o.white ? M.cream : M.black) },
  usba: (k, b, H, o) => shell(k, b, H, { tongue: 0.52, ...o }, 2), usb: (k, b, H, o) => shell(k, b, H, o), lan(k, b, H, o) { shell(k, b, H, { ...o, tongue: 0.12 }); const F = frame(b, o.dir); for (const v of [0.08, 0.78]) bx(k, F.at(F.L - 8, F.A * v, 7, F.A * 0.14), H * 0.74, H * 0.88, v < 0.5 ? paint(0x62d06d) : paint(0xf2b63c), 1) },
  audio(k, b, H, o) { const F = frame(b, o.dir), c = F.at(F.L * 0.84, F.A / 2, 0, 0), side = 'lr'.includes(o.dir ?? 'r'); bx(k, F.at(0, 0, F.L * 0.84, F.A), 0.02, H, M.black, 5); const g = new THREE.CylinderGeometry(F.A / 235, F.A / 235, F.L * 0.0034, 36); side ? g.rotateZ(Math.PI / 2) : 0; k.add(g.translate(X(c[0]), Y(c[1]), H / 2), M.black); const q = F.at(F.L + 1, F.A / 2, 0, 0), i = new THREE.CylinderGeometry(F.A / 420, F.A / 420, 0.01, 30); side ? i.rotateZ(Math.PI / 2) : 0; k.add(i.translate(X(q[0]), Y(q[1]), H / 2), M.hole) },
  ribbon(k, b, H, o) { const F = frame(b, b[3] > b[2] ? 'r' : 'b'); bx(k, F.at(0, F.A * 0.02, F.L * 0.62, F.A * 0.96), 0.02, H, IVORY); bx(k, F.at(F.L * 0.5, 0, F.L * 0.5, F.A), H * 0.3, H * 0.9, M.black); bx(k, F.at(F.L * 0.36, F.A * 0.09, F.L * 0.09, F.A * 0.82), H - 0.02, H + 0.004, M.hole, 1) },
  pins(k, b, H, o) { const p = grid(b, o), s = Math.min(...(p.length > 1 ? [Math.max(12, Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]))] : [Math.min(b[2], b[3])]), Math.min(b[2], b[3]) / (o.rows ?? (Math.min(b[2], b[3]) > 62 ? 2 : 1))); for (const [x, y] of p) { bx(k, [x - s * .49, y - s * .49, s * .98, s * .98], 0.02, H * 0.28, M.black, s * 0.22); bx(k, [x - s * .13, y - s * .13, s * .26, s * .26], H * 0.2, H, M.gold, 1) } },
  jumper(k, b, H, o) { const q = Math.min(b[2], b[3]); bx(k, b, 0.02, H * 0.26, M.black); for (const [x, y] of grid(b, { n: 2, rows: 1 })) bx(k, [x - q * .13, y - q * .13, q * .26, q * .26], H * 0.2, H, M.gold, 1); bx(k, inset(b, q * 0.04), H * 0.28, H * 0.92, M.chip, q * 0.12) },
  socket(k, b, H, o) { const p = grid(b, o), s = Math.min(b[2] / Math.max(1, Math.round(b[2] / 44)), 40, Math.min(b[2], b[3])); bx(k, b, 0.02, H * 0.96, o.body ?? M.black); for (const [x, y] of p) { bx(k, [x - s * .38, y - s * .38, s * .76, s * .76], H * 0.9, H, o.body ?? M.chip, 3); bx(k, [x - s * .18, y - s * .18, s * .36, s * .36], H * 0.95, H + 0.005, M.hole, 1) } },
  joints: (k, b, H, o) => { for (const [x, y] of grid(b, o)) { k.turned([[0, 0.02], [0.17, 0.02], [0.15, 0.05], [0.09, 0.1], [0.07, 0.16], [0, 0.18]], x, y, M.tin) } },
  pads: (k, b, H, o) => { const q = Math.min(b[2], b[3]); for (const [x, y] of grid(b, o)) { bx(k, [x - (b[3] > b[2] ? b[2] / 2 : q * .36), y - (b[3] > b[2] ? q * .36 : b[3] / 2), b[3] > b[2] ? b[2] : q * .72, b[3] > b[2] || o.solid ? q * (o.solid ? 1 : .72) : b[3]], 0.004, 0.03, o.tin ? M.tin : M.gold, 6); if (!o.solid) k.add(new THREE.CylinderGeometry(q / 480, q / 480, 0.004, 24).rotateX(Math.PI / 2).translate(X(x), Y(y), 0.032), M.hole) } },
  terminal(k, b, H, o) { const F = frame(b, o.dir), n = o.n ?? Math.max(1, Math.round(F.A / 110)); bx(k, F.at(0, 0, F.L, F.A), 0.02, H * 0.8, o.body ?? BLUE); bx(k, F.at(F.L * 0.08, 0, F.L * 0.72, F.A), H * 0.7, H, o.body ?? BLUE); many(n, i => { const v = F.A * (i + .5) / n, s = F.A / n, [cx, cy] = F.at(F.L * 0.44, v, 0, 0), r = Math.min(s, F.L) * 0.0029; k.turned([[0, H + .004], [r * .85, H + .004], [r * .95, H - .02]].reverse(), cx, cy, M.metal); bx(k, [cx - r * 80, cy - 3, r * 160, 6], H, H + 0.01, M.grey, 1); bx(k, [cx - 3, cy - r * 80, 6, r * 160], H, H + 0.01, M.grey, 1); bx(k, F.at(F.L - 5, v - s * 0.28, 6, s * 0.56), H * 0.12, H * 0.55, M.hole, 2) }) },
  trimmer(k, b, H, o) { bx(k, b, 0.02, H, BLUE); mark(k, [b[0] + b[3], b[1], b[2] - b[3], b[3]], H, o.text, '#0a2340'); const r = b[3] / 260; k.turned([[0, H + 0.1], [r * .9, H + 0.1], [r, H + 0.08], [r, H - 0.02]].reverse(), b[0] + b[3] * 0.52, b[1] + b[3] * 0.5, M.gold); bx(k, [b[0] + b[3] * 0.52 - r * 90, b[1] + b[3] * 0.5 - 3, r * 180, 6], H + 0.095, H + 0.106, M.brown, 1) },
  fins(k, b, H, o) { const [x, y, w, d] = b, h = o.arms ? d * 1.87 : d * 1.5, dark = paint(0x25282d, 0.4, 0.5); bx(k, [x, y + h * 0.52, w, h * 0.13], 0.05, H, dark); many(6, i => bx(k, [x + (w - 12) * i / 5, y, 12, h * 0.55], 0.05, H, dark, 2)); if (o.arms) for (const u of [0, w - 12]) bx(k, [x + u, y + h * 0.6, 12, h * 0.4], 0.05, H, dark, 2) },
  tower(k, b, H, o) { const [x, y, w, h] = b, n = 15, d = h * 0.36; bx(k, [x, y, w, d * 0.35], 0.3, H, M.alu); bx(k, [x, y + d * 0.3, w, d * 0.7], 0.3, H * 0.76, M.chip); many(n, i => { const c = x + w * (i + .5) / n, long = i % 2, yy = y + (long ? h - 8 : h * 0.62); bx(k, [c - 4, y + d * 0.6, 8, yy - y - d * 0.6 + 8], 0.3, 0.36, M.tin, 1); bx(k, [c - 4, yy, 8, 8], 0.02, 0.36, M.tin, 1) }); k.add(new THREE.SphereGeometry(0.17, 24, 12).scale(1, 0.4, 1).translate(X(x + w / 2), Y(y + d), H * 0.6), M.metal) },
  card(k, b) { const [x, y, w, h] = b; bx(k, [x, y, w * 5, h], -0.52, -0.42, M.chip, 6); bx(k, [x + w * 1.4, y - 8, w * 4.6, h + 16], -0.6, -0.34, M.metal) },
  battery(k, b, H) { const r = Math.min(b[2], b[3]) / 200, x = b[0] + b[2] / 2, y = b[1] + b[3] / 2; bx(k, b, 0.02, H * 0.4, M.black, 8); k.turned([[0, 0.05], [r * .9, 0.05], [r * .93, H - 0.05], [r * .88, H], [0, H]], x, y, M.metal) },
}
const THROUGH = { pins: 1, jumper: 1, joints: 1, socket: 1, terminal: 1, usba: 1, lan: 1, trimmer: 1, tower: 1 }
const pinsUnder = (look, b, o) => !THROUGH[look] ? undefined : look === 'jumper' ? grid(b, { n: 2, rows: 1 }) : look === 'terminal' ? (F => many(o.n, i => F.at(F.L * 0.4, F.A * (i + .5) / o.n, 0, 0).slice(0, 2)))(frame(b, o.dir)) : look === 'tower' ? many(15, i => [b[0] + b[2] * (i + .5) / 15, b[1] + (i % 2 ? b[3] - 4 : b[3] * 0.62 + 4)]) : look === 'usba' || look === 'lan' ? spots(b, 2, 3).slice(0, 5) : look === 'trimmer' ? spots(b, 3, 1) : grid(b, o)

/* ---------- drawing the flat board ---------- */
const hsl = c => '#' + c.getHexString(), colours = hex => { const c = new THREE.Color(hex), o = c.getHSL({}), s = l => hsl(new THREE.Color().setHSL(o.h, Math.min(1, o.s * (l < o.l ? 1.1 : 0.85)), l)); return { MASK: hsl(c), GAP: s(o.l * 0.55), LINE: s(Math.min(0.62, o.l * 1.35 + 0.05)), SILK: '#eef4f1' } }
const speckle = (g, w, h) => { for (let i = 0; i < 20000; i++) { g.fillStyle = i % 2 ? '#ffffff08' : '#0000000b'; g.fillRect(Math.random() * w, Math.random() * h, 2.2, 2.2) } }
const route = ([x0, y0], [x1, y1]) => { const dx = x1 - x0, dy = y1 - y0, d = Math.min(Math.abs(dx), Math.abs(dy)), sx = Math.sign(dx), sy = Math.sign(dy), a = Math.abs(dx) > Math.abs(dy) ? [x0 + sx * (Math.abs(dx) - d) / 2, y0] : [x0, y0 + sy * (Math.abs(dy) - d) / 2]; return `M${x0} ${y0}L${a[0]} ${a[1]}L${a[0] + sx * d} ${a[1] + sy * d}L${x1} ${y1}` }
const lay = (g, C, list, w) => { for (const [c, k] of [[C.GAP, w + 7], [C.LINE, w]]) { g.strokeStyle = c; g.lineWidth = k; list.forEach(d => g.stroke(new Path2D(d))) } }
const ring = (g, C, x, y, r, col = '#d5d8d6') => { for (const [c, q] of [[C.GAP, r + 5], [col, r], ['#0d1512', r * .5]]) { g.fillStyle = c; g.beginPath(); g.arc(x, y, q, 0, 7); g.fill() } }
const say = (g, t, x, y, size, turn = 0, col = '#eef4f1') => { g.save(); g.translate(x, y); label(t, size, col, turn)(g, 0, 0); g.restore() }

// A library board: everything is given in millimetres.
export function drawnBoard(def) {
  const s = def.scale, mm = b => b.map(v => v * s), [bw, bh] = mm(def.size), over = def.over ?? [0, 0, 0, 0]
  setPlan(bw, bh, bw / 2 + (over[2] - over[0]) * s / 2, bh / 2 + (over[3] - over[1]) * s / 2)
  const parts = def.parts.map(p => { const boxes = p.boxes.map(mm), H = Math.max(0.03, p.tall * s / 100), o = { ...p.draw, body: p.draw.body && paint(p.draw.body) }; return { ...p, boxes, top: H, joints: pinsUnder(p.look, boxes[0], o), at: p.pin ?? [.5, .5], apart: p.lift ?? 1 + H * 0.9, draw(k) { boxes.forEach(b => LOOKS[p.look](k, b, H, o)) } } })
  const r = (def.corner ?? 1) * s / 100, x0 = X(0), x1 = X(bw), y0 = Y(bh), y1 = Y(0), Q = Math.PI / 2, shape = new THREE.Shape().moveTo(x0 + r, y0).lineTo(x1 - r, y0).absarc(x1 - r, y0 + r, r, -Q, 0).lineTo(x1, y1 - r).absarc(x1 - r, y1 - r, r, 0, Q).lineTo(x0 + r, y1).absarc(x0 + r, y1 - r, r, Q, 2 * Q).lineTo(x0, y0 + r).absarc(x0 + r, y0 + r, r, 2 * Q, 3 * Q), holes = def.holes.map(mm)
  for (const [x, y] of holes) shape.holes.push(new THREE.Path().absarc(X(x), Y(y), def.drill * s / 200, 0, 7, true))
  const C = colours(def.mask), by = new Map(parts.map(p => [p.id, p])), mid = b => [b[0] + b[2] / 2, b[1] + b[3] / 2], small = p => ['cap', 'res', 'led'].includes(p.look), hubs = parts.filter(p => !small(p) && p.top > 0.04).flatMap(p => p.boxes.map(mid))
  const buses = (def.buses ?? []).flatMap(([ax, ay, adx, ady, bx, by, bdx, bdy, n]) => many(n, i => route(mm([ax + adx * i, ay + ady * i]), mm([bx + bdx * i, by + bdy * i]))))
  const wide = def.flow.filter(([a, b]) => by.has(a) && by.has(b)).map(([a, b]) => route(mid(by.get(a).boxes[0]), mid(by.get(b).boxes[0]))), stubs = [], vias = []
  for (const p of parts.filter(small)) p.boxes.forEach((b, i) => { const v = b[3] > b[2], m = mid(b), near = [...hubs].sort((a, c) => Math.hypot(a[0] - m[0], a[1] - m[1]) - Math.hypot(c[0] - m[0], c[1] - m[1])); stubs.push(route(v ? [m[0], b[1]] : [b[0], m[1]], near[0])); const e = v ? [m[0], b[1] + b[3] + 22] : [b[0] + b[2] + 22, m[1]]; if (i % 2 === 0) { stubs.push(route(v ? [m[0], b[1] + b[3]] : [b[0] + b[2], m[1]], e)); vias.push(e) } })
  const flat = (g, back) => { g.fillStyle = C.MASK; g.fillRect(0, 0, bw, bh); lay(g, C, wide, 13); lay(g, C, buses, 4.5); if (!back) lay(g, C, stubs, 4); vias.forEach(([x, y]) => ring(g, C, x, y, 6, C.LINE)); holes.forEach(([x, y]) => { g.fillStyle = def.holeRing ?? '#d5d8d6'; g.beginPath(); g.arc(x, y, def.drill * s * 0.95, 0, 7); g.fill() }) }
  const front = canvasOf(bw, bh, 2.4, g => {
    flat(g); for (const p of parts) for (const b of p.boxes) { if (p.top <= 0.04) continue; const v = b[3] > b[2]; g.fillStyle = '#ccd0ce'; if (small(p) || p.look === 'diode') { const e = .3; v ? (g.fillRect(b[0], b[1], b[2], b[3] * e), g.fillRect(b[0], b[1] + b[3] * (1 - e), b[2], b[3] * e)) : (g.fillRect(b[0], b[1], b[2] * e, b[3]), g.fillRect(b[0] + b[2] * (1 - e), b[1], b[2] * e, b[3])) } else if (['quad', 'dual', 'tab', 'sot', 'crystal', 'coil', 'can', 'button'].includes(p.look)) { g.strokeStyle = C.SILK; g.lineWidth = 3; g.strokeRect(b[0] - 7, b[1] - 7, b[2] + 14, b[3] + 14); g.fillStyle = C.GAP; g.fillRect(...b); g.setLineDash([7, 7]); g.lineWidth = 12; g.strokeStyle = '#ccd0ce'; g.strokeRect(b[0] + 5, b[1] + 5, b[2] - 10, b[3] - 10); g.setLineDash([]) } }
    parts.forEach(p => p.joints?.forEach(([x, y]) => ring(g, C, x, y, 11)))
    for (const [t, x, y, size, turn = 0] of def.silk) say(g, t, x * s, y * s, size * s, turn * Math.PI / 180); for (const [list, x, y, dx, dy, size, turn] of def.rows ?? []) list.split(' ').forEach((t, i) => say(g, t, (x + dx * i) * s, (y + dy * i) * s, size * s, turn * Math.PI / 180))
    speckle(g, bw, bh)
  })
  const rear = canvasOf(bw, bh, 2, g => { flat(g, true); parts.forEach(p => p.joints?.forEach(([x, y]) => ring(g, C, x, y, 14))); g.save(); g.translate(bw / 2, bh / 2); g.scale(-1, 1); say(g, def.name.toUpperCase(), 0, 0, 44, Math.PI); g.restore(); speckle(g, bw, bh) })
  return { ...def, parts, shape, holes: def.posts ? def.posts.map(mm) : holes, screws: !def.posts, front, rear, oneSided: !parts.some(p => p.joints), edge: new THREE.Color(C.GAP).getHex() }
}

/* ---------- an uploaded photo, redrawn ---------- */
const lum = (r, g, b) => 0.3 * r + 0.59 * g + 0.11 * b, mix = (a, b, t) => a + (b - a) * t, step = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
export function photoBoard(board, img) {
  const k = Math.min(1360 / img.naturalWidth, 1000 / img.naturalHeight), w = img.naturalWidth * k, h = img.naturalHeight * k; setPlan(w, h)
  const GW = 260, GH = Math.round(GW * h / w), tiny = canvasOf(GW, GH, 1, g => { g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, GW, GH) }).getContext('2d').getImageData(0, 0, GW, GH).data, px = (x, y) => { const i = (clamp(y | 0, 0, GH - 1) * GW + clamp(x | 0, 0, GW - 1)) * 4; return [tiny[i], tiny[i + 1], tiny[i + 2]] }
  const taken = new Uint8Array(GW * GH); for (const { box: [x, y, bw, bh] } of board.parts) for (let j = Math.floor(y * GH) - 1; j <= (y + bh) * GH + 1; j++) for (let i = Math.floor(x * GW) - 1; i <= (x + bw) * GW + 1; i++) if (i >= 0 && j >= 0 && i < GW && j < GH) taken[j * GW + i] = 1
  const free = many(GW * GH, i => i).filter(i => !taken[i] && Math.min(tiny[i * 4], tiny[i * 4 + 1], tiny[i * 4 + 2]) < 185), middle = c => { const v = free.map(i => tiny[i * 4 + c]).sort((a, b) => a - b); return v[v.length >> 1] ?? [30, 110, 70][c] }, base = [0, 1, 2].map(middle), Lb = lum(...base)
  // the board's own colour, made a little cleaner than the photo has it
  const o = new THREE.Color(`rgb(${base})`).getHSL({}), C = colours(new THREE.Color().setHSL(o.h, o.s < 0.12 ? o.s : clamp(o.s * 1.15, 0.45, 0.9), clamp(o.l, 0.035, 0.6)).getHex()), rgb = c => { const n = parseInt(c.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255] }, [mask, gap, line, silk] = [C.MASK, C.GAP, C.LINE, '#dfe5e1'].map(rgb)
  const { shape, inside } = outline(px, taken, GW, GH, w, h, Lb)
  const parts = board.parts.map(p => {
    const b = [p.box[0] * w, p.box[1] * h, p.box[2] * w, p.box[3] * h], [x, y, bw, bh] = b, least = Math.min(bw, bh), c = [0, 0, 0]; let n = 0
    for (let i = 0; i < 25; i++) { const q = px((x + bw * (0.3 + 0.1 * (i % 5))) / w * GW, (y + bh * (0.3 + 0.1 * Math.floor(i / 5))) / h * GH); q.forEach((v, j) => c[j] += v); n++ } c.forEach((v, i) => c[i] = v / n)
    const [look, opt] = guess(p, b, c, w, h), H = Math.min(KINDS[p.kind], 0.07 + least / 100 * (look === 'can' ? 1.1 : 0.55)), opts = { ...opt, text: p.marking }
    return { ...p, name: p.name[0].toUpperCase() + p.name.slice(1), ref: p.marking.length > 14 ? p.marking.slice(0, 13) + '…' : p.marking, val: { read: 'Read from the part', guess: 'Best guess', hand: 'Marked by you' }[p.certainty], simple: told(p.simple), expert: told(p.expert), boxes: [b], top: H, at: [.5, .5], apart: 1 + H * 1.3, draw(kit) { LOOKS[look](kit, b, H, opts) } }
  })
  const front = canvasOf(w, h, 1.8, g => { // the real tracks, pads and printing, redrawn in a few flat colours
    g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, w, h); const cw = g.canvas.width, d = g.getImageData(0, 0, cw, g.canvas.height), a = d.data
    for (let i = 0; i < a.length; i += 4) { const R = a[i], G = a[i + 1], B = a[i + 2], L = lum(R, G, B), sat = Math.max(R, G, B) - Math.min(R, G, B), off = Math.hypot(R - L - (base[0] - Lb), G - L - (base[1] - Lb), B - L - (base[2] - Lb))
      const up = step(Lb * 1.14 + 5, Lb * 1.3 + 14, L), down = 1 - step(Lb * 0.62, Lb * 0.8, L), white = step(Lb + 48, Lb + 92, L) * (1 - step(60, 110, sat)), own = step(75, 110, off) * step(50, 90, sat)
      for (let c = 0; c < 3; c++) { let v = mix(mix(mask[c], gap[c], down), line[c], up); v = mix(v, silk[c], white); a[i + c] = mix(v, Math.round(a[i + c] / 36) * 36, own) } }
    g.putImageData(d, 0, 0)
    for (const p of parts) { const [x, y, bw, bh] = p.boxes[0]; g.fillStyle = C.GAP; g.fillRect(x - 3, y - 3, bw + 6, bh + 6); g.fillStyle = C.MASK; g.fillRect(x, y, bw, bh) }
    speckle(g, w, h)
  })
  const holes = [[0, 0], [1, 0], [1, 1], [0, 1]].flatMap(([a, b]) => { for (const q of [60, 110, 160, 220]) { const p = [a ? w - q : q, b ? h - q : q]; if (inside(...p)) return [p] } return [] })
  return { ...board, parts, shape, holes, front, rear: canvasOf(w, h, 0.5, g => { g.fillStyle = C.MASK; g.fillRect(0, 0, w, h) }), edge: new THREE.Color(C.GAP).getHex(), oneSided: true }
}
const told = w => w.does || w.here ? w : { does: 'No explanation yet. Use Edit to add one.', here: '' }
function guess(p, b, c, w, h) { // which drawing suits this part, from its kind, name, shape and colour in the photo
  const [x, y, bw, bh] = b, is = r => r.test(p.name), long = Math.max(bw, bh) / Math.min(bw, bh), L = lum(...c), sat = Math.max(...c) - Math.min(...c), own = paint(new THREE.Color(`rgb(${c.map(Math.round)})`).getHex()), gaps = { l: x, r: w - x - bw, t: y, b: h - y - bh }, dir = Object.keys(gaps).sort((i, j) => gaps[i] - gaps[j])[0], sock = sat > 60 || L > 120 ? { body: own } : {}
  switch (p.kind) {
    case 'chip': return Math.min(bw, bh) < 26 ? ['sot', { n: 6 }] : long < 1.3 ? ['quad', {}] : ['dual', {}]
    case 'module': return ['shield', {}]
    case 'connector': return is(/ethernet|lan|network|rj-?45/i) ? ['lan', { dir }] : is(/usb|hdmi|display|micro/i) ? ['usb', { dir }] : is(/terminal|screw/i) ? ['terminal', { dir, body: own }] : is(/audio|headphone|jack/i) ? ['audio', { dir }] : is(/ribbon|flat|ffc|fpc|camera/i) ? ['ribbon', {}] : ['socket', sock]
    case 'header': return is(/socket|female/i) ? ['socket', sock] : ['pins', {}]
    case 'capacitor': return Math.min(bw, bh) > 48 && long < 1.35 || is(/electrolytic|big|round/i) ? ['can', {}] : ['cap', {}]
    case 'small': return is(/capacitor/i) || !is(/resistor/i) && c[0] - c[2] > 45 ? ['cap', {}] : ['res', {}]
    case 'coil': return ['coil', {}]
    case 'crystal': return ['crystal', { round: long > 1.8 }]
    case 'button': return ['button', { white: L > 110 }]
    case 'light': return ['led', {}]
    case 'diode': return ['diode', {}]
    case 'transistor': return Math.min(bw, bh) > 50 ? ['tab', { dir: bw > bh ? 'r' : 'b' }] : ['sot', { dir: bw > bh ? 'r' : 'b' }]
    case 'heatsink': return ['fins', {}]
    case 'battery': return ['battery', {}]
    default: return ['block', { body: own }]
  }
}
// Finds the board's true edge: large white areas in the photo are background, so notches and big holes get cut out.
function outline(px, taken, W, H, w, h, Lb) {
  const cut = new Uint8Array(W * H); if (Lb < 170) { // shortcut: only a white background is recognised, and not on white boards; add an outline tool if that matters
    const near = i => [i % W ? i - 1 : -1, i % W < W - 1 ? i + 1 : -1, i - W, i + W].filter(j => j >= 0 && j < W * H), pale = (least, most) => many(W * H, i => { if (taken[i]) return false; const q = px(i % W, i / W), m = Math.min(...q); return m > least && Math.max(...q) - m < most }), white = pale(188, 26), shaded = pale(Math.max(135, Lb + 25), 75)
    const spread = (from, ok) => { const seen = new Set(from), list = [...from]; for (let q = 0; q < list.length; q++) for (const j of near(list[q])) if (ok[j] && !seen.has(j)) { seen.add(j); list.push(j) } return list }
    // white printing sits inside the board; real gaps are round or reach its edge
    const solid = l => { let a = W, b = 0, c = H, d = 0; for (const i of l) { const x = i % W, y = i / W | 0; a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, y); d = Math.max(d, y) } const full = l.length / ((b - a + 1) * (d - c + 1)), round = Math.abs((b - a + 1) / (d - c + 1) - 1) < 0.2 && Math.abs(full - Math.PI / 4) < 0.1; return round || full > 0.62 && (!a || !c || b === W - 1 || d === H - 1) }, seen = new Uint8Array(W * H)
    for (let s = 0; s < W * H; s++) { if (!white[s] || seen[s]) continue; const blob = spread([s], white); blob.forEach(i => seen[i] = 1); if (blob.length < W * H * 0.002) continue; const wider = spread(blob, shaded), use = solid(wider) ? wider : solid(blob) ? blob : []; use.forEach(i => { cut[i] = 1; near(i).forEach(j => { if (!taken[j]) cut[j] = 1 }) }) } }
  const on = (x, y) => x >= 0 && y >= 0 && x < W && y < H && !cut[y * W + x], next = new Map(), add = (a, b, c, d) => { const k = a + ',' + b; next.has(k) ? next.get(k).push([c, d]) : next.set(k, [[c, d]]) }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (on(x, y)) { if (!on(x, y - 1)) add(x, y, x + 1, y); if (!on(x + 1, y)) add(x + 1, y, x + 1, y + 1); if (!on(x, y + 1)) add(x + 1, y + 1, x, y + 1); if (!on(x - 1, y)) add(x, y + 1, x, y) }
  const loops = []; for (const start of next.keys()) while (next.get(start)?.length) { const loop = []; let p = start.split(',').map(Number); for (;;) { const o = next.get(p + ''); if (!o?.length) break; loop.push(p); p = o.pop() } if (loop.length > 8) loops.push(loop) }
  const area = l => l.reduce((s, [x, y], i) => { const [a, b] = l[(i + 1) % l.length]; return s + x * b - a * y }, 0) / 2
  const thin = (l, e) => { if (l.length < 3) return l; const [a, b] = [l[0], l.at(-1)], n = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; let far = 0, at = 0; l.forEach((p, i) => { const d = a[0] === b[0] && a[1] === b[1] ? Math.hypot(p[0] - a[0], p[1] - a[1]) : Math.abs((b[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (b[1] - a[1])) / n; if (d > far) { far = d; at = i } }); return far > e ? [...thin(l.slice(0, at + 1), e).slice(0, -1), ...thin(l.slice(at), e)] : [a, b] }
  const V = l => l.map(([x, y]) => new THREE.Vector2(X(x / W * w), Y(y / H * h))), tidy = l => thin([...l, l[0]], 1.3).slice(0, -1); loops.sort((a, b) => Math.abs(area(b)) - Math.abs(area(a)))
  const shape = new THREE.Shape(V(tidy(loops[0]))); for (const l of loops.slice(1)) if (area(l) < 0) { const xs = l.map(p => p[0]), ys = l.map(p => p[1]), a = Math.min(...xs), b = Math.max(...xs), c = Math.min(...ys), d = Math.max(...ys), size = Math.abs(area(l)), round = Math.abs((b - a) / (d - c) - 1) < 0.25 && Math.abs(size / ((b - a) * (d - c)) - Math.PI / 4) < 0.09
    shape.holes.push(round ? new THREE.Path().absarc(X((a + b) / 2 / W * w), Y((c + d) / 2 / H * h), Math.sqrt(size / Math.PI) / W * w / 100, 0, 7, true) : new THREE.Path(V(tidy(l)))) }
  return { shape, inside: (x, y) => { const i = Math.round(x / w * W), j = Math.round(y / h * H); return many(49, n => on(i + (n % 7 - 3) * 3, j + (Math.floor(n / 7) - 3) * 3)).every(Boolean) } }
}
