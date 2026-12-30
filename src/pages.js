import { LIBRARY } from './library.js'
import { $, el } from './ui.js'
import { KINDS, squareTo, isConvex, cleanBoard, unpackBoard, PIECES } from './check.js'
import { api, photoOf, getKey, setKey, WEB } from './store.js'

const page = (...kids) => $('page').replaceChildren(...kids)
export const getBoard = async id => cleanBoard(await api('boards/' + encodeURIComponent(id))) // boards saved by older versions lack newer fields
const home = () => el('a', { href: '?', className: 'back' }, 'All boards')
const button = (text, onclick, className = 'btn') => el('button', { type: 'button', className, onclick }, text)

/* ---------- library ---------- */
export async function library() {
  const card = (href, src, name, note) => el('a', { href, className: 'card' }, src ? el('img', { src, alt: '' }) : el('span', { className: 'plus', ariaHidden: 'true' }, '+'), el('strong', name), el('span', { className: 'note' }, note))
  const shelf = el('div', { className: 'shelf' }, ...Object.entries(LIBRARY).map(([id, [b, pic]]) => card('?board=' + id, pic, b.name, b.summary)))
  page(el('h1', 'BoardLens'), el('p', { className: 'lead' }, 'Pick a circuit board. Point at any part to see what it is and why it’s there.'), shelf)
  if (location.protocol === 'file:') return
  try { const { boards } = await api('boards'); for (const b of boards) shelf.append(card(`?board=${b.id}`, await photoOf(b.id), b.name, b.parts ? `${b.parts} parts` : 'No parts marked yet')); shelf.append(card('?new', null, 'Add your own board', 'Upload a photo or open a saved board')) } catch (e) { console.error(e) } // the library still works without saved boards
}

