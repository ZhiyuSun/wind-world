// After npm run build: node scripts/toy.mjs <new-output-directory> (requires ffmpeg).
// Keep the normal browser and self-contained entry independent of these tracks.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { renderSummer, scoreRate } from '../src/audio/summer.ts'
import { phrases } from '../src/audio/phrase.ts'
import { barSeconds } from '../src/world/prelude.ts'

const dir = process.argv[2]
assert(dir, 'Supply a fresh Toy output directory')
const dist = new URL('../dist/', import.meta.url)
const html = await readFile(new URL('index.html', dist), 'utf8')
const assets = [...html.matchAll(/(?:src|href)="\.\/(assets\/[\w-]+\.(?:css|jpg|js))"/g)]
assert.equal(assets.length, 3)
await mkdir(dir)
await mkdir(join(dir, 'assets'))
for (const [, name] of assets) await copyFile(new URL(name, dist), join(dir, name))

// Small, continuous wind bed for the native player. The live Web Audio graph
// still handles height, moving water, chimes and events. No external samples.
function track(name, seconds, score) {
  const frames = scoreRate * seconds
  const pcm = new Float32Array(frames * 2)
  let seed = 3759
  for (let channel = 0; channel < 2; channel++) {
    let low = 0, high = 0
    for (let i = 0; i < frames; i++) {
      const t = i / scoreRate
      const noise = (seed = (Math.imul(seed, 1664525) + 1013904223) | 0) / 2147483648
      high += 0.36 * (noise - high)
      low += 0.06 * (high - low)
      const swell = 0.72 + 0.2 * Math.sin(t * 1.26) + 0.08 * Math.sin(t * 3.14)
      const wind = (low * 0.16 + (high - low) * 0.034) * swell
      let v = wind * (score ? 0.45 : 1) + (score ? score[channel][i] * 0.79 : 0)
      if (name === 'takeoff') {
        for (const [beat, key] of phrases.takeoff) {
          const dt = t - 0.12 - beat * barSeconds / 6
          if (dt < 0) continue
          const phase = dt * 2 * Math.PI * 440 * 2 ** ((key - 69) / 12)
          const note = Math.sin(phase) + 0.28 * Math.sin(phase * 1.002) +
            0.29 * Math.sin(phase * 2.003) * Math.exp(-dt * 2)
          v += note * (beat === 1 ? 0.12 : 0.16) * Math.min(1, dt / 0.012) * Math.exp(-dt * 2.4)
        }
      }
      pcm[2 * i + channel] = v * Math.min(1, i / 360, (frames - i) / 360)
    }
  }
  const result = spawnSync('ffmpeg', [
    '-loglevel', 'error', '-n', '-f', 'f32le', '-ar', String(scoreRate), '-ac', '2', '-i', 'pipe:0',
    '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', '96k', join(dir, 'assets', name + '.mp3'),
  ], { input: Buffer.from(pcm.buffer) })
  if (result.error) throw result.error
  assert.equal(result.status, 0, result.stderr.toString())
}
track('bay', 12)
track('takeoff', 5)
track('prelude', 24, renderSummer())
track('ending', 24, renderSummer(true))
assert.match(html, /<html /)
const entry = html.replace('<html ', '<html data-toy-media="./assets/" ')
  .replace('</head>', '<script id="toy-sdk" async src="https://s1.hdslb.com/bfs/seed/toy/app/sdk/toy-sdk.js"></script></head>')
await writeFile(join(dir, 'index.html'), entry)
