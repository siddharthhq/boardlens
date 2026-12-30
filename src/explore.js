import * as THREE from 'three'
import { PW, PH, CX, CY, X, Y, T, canvasOf, texture, std, M, Kit, planar, rounded, route } from './kit.js'
import { $, el, still, level, onLevel } from './ui.js'

const springs = [] // everything that moves is a spring, so any motion can be interrupted mid-way
class Spring {
  constructor(x, speed, damping = 1) { this.x = this.to = x; this.v = 0; this.w = speed; this.d = damping; springs.push(this) }
  step(dt) { if (still) { this.x = this.to; this.v = 0; return } this.v += (this.w * this.w * (this.to - this.x) - 2 * this.d * this.w * this.v) * dt; this.x += this.v * dt }
  get moving() { return Math.abs(this.to - this.x) > 1e-3 || Math.abs(this.v) > 1e-3 }
}


// Shows one board: scene, hover, zoom, explode, flip, power and tour.
export function explore(def) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }), canvas = renderer.domElement
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05
  $('stage').append(canvas)
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(20, 1, 5, 160); scene.background = new THREE.Color(0x060708)
  { // softboxes, seen only as reflections in metal and gloss
    const room = new THREE.Scene(), lamp = (w, h, x, y, z, power, col = 0xffffff) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(power), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m) }
    room.background = new THREE.Color(0x15171a)
    lamp(9, 5, -5, 9, -6, 9, 0xfff4e6); lamp(2, 12, 11, 5, -2, 7, 0xdfeaff); lamp(16, 2.4, -2, 3, 12, 8, 0xf2f5ff); lamp(4, 7, -12, 3, 3, 9, 0xffeedd)
    // light bounced up from the bench and board: without it, vertical sides have nothing to reflect
    lamp(40, 40, 0, -7, 0, 0.32, 0xb9c9c6); lamp(26, 7, -4, -6.5, 11, 1.5, 0xe9edf2); lamp(7, 20, -12, -6.5, 0, 1.3, 0xfff0e0)
    scene.environment = new THREE.PMREMGenerator(renderer).fromScene(room, 0.025).texture
  }
  const spot = (x, y, z, angle, col) => { const l = new THREE.SpotLight(col, 1, 0, angle, 1, 0); l.position.set(x, y, z); l.castShadow = true; l.shadow.mapSize.set(2048, 2048); l.shadow.radius = 5; l.shadow.bias = -0.0004; l.shadow.normalBias = 0.03; l.shadow.camera.near = 8; l.shadow.camera.far = 60; scene.add(l, l.target); return l }
  const key = spot(-13, 21, -7, 0.52, 0xfff6ec), beam = spot(6, 22, 5, 0.12, 0xffffff)

  const lift = new THREE.Group(), board = new THREE.Group(); scene.add(lift); lift.add(board); board.rotation.x = -Math.PI / 2
  const base = new THREE.Group(), screws = new THREE.Group(), posts = new THREE.Group(); board.add(base); base.add(screws); scene.add(posts) // the bare board, which steps back in Explode
  const { parts, shape, holes } = def
  const core = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: T, bevelEnabled: false, curveSegments: 40 }), std({ color: def.edge, roughness: 0.6, transparent: true })); core.position.z = -T; core.castShadow = core.receiveShadow = true; core.renderOrder = -3; base.add(core)
  const skin = (src, z, side) => { const map = texture(src); renderer.initTexture(map); const g = planar(new THREE.ShapeGeometry(shape, 40)); const m = new THREE.Mesh(g, std({ map, bumpMap: map, bumpScale: 1.5, roughness: 0.46, side, transparent: true })); m.position.z = z; m.receiveShadow = true; m.renderOrder = -2; base.add(m); return m }
  const skins = [skin(def.front, 0.004, THREE.FrontSide), skin(def.rear, -T - 0.004, THREE.BackSide)], back = skins[1]
  const haze = (() => { // the same board out of focus: averaged with shifted copies of itself, since Safari's canvas has no blur
    const m = 90, w = PW + 2 * m, h = PH + 2 * m; let soft = canvasOf(w, h, 0.4, g => { g.translate(m, m); g.beginPath(); shape.getPoints(40).forEach(({ x, y }) => g.lineTo(x * 100 + CX, CY - y * 100)); g.clip(); g.drawImage(def.front, 0, 0, PW, PH) })
    for (const [dx, dy] of [[1, 0], [0, 1], [1, 0], [0, 1]]) for (const d of [2.5, 5, 10, 20]) { const was = soft; soft = canvasOf(w, h, 0.4, g => { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.5; for (const s of [-d / 2, d / 2]) g.drawImage(was, dx * s, dy * s, w, h) }) }
    const o = new THREE.Mesh(new THREE.PlaneGeometry(w / 100, h / 100), std({ map: texture(soft), roughness: 0.9, transparent: true, opacity: 0, depthWrite: false })); o.material.color.setScalar(0.45); o.position.set(X(PW / 2), Y(PH / 2), 0.012); o.renderOrder = -1; base.add(o); return o
  })()

  // the bench: a printed rubber work mat, with brass standoffs the board rests on
  const BENCH = -1.25, mat = texture(canvasOf(512, 512, 2, g => { g.fillStyle = '#4a5157'; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 26000; i++) { g.fillStyle = i % 2 ? '#ffffff0b' : '#00000014'; g.fillRect(Math.random() * 512, Math.random() * 512, 1.6, 1.6) } g.fillStyle = '#ffffff12'; for (let i = 0; i < 4; i++) { g.fillRect(i * 128, 0, 1.2, 512); g.fillRect(0, i * 128, 512, 1.2) } g.fillStyle = '#ffffff20'; g.fillRect(0, 0, 2, 512); g.fillRect(0, 0, 512, 2) })); mat.wrapS = mat.wrapT = THREE.RepeatWrapping; mat.repeat.set(20, 20)
  const bench = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), std({ map: mat, roughness: 0.85 })); bench.rotation.x = -Math.PI / 2; bench.rotation.z = 0.12; bench.position.y = BENCH; bench.receiveShadow = true; scene.add(bench)
  for (const [x, y] of holes) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, -T - BENCH, 6), M.gold); post.castShadow = true; post.position.set(X(x), (BENCH - T) / 2, -Y(y)); posts.add(post)
    if (!def.screws) continue
    const k = new Kit(); k.turned([[0, 0.06], [0.14, 0.06], [0.15, 0.17], [0.3, 0.16], [0.38, 0.1], [0.41, 0.01], [0, 0.01]].reverse(), x, y, M.metal); screws.add(k.build())
  }

  /* ---------- parts ---------- */
  const hits = [], unit = new THREE.BoxGeometry(1, 1, 1).translate(0, 0, 0.5), solder = new Kit(), taken = new Set()
  const haloMap = texture(canvasOf(128, 128, 1, g => { const f = g.createRadialGradient(64, 64, 0, 64, 64, 64); f.addColorStop(0, '#fff'); f.addColorStop(.22, '#ffffff66'); f.addColorStop(1, '#fff0'); g.fillStyle = f; g.fillRect(0, 0, 128, 128) }))
  for (const [i, p] of parts.entries()) {
    const k = new Kit(); p.draw(k); p.group3 = k.build(p.boxes); p.units = p.group3.children.slice(); board.add(p.group3); p.out = new Spring(0, 7.5, 0.82)
    const [x, y, w, h] = p.boxes[0]; p.cx = x + w / 2; p.cy = y + h / 2; p.size = Math.max(w, h) / 100
    p.wait = Math.hypot(p.cx - CX, p.cy - CY) / 1000 * 260; p.up = new Spring(still ? 0 : 4 + p.wait / 45, 16, 0.74) // parts drop into place on load
    if (p.led) { p.lamp = new THREE.Color(p.led); p.shine = new Spring(def.alwaysOn?.includes(p.id) ? 1 : 0, 22); p.bulb = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2, 0.05), new THREE.MeshBasicMaterial({ toneMapped: false })); p.halo = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), new THREE.MeshBasicMaterial({ map: haloMap, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); p.bulb.position.set(X(p.cx), Y(p.cy), 0.18); p.halo.position.set(X(p.cx), Y(p.cy), 0.27); p.units[0].add(p.bulb, p.halo) }
    p.joints?.forEach(([a, b]) => { if (taken.has(a + ',' + b)) return; taken.add(a + ',' + b); solder.add(new THREE.LatheGeometry([[0, 0.2], [0.05, 0.19], [0.07, 0.1], [0.13, 0.02], [0.15, 0]].reverse().map(q => new THREE.Vector2(...q)), 24).rotateX(-Math.PI / 2).translate(X(a), Y(b), -T), M.tin) })
    const m = p.size < 0.9 ? 7 : 0 // small parts get a slightly bigger target than they look
    p.boxes.forEach(([x, y, w, h]) => { const o = new THREE.Mesh(unit, new THREE.MeshBasicMaterial()); o.position.set(X(x + w / 2), Y(y + h / 2), 0); o.scale.set((w + 2 * m) / 100, (h + 2 * m) / 100, p.top); o.visible = false; Object.assign(o.userData, { p, w: o.scale.x, h: o.scale.y }); board.add(o); hits.push(o); (p.hit ??= []).push(o) })
    p.pin = new THREE.Vector3(X(x + w * p.at[0]), Y(y + h * p.at[1]), 0)
    if (p.joints) p.pinBack = new THREE.Box3().setFromPoints(p.joints.map(([a, c]) => new THREE.Vector3(X(a), Y(c), -T - 0.1))).getCenter(new THREE.Vector3())
    p.el = Object.assign(document.createElement('button'), { type: 'button', }); p.el.append(el('i', String(i + 1).padStart(2, '0')), el('span', p.name)); $('index').append(p.el)
    p.el.addEventListener('click', () => select(state.sel === p ? null : p))
    p.el.addEventListener('pointerenter', e => e.pointerType === 'mouse' && hover(p)); p.el.addEventListener('pointerleave', () => hover(null))
    p.el.addEventListener('focus', () => p.el.matches(':focus-visible') && hover(p)); p.el.addEventListener('blur', () => hover(null))
  }
  const joints = solder.build(); base.add(joints)

  /* ---------- explode: every piece rises to one level and moves outwards until none covers another ---------- */
  const YAW = 0.42, TILT = 1.16, LEVEL = 2.4, GAP = 0.7, BACK = 0.8
  const spread = (() => {
    const lean = 1 / Math.tan(TILT), box = new THREE.Box3(), all = [] // seen at an angle, a tall piece also covers what's behind it
    for (const p of parts) p.units.forEach(u => { u.off = new THREE.Vector3(); const solid = u.children.filter(m => m !== p.halo && m !== p.bulb); if (!solid.length) return; box.makeEmpty(); u.updateMatrixWorld(true); solid.forEach(m => { m.geometry.computeBoundingBox(); box.union(m.geometry.boundingBox.clone().translate(m.position)) }); u.solid = box.clone(); const { min, max } = box, tall = (max.z - min.z) * lean; all.push({ u, z: min.z, x0: min.x, y0: min.y, w: max.x - min.x + tall * Math.sin(YAW) + GAP, h: max.y - min.y + tall * Math.cos(YAW) + GAP }) })
    // stretched towards the shape of the screen, so a wide screen gets a wide spread
    const c = Math.cos(YAW), s = Math.sin(YAW), mid = all.map(a => { const x = a.x0 + a.w / 2, y = a.y0 + a.h / 2; return [x * c - y * s, x * s + y * c] }), size = i => Math.max(...mid.map(m => m[i])) - Math.min(...mid.map(m => m[i])) + 2, want = innerWidth < 700 ? 0.75 : 1.75, k = Math.min(1.6, Math.max(1 / 1.6, want * size(1) / size(0))), wide = Math.max(1, k), high = Math.max(1, 1 / k)
    for (let grow = 1.5; grow < 6; grow *= 1.2) {
      all.forEach((a, i) => { const u = mid[i][0] * grow * wide, v = mid[i][1] * grow * high; a.x = u * c + v * s; a.y = v * c - u * s })
      for (let turn = 0, hit = true; hit && turn < 500; turn++) { hit = false
        for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) { const a = all[i], b = all[j], dx = b.x - a.x, dy = b.y - a.y, ox = (a.w + b.w) / 2 - Math.abs(dx), oy = (a.h + b.h) / 2 - Math.abs(dy); if (ox < 1e-3 || oy < 1e-3) continue; hit = true; if (ox < oy) { const s = (dx < 0 ? -1 : 1) * (ox / 2 + 1e-3); a.x -= s; b.x += s } else { const s = (dy < 0 ? -1 : 1) * (oy / 2 + 1e-3); a.y -= s; b.y += s } }
        if (!hit) grow = 9 } }
    const b = { l: Infinity, r: -Infinity, t: -Infinity, d: Infinity }, see = (x, y, z) => { const sx = x * c - y * s, sy = (x * s + y * c) * Math.sin(TILT) + z * Math.cos(TILT); b.l = Math.min(b.l, sx); b.r = Math.max(b.r, sx); b.d = Math.min(b.d, sy); b.t = Math.max(b.t, sy) }
    for (const a of all) { a.u.off.set(a.x - a.w / 2 - a.x0, a.y - a.h / 2 - a.y0, LEVEL - a.z); for (const x of [-1, 1]) for (const y of [-1, 1]) see(a.x + x * a.w / 2, a.y + y * a.h / 2, LEVEL) }
    for (const { x, y } of def.shape.getPoints()) see(x * BACK, y * BACK, 0)
    return b // how much room it all takes, as seen on screen
  })()

  /* ---------- state ---------- */
  const state = { hot: null, sel: null, apart: false, apartAt: -1e4, flipped: false, flow: null, flowAt: 0, tour: null }
  const DIST = 62, open = new Spring(0, 7)
  const flip = new Spring(0, 5.2, 0.85), zoom = new Spring(0.92, 8), panX = new Spring(0, 8), panY = new Spring(0, 8), leanX = new Spring(0, 5), leanY = new Spring(0, 5)
  const room = new Spring(still ? 1 : 0, 6), lit = new Spring(0, 11), bx = new Spring(0, 15), by = new Spring(0, 15), bz = new Spring(0, 15); room.to = 1
  // bring a part's name into view in the list without moving the page
  const keepInView = b => { const l = $('index'), a = l.getBoundingClientRect(), r = b.getBoundingClientRect(), dy = r.top < a.top + 40 ? r.top - a.top - 60 : r.bottom > a.bottom - 40 ? r.bottom - a.bottom + 60 : 0, dx = r.left < a.left ? r.left - a.left - 18 : r.right > a.right ? r.right - a.right + 18 : 0; if (dy || dx) l.scrollBy({ top: dy, left: phone ? dx : 0, behavior: still ? 'auto' : 'smooth' }) }
  let W, H, ppu, phone, hoverTimer
  const usable = p => !state.flipped || !!p.joints
  // Moving between parts is instant; only letting go waits, so small gaps never cause a flash
  function hover(p) { clearTimeout(hoverTimer); if (p === state.hot) return; const go = () => { state.hot = p; aim() }; p ? go() : hoverTimer = setTimeout(go, 110) }
  function select(p) {
    if (state.tour !== null) endTour()
    if (p && state.flow !== null) setFlow(null)
    const was = state.sel; state.sel = p; clearTimeout(hoverTimer); state.hot = null
    $('panel').inert = !p; document.body.classList.toggle('reading', !!p)
    if (p) {
      if (state.flipped && !p.joints) setFlip(false)
      fill(p)
      if (!still) document.querySelectorAll('#panel .in').forEach((el, i) => el.animate([{ opacity: 0, transform: `translateY(${was ? 10 : 24}px)` }, { opacity: 1, transform: 'none' }], { duration: was ? 280 : 600, delay: (was ? 0 : 140) + i * 35, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' }))
    }
    aim()
  }
  function fill(p) { // the words for one part, at the chosen level
    const w = p[level()]; $('p-ref').textContent = p.ref ?? ''; $('p-val').textContent = p.val ?? ''; $('p-name').textContent = p.name
    for (const [id, text] of [['does', w.does], ['here', w.here], ['died', p.died]]) { $('p-' + id).textContent = text; $('p-' + id).parentElement.hidden = !text }
  }
  onLevel(() => state.sel && fill(state.sel))
  const step = d => { const set = parts.filter(usable), i = set.indexOf(state.sel); select(set[(i + d + set.length) % set.length]) }
  function setFlip(on) { if (on === state.flipped) return; state.flipped = on; flip.to += Math.PI; $('flip').setAttribute('aria-pressed', on); if (on) { setApart(false); setFlow(null) } aim() }
  function setApart(on) { if (on) setFlow(null); if (state.apart !== on) { state.apart = on; state.apartAt = performance.now() } $('apart').setAttribute('aria-pressed', on); aim() }
  const fit = () => { const [l, r, t, b] = phone ? [14, W - 14, 120, H - 215] : [330, W - 40, 135, H - 105], zoom = Math.min(1, (r - l) / (spread.r - spread.l) / ppu, (b - t) / (spread.t - spread.d) / ppu), s = ppu * zoom; return { zoom, x: (spread.l + spread.r) / 2 - ((l + r) / 2 - W / 2) / s, y: (spread.t + spread.d) / 2 + ((t + b) / 2 - H / 2) / s } }
  function aim() { // sets where every spring is heading
    const { hot, sel } = state, focus = hot ?? sel ?? steps[state.flow]?.a, fed = state.flow !== null && !hot, since = performance.now() - state.apartAt
    for (const p of parts) {
      let up = 0; p.out.to = (still || since > p.wait ? state.apart : !state.apart) ? 1 : 0
      if (p.top < 0.1) up = 0 // bare pads and holes are part of the board: they light up but stay put
      else if (!state.flipped && (p === hot || p === sel)) up += sel ? 0.45 + p.top * 0.2 : 0.6 + p.top * 0.35
      else if (fed && p === focus) up += 0.3
      else if (focus && !fed && !state.flipped && !state.apart) up += 0.1 * Math.exp(-((Math.hypot(p.cx - focus.cx, p.cy - focus.cy) / 220) ** 2)) // neighbours ripple
      p.up.to = up; p.el.classList.toggle('hot', p === hot || p === sel); p.el.setAttribute('aria-pressed', p === sel); p.el.disabled = !usable(p)
    }
    open.to = state.apart ? 1 : 0; room.to = sel ? 0.5 : state.flow !== null ? (steps[state.flow] ? 0.4 : 0.75) : focus ? 0.62 : 1; lit.to = focus ? 1 : 0
    if (focus) { const q = state.flipped && focus.pinBack ? focus.pinBack : focus.pin; [bx, by, bz].forEach((s, i) => { s.to = (i < 2 ? q.getComponent(i) : 0) + (state.apart ? focus.units[0].off.getComponent(i) : 0); if (lit.x < 0.02) s.x = s.to }) }
    zoom.to = sel ? Math.min(3.1, Math.max(1.5, 5 / (sel.size + 1))) * (phone ? 0.85 : 1) : state.apart ? fit().zoom : state.flow !== null ? 0.8 : 1
    if (hot && hot !== sel) { $('tip').replaceChildren(hot.name, el('small', hot.ref ?? '')); if (!$('side').matches(':hover')) keepInView(hot.el) } $('tip').classList.toggle('on', !!hot && hot !== sel); canvas.style.cursor = hot ? 'pointer' : ''
    wake()
  }

  /* ---------- pointer ---------- */
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2()
  function pick(e) {
    ptr.set(e.clientX / W * 2 - 1, 1 - e.clientY / H * 2); ray.setFromCamera(ptr, camera)
    if (Math.cos(flip.x) < 0) { // on the back: the closest solder joint wins
      const h = ray.intersectObject(back)[0]; if (!h) return null
      const q = board.worldToLocal(h.point); let best = null, d = 0.6
      for (const p of parts) for (const [x, y] of p.joints ?? []) { const n = Math.hypot(q.x - X(x), q.y - Y(y)); if (n < d) { d = n; best = p } }
      return best
    }
    return ray.intersectObjects(hits)[0]?.object.userData.p ?? null
  }
  addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; leanX.to = (e.clientX / W - 0.5) * 0.12; leanY.to = (e.clientY / H - 0.5) * 0.1; if (e.target === canvas) hover(pick(e)); wake() })
  document.documentElement.addEventListener('pointerleave', () => { hover(null); leanX.to = leanY.to = 0; wake() })
  canvas.addEventListener('pointerleave', () => hover(null)); let downAt = [0, 0]; canvas.addEventListener('pointerdown', e => downAt = [e.clientX, e.clientY])
  canvas.addEventListener('click', e => { if (Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 8) return; const p = pick(e); select(p === state.sel ? null : p) })
  $('flip').hidden = !!def.oneSided
  $('flip').onclick = () => { if (state.sel || state.tour !== null) select(null); setFlip(!state.flipped) }
  $('apart').onclick = () => { if (state.sel || state.tour !== null) select(null); setFlip(false); setApart(!state.apart) }
  $('close').onclick = () => { const p = state.sel; select(null); p?.el.focus({ preventScroll: true }) }
  $('prev').onclick = () => step(-1); $('next').onclick = () => step(1)

  /* ---------- follow the power: one step at a time, light runs along the board and switches parts on ---------- */
  const byId = new Map(parts.map(p => [p.id, p])), edges = (def.flow ?? []).map(([a, b]) => ({ a: byId.get(a), b: byId.get(b) })).filter(e => e.a && e.b)
  const steps = (() => { // one step per part that passes power on, nearest the input first
    const from = new Map(), depth = new Map(); edges.forEach(e => from.has(e.a) ? from.get(e.a).push(e) : from.set(e.a, [e]))
    const walk = p => { const seen = new Map([[p, 0]]); for (const [q, n] of seen) for (const { b } of from.get(q) ?? []) if (!seen.has(b)) seen.set(b, n + 1); return seen }
    const starts = [...from.keys()].filter(a => !edges.some(e => e.b === a)); if (!starts.length && edges.length) starts.push(edges[0].a)
    for (const p of starts) { const seen = walk(p), meet = [...seen].find(([q]) => depth.has(q)), late = meet ? Math.max(0, depth.get(meet[0]) - meet[1]) : 0; seen.forEach((n, q) => depth.has(q) || depth.set(q, n + late)) } // a second input joins in where it's needed
    return [...from].sort((a, b) => (depth.get(a[0]) ?? 99) - (depth.get(b[0]) ?? 99)).map(([a, list]) => ({ a, list }))
  })()
  const glowMap = texture(canvasOf(8, 64, 1, g => { const f = g.createLinearGradient(0, 0, 0, 64); [[0, '#fff0'], [.3, '#ffffff30'], [.4, '#fff'], [.6, '#fff'], [.7, '#ffffff30'], [1, '#fff0']].forEach(s => f.addColorStop(...s)); g.fillStyle = f; g.fillRect(0, 0, 8, 64) })), wires = new THREE.Group(); wires.visible = false; board.add(wires)
  const light = o => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, ...o })
  steps.forEach(({ list }, at) => list.forEach(e => { // a strip of light along the same path as the copper
    const n = route([e.a.cx, e.a.cy], [e.b.cx, e.b.cy]).match(/-?[\d.]+(e-?\d+)?/g).map(Number), ends = n.flatMap((v, i) => i % 2 ? [] : [[v, n[i + 1]]]), path = []
    ends.slice(1).forEach(([x, y], i) => { const [a, b] = ends[i], d = Math.hypot(x - a, y - b), m = Math.ceil(d / 12); for (let j = 0; j < m; j++) path.push([a + (x - a) * j / m, b + (y - b) * j / m]) }); path.push(ends.at(-1))
    const pos = [], uv = [], index = [], half = 0.2; e.far = [0]; path.forEach(([x, y], i) => { const [a, b] = path[Math.max(0, i - 1)], [c, d] = path[Math.min(path.length - 1, i + 1)], l = Math.hypot(c - a, d - b) || 1, nx = (d - b) / l * half, ny = (c - a) / l * half; if (i) e.far.push(e.far[i - 1] + Math.hypot(x - a, y - b)); pos.push(X(x) + nx, Y(y) + ny, 0.03, X(x) - nx, Y(y) - ny, 0.03); uv.push(0, 1, 0, 0); if (i) index.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i, 2 * i - 1, 2 * i + 1) })
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(path.length * 8), 4)); g.setIndex(index)
    e.at = at; e.strip = new THREE.Mesh(g, light({ map: glowMap, vertexColors: true, side: THREE.DoubleSide })); e.strip.frustumCulled = false; e.strip.renderOrder = 2; wires.add(e.strip)
  }))
  for (const p of new Set(edges.flatMap(e => [e.a, e.b]))) { // a lit frame round each part that has power
    p.live = new Spring(0, 12); p.frames = p.boxes.map(([x, y, w, h]) => { const s = rounded(x - 13, y - 13, w + 26, h + 26, 12); s.holes.push(new THREE.Path(rounded(x - 5, y - 5, w + 10, h + 10, 6).getPoints(8))); const m = new THREE.Mesh(new THREE.ShapeGeometry(s, 8), light({ color: 0xffa62b })); m.position.z = 0.035; wires.add(m); return m })
  }
  const RUN = 1100, EACH = 7500; let flowTimer
  function movePower(now) {
    const t = now - state.flowAt
    for (const e of edges) { const c = e.strip.geometry.attributes.color, end = e.far.at(-1), old = e.at < state.flow, head = old || still ? end + 200 : e.at === state.flow ? Math.max(0, t / RUN) * (end + 60) : -1
      e.far.forEach((d, i) => { const tip = Math.max(0, 1 - Math.abs(head - d) / 60), wave = still ? 0.5 : (0.5 + 0.5 * Math.cos((d - now * 0.16) / 150 * 2 * Math.PI)) ** 3, v = d > head ? 0 : Math.min(1, (old ? 0.22 : 0.7) + wave * (old ? 0.3 : 0.3) + tip), hot = old ? 0 : Math.max(wave, tip); for (const q of [2 * i, 2 * i + 1]) c.setXYZW(q, 1, 0.55 + 0.35 * hot, 0.1 + 0.55 * hot, v) }); c.needsUpdate = true }
    for (const p of parts) if (p.live) { p.live.to = edges.some(e => e.at < state.flow || e.at === state.flow && (e.a === p || (e.b === p && (still || t > RUN)))) ? 1 : 0; const current = !steps[state.flow] || edges.some(e => e.at === state.flow && (e.a === p || e.b === p)); p.frames.forEach(m => m.material.opacity = Math.max(0, p.live.x) * (current ? 1 : 0.4)); p.el.classList.toggle('hot', p.live.to === 1) }
  }
  const caption = (text, stepping, title = '') => { $('caption').classList.toggle('on', !!text); if (text) { $('cap-text').textContent = text; $('cap-title').textContent = title; $('cap-title').hidden = !title } $('cap-nav').hidden = !stepping }
  function setFlow(i) { // null switches it off; one past the last step shows everything lit
    clearTimeout(flowTimer); if (i === state.flow || i > steps.length) i = null
    state.flow = i; state.flowAt = performance.now(); wires.visible = i !== null; $('flow').setAttribute('aria-pressed', i !== null); document.body.classList.toggle('powering', i !== null)
    if (i === null) { caption(null); parts.forEach(p => p.live && (p.live.x = p.live.to = 0)); return aim() }
    const s = steps[i], last = i === steps.length, names = s?.list.map(e => e.b.name) ?? []
    if (last) caption(`${def.flowNote || 'Every part on the power path is on.'} The glowing lines show who feeds whom, not every real track.`, true, 'Everything has power')
    else caption(s.a[level()].here || s.a[level()].does, true, `${s.a.name} → ${names.length > 4 ? names.slice(0, 3).join(', ') + ` and ${names.length - 3} more` : names.join(', ')}`)
    $('cap-count').textContent = `${Math.min(i + 1, steps.length)} / ${steps.length}`; $('cap-next').textContent = last ? 'Finish' : 'Next'; $('cap-back').disabled = i === 0
    if (!still && !last) flowTimer = setTimeout(() => setFlow(i + 1), EACH)
    aim()
  }
  $('flow').hidden = !steps.length
  $('flow').onclick = () => { if (state.flow !== null) return setFlow(null); if (state.sel || state.tour !== null) select(null); setFlip(false); setApart(false); setFlow(0) }
  onLevel(() => { const s = steps[state.flow]; if (s) $('cap-text').textContent = s.a[level()].here || s.a[level()].does })

  /* ---------- 60-second tour ---------- */
  const stops = (def.tour ?? []).map(([id, line]) => ({ p: byId.get(id), line })).filter(s => s.p)
  let tourTimer
  function visit(i) {
    clearTimeout(tourTimer); if (i >= stops.length) return select(null)
    state.tour = i; state.sel = stops[i].p; state.hot = null; document.body.classList.add('touring'); $('tour').setAttribute('aria-pressed', true)
    $('cap-count').textContent = `${i + 1} / ${stops.length}`; caption(stops[i].line, true); $('cap-next').textContent = i === stops.length - 1 ? 'Finish' : 'Next'; $('cap-back').disabled = i === 0
    if (!still) tourTimer = setTimeout(() => visit(i + 1), 60000 / stops.length) // with reduced motion on, the reader moves it along
    aim()
  }
  function endTour() { clearTimeout(tourTimer); state.tour = null; state.sel = null; document.body.classList.remove('touring'); $('tour').setAttribute('aria-pressed', false); caption(null) }
  $('tour').hidden = !stops.length
  $('tour').onclick = () => { if (state.tour !== null) return select(null); if (state.sel) select(null); setFlip(false); setApart(false); setFlow(null); visit(0) }
  const go = d => { const i = (state.tour ?? state.flow) + d; if (i >= 0) state.tour !== null ? visit(i) : setFlow(i) }
  $('cap-next').onclick = () => go(1); $('cap-back').onclick = () => go(-1); $('cap-stop').onclick = () => { setFlow(null); select(null) }

  addEventListener('keydown', e => { if (e.target.closest?.('input')) return; if (state.tour !== null || state.flow !== null) { if (e.key === 'Escape') $('cap-stop').click(); if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1); return } if (!state.sel) return; if (e.key === 'Escape') $('close').click(); if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1) })

  /* ---------- frame ---------- */
  parts.forEach(p => p.group3.traverse(o => o.material?.map && renderer.initTexture(o.material.map)))
  beam.shadow.mapSize.set(1024, 1024); renderer.compile(scene, camera)
  const v = new THREE.Vector3(), rightV = new THREE.Vector3(1, 0, 0), upV = new THREE.Vector3()
  let last = 0, running = false, shadowed = false
  function wake() { if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame) } }
  const pinOf = p => { if (state.flipped && p.pinBack) return board.localToWorld(v.copy(p.pinBack)); v.copy(p.pin).addScaledVector(p.units[0].off, p.out.x); v.z += p.top + p.up.x; return board.localToWorld(v) }
  // if this machine can't keep up, trade a little sharpness for smooth motion
  let slow = 0, sharp = 0
  const setSharp = d => { sharp = d; renderer.setPixelRatio(d); renderer.setSize(W, H) }
  function pace(dt) { slow = Math.max(0, slow + (dt > 0.021 ? 1 : -0.25)); if (slow > 6 && sharp > 0.9) { slow = -6; setSharp(Math.max(0.9, sharp * 0.82)) } }
  function frame(now) {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now
    if (now - state.apartAt < 500) aim()
    pace(dt)
    const n = Math.max(1, Math.ceil(dt / 0.004)); for (const s of springs) for (let i = 0; i < n; i++) s.step(dt / n)
    lift.rotation.set(flip.x, 0, 0); lift.position.y = Math.abs(Math.sin(flip.x)) * 5 + (1 - Math.cos(flip.x)) / 2 * 1.6 // rises off the standoffs to turn over
    for (const p of parts) { p.group3.position.z = p.up.x; if (p.led) { const s = Math.max(0, p.shine.x); p.bulb.material.color.copy(p.lamp).multiplyScalar(0.25 + s * 0.75); p.halo.material.color.copy(p.lamp).multiplyScalar(s) } p.units.forEach(u => u.position.copy(u.off).multiplyScalar(p.out.x)); p.boxes.forEach(([x, y, w, d], i) => { const u = p.units[i] ?? p.units[0], h = p.hit[i]; h.position.set(X(x + w / 2) + u.position.x, Y(y + d / 2) + u.position.y, u.position.z); h.scale.z = p.top + Math.max(0, p.up.x); h.scale.x = h.userData.w + 0.35 * p.out.x; h.scale.y = h.userData.h + 0.35 * p.out.x }) }
    const far = Math.min(1, Math.max(0, open.x)); base.scale.set(1 - (1 - BACK) * far, 1 - (1 - BACK) * far, 1); haze.material.opacity = Math.min(1, far * 1.6); haze.visible = far > 0
    for (const o of [core, ...skins]) o.material.opacity = 1 - Math.max(0, far * 1.6 - 0.6); joints.visible = far < 0.02; screws.position.z = -0.6 * far; screws.visible = far < 0.5; posts.position.y = -1.6 * far; key.shadow.intensity = beam.shadow.intensity = 1 - 0.8 * far; key.angle = 0.52 + 0.26 * far
    const stir = flip.moving || parts.some(p => p.up.moving || p.out.moving) || !shadowed; key.shadow.autoUpdate = beam.shadow.autoUpdate = false
    key.shadow.needsUpdate = stir; beam.shadow.needsUpdate = stir || bx.moving || by.moving; shadowed = true
    key.intensity = 2.6 * room.x; scene.environmentIntensity = 0.12 + 0.6 * room.x; beam.intensity = 2.6 * Math.max(0, lit.x)
    scene.updateMatrixWorld(); board.localToWorld(beam.target.position.set(bx.x, by.x, bz.x)); beam.position.copy(beam.target.position).add(v.set(-5, 24, 3))
    const calm = 1 - 0.6 * Math.min(1, open.x), az = -(YAW + leanX.x * calm), t = TILT + leanY.x * calm, dist = DIST / zoom.x, s = ppu * zoom.x // the camera moves, the board stays put
    const dir = new THREE.Vector3(Math.sin(az) * Math.cos(t), Math.sin(t), Math.cos(az) * Math.cos(t)); rightV.set(Math.cos(az), 0, -Math.sin(az)); upV.crossVectors(dir, rightV)
    if (state.sel) { pinOf(state.sel); if (!state.flipped) v.addScaledVector(new THREE.Vector3(0, 1, 0), state.sel.up.to - state.sel.up.x); panX.to = v.dot(rightV) + (phone || state.tour !== null ? 0 : 200 / s); panY.to = v.dot(upV) - (phone ? H * (state.tour !== null ? 0.1 : 0.22) / s : 0) } else { const fed = state.flow !== null; panX.to = phone ? -0.35 : (fed ? 85 : -110) / s; panY.to = (phone ? -30 / s : 0.3) + (fed && phone ? -4 : 0); if (state.apart) { const f = fit(); panX.to = f.x; panY.to = f.y } }
    const look = rightV.clone().multiplyScalar(panX.x).addScaledVector(upV, panY.x); camera.position.copy(look).addScaledVector(dir, dist); camera.up.copy(upV); camera.lookAt(look); camera.updateMatrixWorld()
    if (state.hot) { pinOf(state.hot).project(camera); const tw = $('tip').offsetWidth; $('tip').style.transform = `translate3d(${Math.min(W - tw - 16, (v.x + 1) / 2 * W).toFixed(1)}px,${Math.max(16, (1 - v.y) / 2 * H - 96).toFixed(1)}px,0)` }
    if (state.flow !== null) movePower(now)
    renderer.render(scene, camera)
    if (springs.some(s => s.moving) || now - state.apartAt < 500 || (state.flow !== null && !still)) requestAnimationFrame(frame); else running = false
  }
  function resize() {
    W = innerWidth; H = innerHeight; phone = W < 760; document.body.classList.toggle('phone', phone)
    ppu = phone ? Math.min((W - 12) / 18.6, (H - 300) / 13) : Math.min((W - 300) / 17.8, (H - 90) / 14.5)
    camera.aspect = W / H; camera.fov = 2 * Math.atan(H / 2 / ppu / DIST) * 180 / Math.PI; camera.updateProjectionMatrix()
    setSharp(Math.min(devicePixelRatio, phone ? 2 : 1.75, sharp || 9)); aim()
  }
  addEventListener('resize', resize); resize()
  document.body.classList.add('ready')
  // the lights live: L blinks once a second as a new Uno does, TX and RX flicker while a USB part is open
  const shine = (id, to) => { const s = byId.get(id).shine; if (s.to !== to) { s.to = to; wake() } }
  if (!still && def.blink) setInterval(() => document.hidden || shine(def.blink, 1 - byId.get(def.blink).shine.to), 1000)
  if (!still && def.chatter) setInterval(() => { const on = def.chatter.when.includes(state.sel?.id); for (const id of def.chatter.lights) shine(id, on && Math.random() > .45 ? 1 : 0) }, 110)
  // for the automated test only
  window.dbg = () => ({ running, sharp, tour: state.tour, flow: state.flow, steps: steps.map(s => s.a.name + ' > ' + s.list.map(e => e.b.name).join(', ')), lit: parts.filter(p => p.live?.to).length, pieces: pieces() })
  const pieces = () => parts.flatMap(p => p.units.filter(u => u.solid).map(u => ({ n: p.name, at: [0, 1, 2, 3, 4, 5, 6, 7].map(i => { v.set(i & 1 ? u.solid.max.x : u.solid.min.x, i & 2 ? u.solid.max.y : u.solid.min.y, i & 4 ? u.solid.max.z : u.solid.min.z).add(u.position); board.localToWorld(v).project(camera); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H] }) })))
  window.probe = () => parts.map(p => { pinOf(p).project(camera); return { name: p.name, x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * H, up: p.up.x, glow: lit.x, hot: p === state.hot, sel: p === state.sel, end: 0 } })
}