/* ---------- upload: choose, straighten, find parts ---------- */
export function upload() {
  const input = el('input', { type: 'file', accept: 'image/*,.json,application/json', id: 'file' }), drop = el('label', { className: 'drop', htmlFor: 'file' }, el('strong', 'Choose a photo of a board or a circuit drawing'), el('span', 'Or drop one here. Schematics and hand-drawn circuits work too. Straight from above, in even light, is best. To open a board someone sent you, choose its .boardlens.json file.'), input), msg = el('p', { className: 'msg', role: 'alert' })
  page(home(), el('h1', 'Add a board'), drop, msg)
  const take = async file => { if (!file) return; if (/\.json$/i.test(file.name)) return openSaved(file).catch(e => { msg.textContent = e.message }); try { const img = await createImageBitmap(file, { imageOrientation: 'from-image' }); straighten(img, file.name) } catch { msg.textContent = 'That file isn’t a photo this browser can open. Try a JPG or PNG.' } }
  input.onchange = () => take(input.files[0]); drop.ondragover = e => e.preventDefault(); drop.ondrop = e => { e.preventDefault(); take(e.dataTransfer.files[0]) }
}
async function openSaved(file) {
  const { board, photo } = unpackBoard(await file.text()), img = new Image(); img.src = 'data:image/jpeg;base64,' + photo
  await img.decode().catch(() => { throw Error('The photo inside that file is damaged.') }); if (Math.max(img.naturalWidth, img.naturalHeight) > 4000) throw Error('The photo inside that file is too big.')
  const { id } = await api('boards', 'POST', { name: board.name, photo }); await api('boards/' + id, 'PUT', board); location.assign(`?board=${id}`)
}
function straighten(img, fileName) {
  const k = Math.min(1, 4000 / Math.max(img.width, img.height)), W = Math.round(img.width * k), H = Math.round(img.height * k), src = el('canvas', { width: W, height: H }), g = src.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, W, H)
  const at = [[.03, .03], [.97, .03], [.97, .97], [.03, .97]], names = ['Top left', 'Top right', 'Bottom right', 'Bottom left'], svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), poly = document.createElementNS('http://www.w3.org/2000/svg', 'polygon'); svg.setAttribute('viewBox', '0 0 1 1'); svg.setAttribute('preserveAspectRatio', 'none'); svg.append(poly)
  const stage = el('div', { className: 'photo' }, src, svg), msg = el('p', { className: 'msg', role: 'alert' }), name = el('input', { value: /^(screenshot|img|dsc|image|photo|pxl|whatsapp)/i.test(fileName) ? '' : fileName.replace(/\.\w+$/, '').slice(0, 60), placeholder: 'My board', maxLength: 60 })
  stage.style.aspectRatio = `${W} / ${H}`; stage.style.setProperty('--ratio', W / H)
  const grips = at.map((p, i) => { const b = el('button', { type: 'button', className: 'grip', ariaLabel: names[i] + ' corner' }); drag(b, stage, (x, y) => { p[0] = x; p[1] = y; place() }, () => p); stage.append(b); return b })
  const place = () => { at.forEach((p, i) => { grips[i].style.left = p[0] * 100 + '%'; grips[i].style.top = p[1] * 100 + '%' }); poly.setAttribute('points', at.map(p => p.join()).join(' ')) }; place()
  const go = async (useAI, btns) => {
    if (!isConvex(at)) { msg.textContent = 'The corners are crossed. Put each one on its own corner of the board.'; return }
    if (useAI && WEB && !getKey()) { msg.textContent = 'Add your Gemini key first, in the box below.'; document.querySelector('.key input').focus(); return }
    btns.forEach(b => b.disabled = true); msg.className = 'msg busy'; let id
    try {
      msg.textContent = 'Straightening the photo…'; await new Promise(r => setTimeout(r, 30))
      const flat = warp(g, W, H, at.map(([x, y]) => [x * W, y * H])); ({ id } = await api('boards', 'POST', { name: name.value, photo: flat.toDataURL('image/jpeg', 0.88).split(',')[1] }))
      if (!useAI) return location.assign(`?board=${id}&edit`)
      await analyse(id, flat, t => msg.textContent = t); location.assign(`?board=${id}`)
    } catch (e) { msg.className = 'msg'; msg.textContent = e.message; btns.forEach(b => b.disabled = false); if (id) { btns[0].textContent = 'Try again'; btns[0].onclick = () => location.assign(`?board=${id}&edit&find`); btns[1].onclick = () => location.assign(`?board=${id}&edit`); msg.append(' Your photo is saved.') } }
  }
  const btns = [button('Find the parts', () => go(true, btns)), button('Mark them myself', () => go(false, btns), 'btn quiet')]
  page(home(), el('h1', 'Line up the corners'), el('p', { className: 'lead' }, 'Drag each dot onto a corner of the board. For a drawing, put the dots around all of it.'), stage, el('div', { className: 'row' }, el('label', { className: 'field' }, 'Name', name), ...btns), msg,
    keyBox(), el('p', { className: 'note' }, '“Find the parts” sends this photo to Google’s Gemini. On its free plan, Google may keep it, and people may look at it, to improve its products. “Mark them myself” keeps the photo on this ' + (WEB ? 'device. Boards you add are kept in this browser only, so clearing its data removes them.' : 'computer.')))
}
// On the website each visitor uses their own Gemini key
function keyBox() {
  const box = el('div', { className: 'key', hidden: !WEB }), link = (href, text) => el('a', { href, target: '_blank', rel: 'noopener' }, text)
  const draw = () => {
    if (getKey()) return box.replaceChildren(el('strong', 'Your Gemini key is ready'), button('Remove key', () => { setKey(''); draw() }, 'btn quiet'))
    const key = el('input', { type: 'password', autocomplete: 'off', spellcheck: false, placeholder: 'Paste your key' }), keep = el('input', { type: 'checkbox' }), store = () => setKey(key.value.trim(), keep.checked); key.oninput = keep.onchange = store
    box.replaceChildren(el('label', { className: 'field' }, 'Your Gemini key, needed to find parts with AI', key), el('label', { className: 'keep' }, keep, 'Remember it on this device'), link('https://aistudio.google.com/apikey', 'Get a free key'),
      el('p', { className: 'note' }, 'The key goes from your browser straight to Google and nowhere else. Without “Remember”, it’s forgotten when you close this tab. Google’s rules: you must be 18 or over, and in the EEA, UK or Switzerland the key needs billing turned on.'))
  }
  draw(); return box
}
const drag = (n, stage, move, get) => {
  n.onpointerdown = e => { e.preventDefault(); e.stopPropagation(); n.focus({ preventScroll: true }); n.setPointerCapture(e.pointerId); const r = stage.getBoundingClientRect(), [x, y] = get(), dx = x - (e.clientX - r.left) / r.width, dy = y - (e.clientY - r.top) / r.height; n.onpointermove = e => move(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width + dx)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height + dy))) }
  n.onpointerup = n.onpointercancel = () => n.onpointermove = null
  n.onkeydown = e => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d) return; e.preventDefault(); e.stopPropagation(); const s = e.shiftKey ? 0.02 : 0.003, [x, y] = get(); move(Math.min(1, Math.max(0, x + d[0] * s)), Math.min(1, Math.max(0, y + d[1] * s))) }
}
function warp(g, W, H, c) {
  const len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]); let w = Math.max(len(c[0], c[1]), len(c[3], c[2])), h = Math.max(len(c[0], c[3]), len(c[1], c[2])); const k = Math.min(1, 3600 / Math.max(w, h)); w = Math.max(2, Math.round(w * k)); h = Math.max(2, Math.round(h * k))
  const map = squareTo(c, w, h), from = g.getImageData(0, 0, W, H).data, out = el('canvas', { width: w, height: h }), o = out.getContext('2d'), to = o.createImageData(w, h)
  for (let y = 0, n = 0; y < h; y++) for (let x = 0; x < w; x++, n += 4) { const [u, v] = map(x + .5, y + .5), a = Math.min(W - 2, Math.max(0, u - .5)), b = Math.min(H - 2, Math.max(0, v - .5)), i = a | 0, j = b | 0, p = a - i, q = b - j, m = (j * W + i) * 4, d = m + W * 4
    for (let s = 0; s < 3; s++) to.data[n + s] = (from[m + s] * (1 - p) + from[m + 4 + s] * p) * (1 - q) + (from[d + s] * (1 - p) + from[d + 4 + s] * p) * q; to.data[n + 3] = 255 }
  o.putImageData(to, 0, 0); return out
}
// parts found but the explanations failed: a retry only needs the second half
const halfDone = b => b.parts.length > 0 && b.parts.every(p => !p.simple.does && p.certainty !== 'hand')
async function analyse(id, photo, say) {
  let board = await getBoard(id)
  if (!halfDone(board)) { say('Sending the photo and looking for parts. This can take a minute or two…'); board = await api(`boards/${id}/find`, 'POST', { pieces: PIECES.map(([x, y, k]) => { const [w, h] = [photo.naturalWidth ?? photo.width, photo.naturalHeight ?? photo.height], c = el('canvas', { width: Math.round(w * k), height: Math.round(h * k) }); c.getContext('2d').drawImage(photo, -x * w, -y * h, w, h); return c.toDataURL('image/jpeg', 0.92).split(',')[1] }) }) }
  if (!board.parts.length) throw Error('No parts found. Check that the picture shows a circuit board or a circuit drawing, or mark the parts yourself.')
  say(`Found ${board.parts.length} parts. Reading the chips and writing explanations…`)
  const W = photo.naturalWidth ?? photo.width, H = photo.naturalHeight ?? photo.height, big = board.parts.filter(p => ['chip', 'module', 'transistor', 'crystal'].includes(p.kind)).sort((a, b) => b.box[2] * b.box[3] - a.box[2] * a.box[3]).slice(0, 8)
  const crops = big.map(p => { const [x, y, w, h] = [p.box[0] * W, p.box[1] * H, p.box[2] * W, p.box[3] * H], k = 512 / Math.max(w, h), c = el('canvas', { width: Math.max(1, Math.round(w * k)), height: Math.max(1, Math.round(h * k)) }); c.getContext('2d').drawImage(photo, x, y, w, h, 0, 0, c.width, c.height); return { id: p.id, image: c.toDataURL('image/jpeg', 0.9).split(',')[1] } })
  return api(`boards/${id}/explain`, 'POST', { crops })
}

