import assert from 'node:assert/strict'
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { build } from 'vite'

const dist = new URL('../dist/', import.meta.url)
const license = await readFile(new URL('../node_modules/three/LICENSE', dist), 'utf8')
const credit = (html) => html.replace('</head>', () => '<!--\n' + license + '\n-->\n</head>')

// Fail loudly if either entry starts emitting additional assets. A missing
// file can otherwise go unnoticed until the HTML leaves the dist folder.
async function pack(name, html, assets) {
  assert.equal(assets.size, 3, 'Update the offline packer for the new asset list')
  const asset = (ext, encoding = 'utf8') => {
    const key = [...assets.keys()].find((path) => path.endsWith(ext))
    assert.ok(key && html.includes(key), 'Missing entry asset ' + ext)
    return Buffer.from(assets.get(key)).toString(encoding)
  }
  const script = asset('.js'),
    style = asset('.css'),
    image = asset('.jpg', 'base64')
  const page = html
    .replace(
      /<link\b[^>]*href="\.{1,2}\/assets\/[^"]+\.css"[^>]*>/,
      () => '<style>' + style + '</style>',
    )
    .replace(
      /src="\.{1,2}\/assets\/[^"]+\.jpg"/,
      () => 'src="data:image/jpeg;base64,' + image + '"',
    )
    .replace(
      /<script\b[^>]*src="\.{1,2}\/assets\/[^"]+\.js"[^>]*><\/script>/,
      () => '<script type="module">' + script.replace(/<\/script/gi, '<\\/script') + '</script>',
    )
  assert.ok(!page.includes('./assets/'), 'Unresolved references in standalone page')
  assert.ok(
    page.includes('src="data:image/jpeg;base64,') && page.includes('<script type="module">'),
  )
  await writeFile(new URL(name, dist), page)
  console.log('dist/' + name + '  ' + (Buffer.byteLength(page) / 1e6).toFixed(2) + ' MB')
}

const entry = new URL('index.html', dist)
const index = credit(await readFile(entry, 'utf8'))
const names = await readdir(new URL('assets/', dist))
const assets = new Map(
  await Promise.all(
    names.map(async (name) => [name, await readFile(new URL('assets/' + name, dist))]),
  ),
)
await writeFile(entry, index)
await pack('WindWorld.html', index, assets)

// A separate, in-memory entry keeps the optional viewer out of the game
// download and preserves the game's three-asset offline contract.
const viewer = await build({
  build: { write: false, rolldownOptions: { input: 'tools/lookout.html' } },
})
const output = (Array.isArray(viewer) ? viewer[0] : viewer).output
const files = new Map(
  output.map((item) => [item.fileName, item.type === 'chunk' ? item.code : item.source]),
)
const template = files.get('tools/lookout.html')
assert.ok(template)
files.delete('tools/lookout.html')
await pack('BayLookout.html', credit(template), files)
