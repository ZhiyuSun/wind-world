import { readdir, readFile, writeFile } from 'node:fs/promises'
import { credit, dist, pack, packTool } from './pack.mjs'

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
await packTool('tools/lookout.html', 'BayLookout.html')
