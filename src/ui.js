import tektur from '@fontsource-variable/tektur/files/tektur-latin-standard-normal.woff2'
import doto from '@fontsource-variable/doto/files/doto-latin-wght-normal.woff2'
import mono from '@fontsource-variable/martian-mono/files/martian-mono-latin-standard-normal.woff2'

for (const [name, url, o] of [['Tektur', tektur, { weight: '400 900', stretch: '75% 100%' }], ['Doto', doto, { weight: '100 900' }], ['Martian Mono', mono, { weight: '100 800', stretch: '75% 112.5%' }]])
  document.fonts.add(await new FontFace(name, `url(${url})`, o).load())

export const $ = id => document.getElementById(id), still = matchMedia('(prefers-reduced-motion: reduce)').matches
// el('p', 'text') or el('a', { href }, child, child). Text is always set as text, never as HTML.
export const el = (tag, ...kids) => { const props = kids[0] && typeof kids[0] === 'object' && !(kids[0] instanceof Node) ? kids.shift() : {}, n = Object.assign(document.createElement(tag), props); n.append(...kids); return n }

// Simple or Expert, remembered between visits
const watchers = []; let now = 'simple'; try { if (localStorage.level === 'expert') now = 'expert' } catch {}
export const level = () => now, onLevel = f => watchers.push(f)
export function setLevel(v) { now = v; try { localStorage.level = v } catch {} for (const b of $('level').children) b.setAttribute('aria-pressed', b.value === v); watchers.forEach(f => f()) }
