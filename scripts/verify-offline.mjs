// Check the actual files that can be copied out of dist. Never execute their code.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFile } from 'node:fs/promises'

const root = new URL('../', import.meta.url)
const painting = await readFile(new URL('src/assets/first-light.jpg', root))
const pages = ['WindWorld.html', 'BayLookout.html']
if (process.argv.includes('--compare')) pages.push('BayLight.html')
for (const name of pages) {
  const html = await readFile(new URL('dist/' + name, root), 'utf8')
  const modules = [...html.matchAll(/<script type="module">([\s\S]*?)<\/script>/gi)]
  assert.equal(modules.length, 1, name + ' must contain one inline module')
  const [tag, script] = modules[0]
  const shell = html.replace(tag, '')
  assert.doesNotMatch(shell, /\b(?:src|href)\s*=\s*["'](?!data:)|url\(\s*(?!data:)/i, name)
  assert.match(shell, /Permission is hereby granted/, name + ' is missing the Three.js license')
  const image = shell.match(/src="data:image\/jpeg;base64,([^"]+)"/)
  assert.ok(image && painting.equals(Buffer.from(image[1], 'base64')), name + ' has no intact sky')
  const check = spawnSync(process.execPath, ['--input-type=module', '--check'], {
    input: script,
    encoding: 'utf8',
  })
  assert.equal(check.status, 0, name + ' ' + (check.error?.message ?? check.stderr.slice(-500)))
  console.log(name + ' · 已检查内嵌脚本语法、静态引用、绘景和许可')
}
