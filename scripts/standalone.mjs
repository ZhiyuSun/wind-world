import assert from 'node:assert/strict'
import { readdir, readFile, writeFile } from 'node:fs/promises'

const dist = new URL('../dist/', import.meta.url)
const names = await readdir(new URL('assets/', dist))
const entry = new URL('index.html', dist)
const license = await readFile(new URL('../node_modules/three/LICENSE', dist), 'utf8')
const index = (await readFile(entry, 'utf8')).replace('</head>', () => '<!--\n' + license + '\n-->\n</head>')

// Fail loudly when the build starts emitting additional assets. A missing asset
// can otherwise go unnoticed until the HTML is opened outside the dist folder.
assert.equal(names.length, 3, 'Update the offline packer for the new asset list')
async function asset(ext, encoding) {
  const name = names.find((value) => value.endsWith(ext))
  assert.ok(name && index.includes('./assets/' + name), 'Missing entry asset ' + ext)
  return readFile(new URL('assets/' + name, dist), encoding)
}
const [script, style, image] = await Promise.all([
  asset('.js', 'utf8'),
  asset('.css', 'utf8'),
  asset('.jpg', 'base64'),
])
const page = index
  .replace(/<link\b[^>]*href="\.\/assets\/[^"]+\.css"[^>]*>/, () => '<style>' + style + '</style>')
  .replace(/src="\.\/assets\/[^"]+\.jpg"/, () => 'src="data:image/jpeg;base64,' + image + '"')
  .replace(
    /<script\b[^>]*src="\.\/assets\/[^"]+\.js"[^>]*><\/script>/,
    () => '<script type="module">' + script.replace(/<\/script/gi, '<\\/script') + '</script>',
  )
assert.ok(!page.includes('./assets/'), 'Unresolved references in standalone page')
assert.ok(page.includes('src="data:image/jpeg;base64,') && page.includes('<script type="module">'))
await writeFile(entry, index)
await writeFile(new URL('WindWorld.html', dist), page)
console.log('dist/WindWorld.html  ' + (Buffer.byteLength(page) / 1e6).toFixed(2) + ' MB')
