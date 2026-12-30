// Where boards live. With the local server: in data/. On the website: in the visitor's own browser, along with their key.
import { cleanBoard, packBoard } from './check.js'
import { findParts, explainParts } from './ai.js'

export const WEB = !document.documentElement.hasAttribute('data-server')

export async function api(path, method = 'GET', body) {
  if (WEB) return inBrowser(path, method, body)
  let r; try { r = await fetch('api/' + path, { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body && JSON.stringify(body) }) } catch { throw Error('The local server isn’t answering. Run npm start in the project folder, then try again.') }
  const j = await r.json().catch(() => ({})); if (!r.ok) throw Error(j.error ?? 'Something went wrong. Try again.'); return j
}
export const photoOf = async id => WEB ? 'data:image/jpeg;base64,' + (await row(id)).photo : `data/${id}/photo.jpg`

// Downloads the board as one file, to keep or to send to someone
export async function saveFile(id, board) {
  const photo = WEB ? (await row(id)).photo : await new Promise(async (ok, no) => { try { const r = await fetch(await photoOf(id)); if (!r.ok) throw Error('The photo couldn’t be read.'); const f = new FileReader(); f.onload = () => ok(f.result.split(',')[1]); f.onerror = () => no(f.error); f.readAsDataURL(await r.blob()) } catch (e) { no(e) } })
  const href = URL.createObjectURL(new Blob([packBoard(board, photo)], { type: 'application/json' })), a = Object.assign(document.createElement('a'), { href, download: (board.name.replace(/[^\p{L}\p{N} _-]+/gu, ' ').trim() || 'board') + '.boardlens.json' })
  a.click(); setTimeout(() => URL.revokeObjectURL(href), 60000)
}

/* ---------- the visitor's key: this tab only, unless they ask to keep it ---------- */
export const getKey = () => { try { return sessionStorage.geminiKey || localStorage.geminiKey || '' } catch { return '' } }
export function setKey(key, keep) { try { delete sessionStorage.geminiKey; delete localStorage.geminiKey; if (key) (keep ? localStorage : sessionStorage).geminiKey = key } catch { throw Error('This browser is blocking storage, so the key can’t be used here.') } }

/* ---------- boards in the browser ---------- */
const open = () => new Promise((ok, no) => { const r = indexedDB.open('boardlens', 1); r.onupgradeneeded = () => r.result.createObjectStore('boards', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => no(Error('This browser is blocking storage, so boards can’t be kept here.')) })
async function use(mode, f) {
  const db = await open(); try { return await new Promise((ok, no) => { const t = db.transaction('boards', mode), r = f(t.objectStore('boards')); t.oncomplete = () => ok(r.result); t.onabort = () => no(Error('This browser couldn’t save the board. It may be out of space.')) }) } finally { db.close() }
}
const row = async id => { const r = await use('readonly', s => s.get(id)); if (!r) throw Error('That board isn’t in this browser. Boards you add stay on the device where you made them.'); return r }
async function inBrowser(path, method, body) {
  const [, id, act] = path.split('/').map(decodeURIComponent)
  if (!id && method === 'GET') return { boards: (await use('readonly', s => s.getAll())).map(r => ({ id: r.id, name: r.board.name, parts: r.board.parts.length })) }
  if (!id) { navigator.storage?.persist?.(); const id = [...crypto.getRandomValues(new Uint8Array(6))].map(n => n.toString(16).padStart(2, '0')).join(''); await use('readwrite', s => s.add({ id, board: cleanBoard({ name: body.name }), photo: body.photo })); return { id } }
  const old = await row(id), save = async raw => { const board = cleanBoard(raw); await use('readwrite', s => s.put({ ...old, board })); return board }
  if (method === 'GET') return old.board
  if (method === 'DELETE') return use('readwrite', s => s.delete(id))
  if (method === 'PUT') return save(body)
  const key = getKey(); if (!key) throw Error('Add your Gemini key first. It’s free from Google AI Studio.')
  return save(await (act === 'find' ? findParts({ key }, old.board, old.photo, body.pieces) : explainParts({ key }, old.board, old.photo, body.crops)))
}
