// Packs everything into dist/index.html. That one file also works on its own: the library opens with a double-click.
import { build } from 'esbuild'
import { createHash } from 'node:crypto'
import { writeFileSync, readFileSync, mkdirSync, copyFileSync } from 'node:fs'
const { outputFiles } = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'esm', target: 'es2023', loader: { '.woff2': 'dataurl', '.jpg': 'dataurl', '.txt': 'text' }, write: false })
mkdirSync('dist', { recursive: true })
const js = outputFiles[0].text.replaceAll('</script', '<\\/script'), html = readFileSync('src/index.html', 'utf8').replace('/*APP*/', () => js)
const code = html.match(/<script type="module">([\s\S]*?)<\/script>/)[1], hash = createHash('sha256').update(code).digest('base64')
// Only this script may run, and it may only talk to this site and Google, so a visitor's key can't be sent anywhere else.
const rules = `default-src 'none'; script-src 'sha256-${hash}'; style-src 'unsafe-inline'; img-src 'self' data: blob:; font-src data:; connect-src 'self' https://generativelanguage.googleapis.com; base-uri 'none'; form-action 'none'`
writeFileSync('dist/index.html', html.replace('<!--CSP-->', () => `<meta http-equiv="Content-Security-Policy" content="${rules}">`))
copyFileSync('src/preview.jpg', 'dist/preview.jpg') // shown when someone shares the link
