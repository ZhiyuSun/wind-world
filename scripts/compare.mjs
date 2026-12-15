// Optional offline proof sheet. Build both revisions with the same Three.js,
// sky, viewport and clock. Never check out a branch or touch the user's index.
import { execFileSync } from 'node:child_process'
import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import { resolve } from 'node:path'
import { dist, packTool } from './pack.mjs'

const baseline = '8fd0adedcd9b18cc5347159f2b9dba655d335fb4'
await mkdir(dist, { recursive: true })
await mkdir('.cache', { recursive: true })
const folder = await mkdtemp(resolve('.cache', 'light-'))
try {
  const archive = execFileSync('git', ['archive', baseline, 'src/world'], {
    maxBuffer: 8 * 1024 * 1024,
  })
  execFileSync('tar', ['-xf', '-', '-C', folder], { input: archive })
  await packTool('tools/light.html', 'BayLight.html', {
    resolve: { alias: { './rc2.js': resolve(folder, 'src/world/bay.ts') } },
  })
} finally {
  await rm(folder, { recursive: true, force: true })
}
