import { $, el, setLevel, level } from './ui.js'
import { LIBRARY } from './library.js'
import { library, upload, edit, getBoard } from './pages.js'
import { photoOf, saveFile } from './store.js'

const q = new URLSearchParams(location.search), id = q.get('board')
setLevel(level()); for (const b of $('level').children) b.onclick = () => setLevel(b.value)
try {
  if (id && !q.has('edit')) {
    const { explore } = await import('./explore.js'); let def
    if (Object.hasOwn(LIBRARY, id)) {
      const [data, , sources] = LIBRARY[id]; def = id === 'uno' ? (await import('./uno.js')).default : (await import('./drawn.js')).drawnBoard(data)
      $('credit').append('Drawn from: ', ...sources.flatMap(([text, href], i) => [i ? ', ' : '', el('a', { href }, text)]))
    } else {
      const save = el('button', { type: 'button', title: 'Download this board, with its photo, as one file. Anyone can open it in BoardLens.', onclick: () => saveFile(id, board).catch(e => { save.textContent = e.message }) }, 'Save board'), board = await getBoard(id), img = new Image(); img.src = await photoOf(id); await img.decode()
      def = (await import('./drawn.js')).photoBoard(board, img)
      $('credit').append(board.type === 'diagram' ? 'Built from your drawing. ' : 'Built from your photo. Tracks are simplified. ', el('a', { href: `?board=${id}&edit` }, 'Edit parts'), ' ', save); if (!board.parts.length) location.replace(`?board=${id}&edit`)
    }
    document.title = `${def.name} · BoardLens`; $('board-name').textContent = def.name; document.body.classList.add('exploring'); explore(def)
  } else if (id && !Object.hasOwn(LIBRARY, id)) await edit(id)
  else if (q.has('new')) upload()
  else await library()
} catch (e) { console.error(e); document.body.classList.remove('exploring'); $('page').replaceChildren(el('h1', 'That board didn’t open'), el('p', e.message), el('a', { href: '?', className: 'btn' }, 'All boards')) }
document.body.classList.add('ready')
