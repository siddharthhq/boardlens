import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Shared drawing kit. Positions are pixels on a flat plan of the board; 1 unit = 100px. The page shows one board at a time, so the plan's size is set once.
export let PW, PH, CX, CY
export const T = 0.32, setPlan = (w, h, cx = w / 2, cy = h / 2) => { PW = w; PH = h; CX = cx; CY = cy }
export const X = x => (x - CX) / 100, Y = y => (CY - y) / 100
export const canvasOf = (w, h, k, paint) => { const c = Object.assign(document.createElement('canvas'), { width: Math.round(w * k), height: Math.round(h * k) }), g = c.getContext('2d'); g.scale(k, k); g.lineJoin = g.lineCap = 'round'; paint(g, w, h); return c }
export const texture = src => { const t = new THREE.CanvasTexture(src); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t }
export const std = o => new THREE.MeshStandardMaterial(o)
export const M = {
  black: std({ color: 0x1b1d21, roughness: 0.5 }), chip: std({ color: 0x24262b, roughness: 0.62 }), hole: std({ color: 0x040405, roughness: 1 }),
  metal: std({ color: 0xc4c8cc, roughness: 0.3, metalness: 0.85 }), alu: std({ color: 0xe0e3e6, roughness: 0.34, metalness: 0.8 }), tin: std({ color: 0xd3d6d8, roughness: 0.38, metalness: 0.75 }),
  gold: std({ color: 0xe5b64c, roughness: 0.3, metalness: 0.85 }), white: std({ color: 0xf1eee4, roughness: 0.5 }), cream: std({ color: 0xf0d9a0, roughness: 0.45 }), tan: std({ color: 0xc08e4f, roughness: 0.55 }), pale: std({ color: 0xd9d6cd, roughness: 0.55 }), grey: std({ color: 0x6d6a68, roughness: 0.6 }), amber: std({ color: 0xf0ab2e, roughness: 0.45 }), brown: std({ color: 0x4a322b, roughness: 0.6 }),
}
export function rounded(x, y, w, h, r = 4) {
  const s = new THREE.Shape(), l = X(x), t = Y(y), R = X(x + w), b = Y(y + h), q = r / 100, H = Math.PI / 2
  return s.moveTo(l + q, b).lineTo(R - q, b).absarc(R - q, b + q, q, -H, 0).lineTo(R, t - q).absarc(R - q, t - q, q, 0, H).lineTo(l + q, t).absarc(l + q, t - q, q, H, 2 * H).lineTo(l, b + q).absarc(l + q, b + q, q, 2 * H, 3 * H)
}
export const label = (t, size, col = '#e9ebec', turn = 0) => (g, w, h) => { g.translate(w / 2, h / 2); g.rotate(turn); g.font = `700 ${size}px Tektur`; g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 0, size * 0.06) }
export class Kit { // gathers solids and merges them by material, so each part is only a few draw calls
  constructor() { this.by = new Map(); this.extra = [] }
  add(geo, mat) { geo = geo.index ? geo.toNonIndexed() : geo; for (const k of Object.keys(geo.attributes)) if (!['position', 'normal'].includes(k)) geo.deleteAttribute(k); geo.clearGroups(); this.by.has(mat) ? this.by.get(mat).push(geo) : this.by.set(mat, [geo]); return this }
  box(x, y, w, h, z0, z1, mat, r = 4, bevel = 0.035) { const d = z1 - z0, e = Math.min(bevel, d / 3); return this.add(new THREE.ExtrudeGeometry(rounded(x, y, w, h, Math.min(r, w / 2 - .1, h / 2 - .1)), { depth: d - 2 * e, bevelSize: e, bevelOffset: -e, bevelThickness: e, bevelSegments: 3, curveSegments: r > 20 ? 28 : 6 }).translate(0, 0, z0 + e), mat) }
  alongX(shape, x0, x1, mat, bevel = 0.03) { return this.add(new THREE.ExtrudeGeometry(shape, { depth: (x1 - x0) / 100 - 2 * bevel, bevelSize: bevel, bevelOffset: -bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 40 }).applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0))).translate(X(x0) + bevel, 0, 0), mat) }
  turned(pts, x, y, mat) { return this.add(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), 64).rotateX(Math.PI / 2).translate(X(x), Y(y), 0), mat) }
  print(x, y, w, h, z, paint) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w / 100, h / 100), std({ map: texture(canvasOf(w, h, 5, paint)), transparent: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 })); m.position.set(X(x + w / 2), Y(y + h / 2), z + 0.004); m.receiveShadow = true; this.extra.push(m); return this }
  build(boxes = []) { // one group per box, so a part made of several pieces can come apart, unless one shape joins the boxes
    const joins = q => { q.computeBoundingBox(); const { min, max } = q.boundingBox; return boxes.filter(([a, b, w, h]) => { const x = X(a + w / 2), y = Y(b + h / 2); return x > min.x && x < max.x && y > min.y && y < max.y }).length > 1 }
    if ([...this.by.values()].flat().some(joins)) boxes = []
    const g = new THREE.Group(), units = (boxes.length ? boxes : [0]).map(() => { const u = new THREE.Group(); g.add(u); return u }), nearest = (x, y) => { let best = 0, d = Infinity; boxes.forEach(([a, b, w, h], i) => { const q = Math.hypot(Math.max(X(a) - x, 0, x - X(a + w)), Math.max(Y(b + h) - y, 0, y - Y(b))) + 1e-3 * Math.hypot(X(a + w / 2) - x, Y(b + h / 2) - y); if (q < d) { d = q; best = i } }); return best }, c = new THREE.Vector3()
    for (const [mat, list] of this.by) { const sets = units.map(() => []); for (const q of list) { q.computeBoundingBox(); q.boundingBox.getCenter(c); sets[units.length > 1 ? nearest(c.x, c.y) : 0].push(q) } sets.forEach((s, i) => { if (!s.length) return; const m = new THREE.Mesh(mergeGeometries(s), mat); m.castShadow = m.receiveShadow = true; units[i].add(m) }) }
    this.extra.forEach(m => units[units.length > 1 ? nearest(m.position.x, m.position.y) : 0].add(m)); return g
  }
}
export const row = (n, x, y, dx) => Array.from({ length: n }, (_, i) => [x + i * dx, y])
export const rect = (y0, y1, z0, z1, r) => { const s = new THREE.Shape(), a = Math.min(Y(y0), Y(y1)), b = Math.max(Y(y0), Y(y1)); return s.moveTo(a + r, z0).lineTo(b - r, z0).quadraticCurveTo(b, z0, b, z0 + r).lineTo(b, z1 - r).quadraticCurveTo(b, z1, b - r, z1).lineTo(a + r, z1).quadraticCurveTo(a, z1, a, z1 - r).lineTo(a, z0 + r).quadraticCurveTo(a, z0, a + r, z0) }


// lays a picture of the whole plan flat over any shape
export const planar = g => { const p = g.attributes.position, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { uv[i * 2] = (p.getX(i) * 100 + CX) / PW; uv[i * 2 + 1] = 1 - (CY - p.getY(i) * 100) / PH } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g }
// a copper track: straight, one 45-degree bend each way, straight
export const route = ([x0, y0], [x1, y1]) => { const dx = x1 - x0, dy = y1 - y0, d = Math.min(Math.abs(dx), Math.abs(dy)), sx = Math.sign(dx), sy = Math.sign(dy), a = Math.abs(dx) > Math.abs(dy) ? [x0 + sx * (Math.abs(dx) - d) / 2, y0] : [x0, y0 + sy * (Math.abs(dy) - d) / 2]; return `M${x0} ${y0}L${a[0]} ${a[1]}L${a[0] + sx * d} ${a[1] + sy * d}L${x1} ${y1}` }