/* ---------- edit: fix boxes, names and words by hand ---------- */
export async function edit(id) {
  let board = await getBoard(id), sel = null, dirty = false; const img = el('img', { src: await photoOf(id), alt: 'The board, seen from above' }); await img.decode()
  const stage = el('div', { className: 'photo' }, img), form = el('div', { className: 'form' }), msg = el('p', { className: 'msg', role: 'alert' }), name = el('input', { value: board.name, maxLength: 60, oninput: () => { board.name = name.value; dirty = true } })
  stage.style.aspectRatio = `${img.naturalWidth} / ${img.naturalHeight}`; stage.style.setProperty('--ratio', img.naturalWidth / img.naturalHeight)
  const boxes = new Map(), put = p => { const n = boxes.get(p); ['left', 'top', 'width', 'height'].forEach((k, i) => n.style[k] = p.box[i] * 100 + '%') }, change = p => { dirty = true; p.certainty = 'hand' }
  const draw = () => { boxes.forEach(n => n.remove()); boxes.clear(); board.parts.forEach(add); pick(null) }
  function add(p) {
    const n = el('button', { type: 'button', className: 'box', ariaLabel: p.name, title: p.name }), size = el('span', { className: 'size' })
    drag(n, stage, (x, y) => { p.box[0] = Math.min(x, 1 - p.box[2]); p.box[1] = Math.min(y, 1 - p.box[3]); dirty = true; put(p) }, () => p.box); const down = n.onpointerdown; n.onpointerdown = e => { pick(p); down(e) }; n.onfocus = () => sel !== p && pick(p)
    drag(size, stage, (x, y) => { p.box[2] = Math.max(.008, x - p.box[0]); p.box[3] = Math.max(.008, y - p.box[1]); dirty = true; put(p) }, () => [p.box[0] + p.box[2], p.box[1] + p.box[3]])
    n.append(size); boxes.set(p, n); stage.append(n); put(p)
  }
  function pick(p) {
    sel = p; boxes.forEach((n, q) => n.classList.toggle('on', q === p))
    if (!p) return form.replaceChildren(el('p', board.parts.length ? 'Click a box to change it. Drag it to move it, or drag its corner to resize it.' : 'No parts marked yet. Add one, then drag its box over the part.'))
    const field = (label, get, set, tag = 'input') => el('label', { className: 'field' }, label, el(tag, { value: get, maxLength: tag === 'input' ? 60 : 400, rows: 3, oninput: e => { set(e.target.value); change(p) } }))
    const kind = el('select', { onchange: () => { p.kind = kind.value; change(p) } }, ...Object.keys(KINDS).map(k => el('option', { value: k, selected: k === p.kind }, k === 'small' ? 'tiny part' : k)))
    form.replaceChildren(field('Name', p.name, v => { p.name = v; boxes.get(p).title = v }), el('label', { className: 'field' }, 'Kind', kind), field('Text printed on it', p.marking, v => p.marking = v), field('What it does', p.simple.does, v => p.simple.does = v, 'textarea'), field('On this board', p.simple.here, v => p.simple.here = v, 'textarea'), button('Remove this part', () => { board.parts = board.parts.filter(q => q !== p); dirty = true; draw() }, 'btn quiet'))
  }
  const save = async () => { for (const p of board.parts) if (!p.name.trim()) { pick(p); throw Error('Give this part a name first.') } board = await api('boards/' + id, 'PUT', board); dirty = false; draw() }
  const run = f => async e => { const all = [...document.querySelectorAll('#page .btn')]; all.forEach(b => b.disabled = true); msg.className = 'msg'; msg.textContent = ''; try { await f(e) } catch (e) { msg.className = 'msg'; msg.textContent = e.message } all.forEach(b => b.disabled = false) }
  const find = run(async () => { if (board.parts.length && !halfDone(board) && !confirmed('find')) return; msg.className = 'msg busy'; if (dirty) await save(); try { await analyse(id, img, t => msg.textContent = t) } catch (e) { board = await getBoard(id); draw(); throw e } location.assign(`?board=${id}`) })
  // the second press confirms, so nothing is lost by one stray click
  let armed; const confirmed = what => { if (armed === what) return true; armed = what; msg.textContent = what === 'find' ? 'This replaces the parts below with new ones. Press again to go ahead.' : 'This removes the board from your library. Press again to go ahead.'; return false }
  addEventListener('beforeunload', e => { if (dirty) e.preventDefault() })
  page(home(), el('div', { className: 'row' }, el('label', { className: 'field' }, 'Board name', name), el('label', { className: 'field' }, 'This is', el('select', { onchange: e => { board.type = e.target.value; dirty = true } }, ...[['board', 'a circuit board'], ['diagram', 'a circuit drawing']].map(([value, t]) => el('option', { value, selected: board.type === value }, t)))), button('Save and explore', run(async () => { await save(); if (!board.parts.length) throw Error('Saved. Add at least one part to explore it.'); location.assign(`?board=${id}`) })), button('Add a part', () => { const p = { id: '', name: 'New part', kind: 'chip', box: [.44, .44, .12, .12], marking: '', certainty: 'hand', simple: { does: '', here: '' }, expert: { does: '', here: '' }, died: '' }; board.parts.push(p); dirty = true; add(p); pick(p) }, 'btn quiet'), button('Find parts with AI', find, 'btn quiet'), button('Delete board', run(async () => { if (!confirmed('delete')) return; await api('boards/' + id, 'DELETE'); dirty = false; location.assign('?') }), 'btn quiet')), msg, keyBox(), el('div', { className: 'bench' }, stage, form))
  draw(); if (new URLSearchParams(location.search).has('find')) { history.replaceState(null, '', `?board=${id}&edit`); find() }
}
