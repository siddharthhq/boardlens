import * as THREE from 'three'
import { CX, CY, X, Y, T, canvasOf, texture, std, M, Kit, planar } from './kit.js'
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
  const { parts, shape, holes } = def
  const core = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: T, bevelEnabled: false, curveSegments: 40 }), std({ color: def.edge, roughness: 0.6 })); core.position.z = -T; core.castShadow = core.receiveShadow = true; board.add(core)
  const skin = (src, z, side) => { const map = texture(src); renderer.initTexture(map); const g = planar(new THREE.ShapeGeometry(shape, 40)); const m = new THREE.Mesh(g, std({ map, bumpMap: map, bumpScale: 1.5, roughness: 0.46, side })); m.position.z = z; m.receiveShadow = true; board.add(m); return m }
  skin(def.front, 0.004, THREE.FrontSide); const back = skin(def.rear, -T - 0.004, THREE.BackSide)

  // the bench: a printed rubber work mat, with brass standoffs the board rests on
  const BENCH = -1.25, mat = texture(canvasOf(512, 512, 2, g => { g.fillStyle = '#4a5157'; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 26000; i++) { g.fillStyle = i % 2 ? '#ffffff0b' : '#00000014'; g.fillRect(Math.random() * 512, Math.random() * 512, 1.6, 1.6) } g.fillStyle = '#ffffff12'; for (let i = 0; i < 4; i++) { g.fillRect(i * 128, 0, 1.2, 512); g.fillRect(0, i * 128, 512, 1.2) } g.fillStyle = '#ffffff20'; g.fillRect(0, 0, 2, 512); g.fillRect(0, 0, 512, 2) })); mat.wrapS = mat.wrapT = THREE.RepeatWrapping; mat.repeat.set(20, 20)
  const bench = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), std({ map: mat, roughness: 0.85 })); bench.rotation.x = -Math.PI / 2; bench.rotation.z = 0.12; bench.position.y = BENCH; bench.receiveShadow = true; scene.add(bench)
  for (const [x, y] of holes) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, -T - BENCH, 6), M.gold); post.castShadow = true; post.position.set(X(x), (BENCH - T) / 2, -Y(y)); scene.add(post)
    if (!def.screws) continue
    const k = new Kit(); k.turned([[0, 0.06], [0.14, 0.06], [0.15, 0.17], [0.3, 0.16], [0.38, 0.1], [0.41, 0.01], [0, 0.01]].reverse(), x, y, M.metal); board.add(k.build())
  }

  /* ---------- parts ---------- */
  const hits = [], unit = new THREE.BoxGeometry(1, 1, 1).translate(0, 0, 0.5), solder = new Kit(), taken = new Set()
  const haloMap = texture(canvasOf(128, 128, 1, g => { const f = g.createRadialGradient(64, 64, 0, 64, 64, 64); f.addColorStop(0, '#fff'); f.addColorStop(.22, '#ffffff66'); f.addColorStop(1, '#fff0'); g.fillStyle = f; g.fillRect(0, 0, 128, 128) }))
  for (const [i, p] of parts.entries()) {
    const k = new Kit(); p.draw(k); p.group3 = k.build(); board.add(p.group3)
    const [x, y, w, h] = p.boxes[0]; p.cx = x + w / 2; p.cy = y + h / 2; p.size = Math.max(w, h) / 100
    p.wait = Math.hypot(p.cx - CX, p.cy - CY) / 1000 * 260; p.up = new Spring(still ? 0 : 4 + p.wait / 45, 16, 0.74) // parts drop into place on load
    p.apart ??= 1.3
    if (p.led) { p.lamp = new THREE.Color(p.led); p.shine = new Spring(def.alwaysOn?.includes(p.id) ? 1 : 0, 22); p.bulb = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2, 0.05), new THREE.MeshBasicMaterial({ toneMapped: false })); p.halo = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), new THREE.MeshBasicMaterial({ map: haloMap, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); p.bulb.position.set(X(p.cx), Y(p.cy), 0.18); p.halo.position.set(X(p.cx), Y(p.cy), 0.27); p.group3.add(p.bulb, p.halo) }
    p.joints?.forEach(([a, b]) => { if (taken.has(a + ',' + b)) return; taken.add(a + ',' + b); solder.add(new THREE.LatheGeometry([[0, 0.2], [0.05, 0.19], [0.07, 0.1], [0.13, 0.02], [0.15, 0]].reverse().map(q => new THREE.Vector2(...q)), 24).rotateX(-Math.PI / 2).translate(X(a), Y(b), -T), M.tin) })
    const m = p.size < 0.9 ? 7 : 0 // small parts get a slightly bigger target than they look
    p.boxes.forEach(([x, y, w, h]) => { const o = new THREE.Mesh(unit, new THREE.MeshBasicMaterial()); o.position.set(X(x + w / 2), Y(y + h / 2), 0); o.scale.set((w + 2 * m) / 100, (h + 2 * m) / 100, p.top); o.visible = false; o.userData.p = p; board.add(o); hits.push(o); (p.hit ??= []).push(o) })
    p.pin = new THREE.Vector3(X(x + w * p.at[0]), Y(y + h * p.at[1]), 0)
    if (p.joints) p.pinBack = new THREE.Box3().setFromPoints(p.joints.map(([a, c]) => new THREE.Vector3(X(a), Y(c), -T - 0.1))).getCenter(new THREE.Vector3())
    p.el = Object.assign(document.createElement('button'), { type: 'button', }); p.el.append(el('i', String(i + 1).padStart(2, '0')), el('span', p.name)); $('index').append(p.el)
    p.el.addEventListener('click', () => select(state.sel === p ? null : p))
    p.el.addEventListener('pointerenter', e => e.pointerType === 'mouse' && hover(p)); p.el.addEventListener('pointerleave', () => hover(null))
    p.el.addEventListener('focus', () => p.el.matches(':focus-visible') && hover(p)); p.el.addEventListener('blur', () => hover(null))
  }
  board.add(solder.build())

  /* ---------- state ---------- */
  const state = { hot: null, sel: null, apart: false, apartAt: -1e4, flipped: false, flow: false, tour: null }
  const YAW = 0.42, TILT = 1.16, DIST = 62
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
  function setFlip(on) { if (on === state.flipped) return; state.flipped = on; flip.to += Math.PI; $('flip').setAttribute('aria-pressed', on); if (on) { setApart(false); setFlow(false) } aim() }
  function setApart(on) { if (state.apart !== on) { state.apart = on; state.apartAt = performance.now() } $('apart').setAttribute('aria-pressed', on); aim() }
  function aim() { // sets where every spring is heading
    const { hot, sel } = state, focus = hot ?? sel, since = performance.now() - state.apartAt
    for (const p of parts) {
      let up = (still || since > p.wait ? state.apart : !state.apart) ? p.apart : 0
      if (p.top < 0.1) up = 0 // bare pads and holes are part of the board: they light up but stay put
      else if (!state.flipped && (p === hot || p === sel)) up += sel ? 0.45 + p.top * 0.2 : 0.6 + p.top * 0.35
      else if (focus && !state.flipped) up += 0.1 * Math.exp(-((Math.hypot(p.cx - focus.cx, p.cy - focus.cy) / 220) ** 2)) // neighbours ripple
      p.up.to = up; p.el.classList.toggle('hot', p === hot || p === sel); p.el.setAttribute('aria-pressed', p === sel); p.el.disabled = !usable(p)
    }
    room.to = sel ? 0.5 : focus ? 0.62 : state.flow ? 0.5 : 1; lit.to = focus ? 1 : 0
    if (focus) { const q = state.flipped && focus.pinBack ? focus.pinBack : focus.pin; [bx, by, bz].forEach((s, i) => { s.to = i < 2 ? q.getComponent(i) : 0; if (lit.x < 0.02) s.x = s.to }) }
    zoom.to = sel ? Math.min(3.1, Math.max(1.5, 5 / (sel.size + 1))) * (phone ? 0.85 : 1) : state.apart ? 0.84 : state.flow ? 0.86 : 1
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

  /* ---------- follow the power: pulses hop from part to part in the order the power goes ---------- */
  const byId = new Map(parts.map(p => [p.id, p])), depth = {}, TRAIL = 9
  const edges = (def.flow ?? []).map(([a, b]) => ({ a: byId.get(a), b: byId.get(b) })).filter(e => e.a && e.b)
  { // how many hops each part is from a power input
    let ring = edges.map(e => e.a.id).filter(id => !edges.some(e => e.b.id === id)); if (!ring.length && edges.length) ring = [edges[0].a.id]
    for (let d = 0; ring.length; d++) { ring.forEach(id => depth[id] ??= d); ring = edges.filter(e => ring.includes(e.a.id) && depth[e.b.id] === undefined).map(e => e.b.id) }
  }
  const pulses = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ sizeAttenuation: false, map: haloMap, vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }))
  for (const k of ['position', 'color']) pulses.geometry.setAttribute(k, new THREE.BufferAttribute(new Float32Array(edges.length * TRAIL * 3), 3))
  pulses.frustumCulled = false; pulses.visible = false; pulses.renderOrder = 5; board.add(pulses)
  function movePulses(now) {
    const pos = pulses.geometry.attributes.position, col = pulses.geometry.attributes.color
    edges.forEach(({ a, b }, i) => { const phase = still ? 0.5 : ((now / 800 - (depth[a.id] ?? 0)) % 3 + 3) % 3, far = a.pin.distanceTo(b.pin), za = a.top + a.up.x, zb = b.top + b.up.x
      for (let j = 0; j < TRAIL; j++) { const u = phase * 1.15 - j * 0.03, n = i * TRAIL + j, on = u > 0 && u < 1 ? (1 - j / TRAIL) ** 1.6 : 0, q = Math.min(1, Math.max(0, u)), e = q * q * (3 - 2 * q)
        pos.setXYZ(n, a.pin.x + (b.pin.x - a.pin.x) * e, a.pin.y + (b.pin.y - a.pin.y) * e, za + (zb - za) * e + Math.sin(e * Math.PI) * (0.4 + far * 0.12)); col.setXYZ(n, on, on * 0.62, on * 0.16) } })
    pos.needsUpdate = col.needsUpdate = true
  }
  const caption = (text, touring) => { $('caption').classList.toggle('on', !!text); if (text) $('cap-text').textContent = text; $('cap-nav').hidden = !touring }
  function setFlow(on) { if (on === state.flow) return; state.flow = pulses.visible = on; $('flow').setAttribute('aria-pressed', on); caption(on && `${def.flowNote ?? ''} The dots show the order, not the exact copper tracks.`.trim()); aim() }
  $('flow').hidden = !edges.length
  $('flow').onclick = () => { if (state.sel || state.tour !== null) select(null); setFlip(false); setFlow(!state.flow) }

  /* ---------- 60-second tour ---------- */
  const stops = (def.tour ?? []).map(([id, line]) => ({ p: byId.get(id), line })).filter(s => s.p)
  let tourTimer
  function visit(i) {
    clearTimeout(tourTimer); if (i >= stops.length) return select(null)
    state.tour = i; state.sel = stops[i].p; state.hot = null; document.body.classList.add('touring'); $('tour').setAttribute('aria-pressed', true)
    $('cap-count').textContent = `${i + 1} / ${stops.length}`; caption(stops[i].line, true); $('cap-next').textContent = i === stops.length - 1 ? 'Finish' : 'Next'
    if (!still) tourTimer = setTimeout(() => visit(i + 1), 60000 / stops.length) // with reduced motion on, the reader moves it along
    aim()
  }
  function endTour() { clearTimeout(tourTimer); state.tour = null; state.sel = null; document.body.classList.remove('touring'); $('tour').setAttribute('aria-pressed', false); caption(null) }
  $('tour').hidden = !stops.length
  $('tour').onclick = () => { if (state.tour !== null) return select(null); if (state.sel) select(null); setFlip(false); setApart(false); setFlow(false); visit(0) }
  $('cap-next').onclick = () => visit(state.tour + 1); $('cap-stop').onclick = () => select(null)

  addEventListener('keydown', e => { if (e.target.closest?.('input')) return; if (state.tour !== null) { if (e.key === 'Escape') select(null); if (e.key === 'ArrowRight') visit(state.tour + 1); if (e.key === 'ArrowLeft') visit(Math.max(0, state.tour - 1)); return } if (!state.sel) return; if (e.key === 'Escape') $('close').click(); if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1) })

  /* ---------- frame ---------- */
  parts.forEach(p => p.group3.traverse(o => o.material?.map && renderer.initTexture(o.material.map)))
  beam.shadow.mapSize.set(1024, 1024); renderer.compile(scene, camera)
  const v = new THREE.Vector3(), rightV = new THREE.Vector3(1, 0, 0), upV = new THREE.Vector3()
  let last = 0, running = false, shadowed = false
  function wake() { if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame) } }
  const pinOf = p => { if (state.flipped && p.pinBack) return board.localToWorld(v.copy(p.pinBack)); v.copy(p.pin); v.z = p.top + p.up.x; return board.localToWorld(v) }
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
    for (const p of parts) { p.group3.position.z = p.up.x; if (p.led) { const s = Math.max(0, p.shine.x); p.bulb.material.color.copy(p.lamp).multiplyScalar(0.25 + s * 0.75); p.halo.material.color.copy(p.lamp).multiplyScalar(s) } p.hit.forEach(h => h.scale.z = p.top + Math.max(0, p.up.x)) }
    const stir = flip.moving || parts.some(p => p.up.moving) || !shadowed; key.shadow.autoUpdate = beam.shadow.autoUpdate = false
    key.shadow.needsUpdate = stir; beam.shadow.needsUpdate = stir || bx.moving || by.moving; shadowed = true
    key.intensity = 2.6 * room.x; scene.environmentIntensity = 0.12 + 0.6 * room.x; beam.intensity = 2.6 * Math.max(0, lit.x)
    scene.updateMatrixWorld(); board.localToWorld(beam.target.position.set(bx.x, by.x, bz.x)); beam.position.copy(beam.target.position).add(v.set(-5, 24, 3))
    const az = -(YAW + leanX.x), t = TILT + leanY.x, dist = DIST / zoom.x, s = ppu * zoom.x // the camera moves, the board stays put
    const dir = new THREE.Vector3(Math.sin(az) * Math.cos(t), Math.sin(t), Math.cos(az) * Math.cos(t)); rightV.set(Math.cos(az), 0, -Math.sin(az)); upV.crossVectors(dir, rightV)
    if (state.sel) { pinOf(state.sel); if (!state.flipped) v.addScaledVector(new THREE.Vector3(0, 1, 0), state.sel.up.to - state.sel.up.x); panX.to = v.dot(rightV) + (phone || state.tour !== null ? 0 : 200 / s); panY.to = v.dot(upV) - (phone ? H * (state.tour !== null ? 0.1 : 0.22) / s : 0) } else { panX.to = phone ? -0.35 : -110 / s; panY.to = (phone ? -30 / s : 0.3) + (state.apart ? 1.4 : state.flow ? (phone ? -0.6 : -1.3) : 0) }
    const look = rightV.clone().multiplyScalar(panX.x).addScaledVector(upV, panY.x); camera.position.copy(look).addScaledVector(dir, dist); camera.up.copy(upV); camera.lookAt(look); camera.updateMatrixWorld()
    if (state.hot) { pinOf(state.hot).project(camera); const tw = $('tip').offsetWidth; $('tip').style.transform = `translate3d(${Math.min(W - tw - 16, (v.x + 1) / 2 * W).toFixed(1)}px,${Math.max(16, (1 - v.y) / 2 * H - 96).toFixed(1)}px,0)` }
    if (state.flow) { pulses.material.size = 0.7 * s; movePulses(now) }
    renderer.render(scene, camera)
    if (springs.some(s => s.moving) || now - state.apartAt < 500 || (state.flow && !still)) requestAnimationFrame(frame); else running = false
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
  window.dbg = () => ({ running, sharp, tour: state.tour, flow: state.flow })
  window.probe = () => parts.map(p => { pinOf(p).project(camera); return { name: p.name, x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * H, up: p.up.x, glow: lit.x, hot: p === state.hot, sel: p === state.sel, end: 0 } })
}
