import assert from 'node:assert/strict'
import { readFile, writeFile } from 'node:fs/promises'
import { build } from 'vite'

export const dist = new URL('../dist/', import.meta.url)
const license = await readFile(new URL('../node_modules/three/LICENSE', dist), 'utf8')
export const credit = (html) => html.replace('</head>', () => '<!--\n' + license + '\n-->\n</head>')

// Fail loudly if either entry starts emitting additional assets. A missing
// file can otherwise go unnoticed until the HTML leaves the dist folder.
export async function pack(name, html, assets) {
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

export async function packTool(input, name, config = {}) {
  const viewer = await build({
    ...config,
    build: { write: false, rolldownOptions: { input } },
  })
  const output = (Array.isArray(viewer) ? viewer[0] : viewer).output
  const files = new Map(
    output.map((item) => [item.fileName, item.type === 'chunk' ? item.code : item.source]),
  )
  const template = files.get(input)
  assert.ok(template)
  files.delete(input)
  await pack(name, credit(template), files)
}
