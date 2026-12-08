// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Wolfray Applied Technologies, LLC

// The guide from its one source, src/help.json (composed by scripts/guide.mjs):
//   node scripts/make_guide.mjs           writes public/llms.txt and public/llms-full.txt (not tracked: built, like
//                                         public/ort/), and fails if a generated block in README.md or index.html is
//                                         not what src/help.json makes (run before every build and dev run)
//   node scripts/make_guide.mjs --write   rewrites those generated blocks first
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { htmlBlocks, llmsFullTxt, llmsTxt, readmeBlocks, setBlock, staleBlocks } from './guide.mjs'

const app = join(dirname(fileURLToPath(import.meta.url)), '..')
const at = (p) => join(app, p)
const read = (p) => readFileSync(at(p), 'utf8')
const exists = (p) => existsSync(at(p))
const help = JSON.parse(read('src/help.json'))
const version = JSON.parse(read('package.json')).version
/** The build's date (UTC), as the app's own build date (vite.config.ts). */
const date = new Date().toISOString().slice(0, 10)
const write = process.argv.includes('--write')

const files = { 'README.md': readmeBlocks(help, exists), 'index.html': htmlBlocks(help, exists) }
const stale = []
for (const [file, blocks] of Object.entries(files)) {
  let text = read(file)
  if (write) {
    for (const [name, content] of Object.entries(blocks)) text = setBlock(text, name, content)
    writeFileSync(at(file), text)
    console.log(`${file}: generated blocks (${Object.keys(blocks).join(', ')}) written from src/help.json`)
  }
  for (const name of staleBlocks(text, blocks)) stale.push(`${file} (${name})`)
}
if (stale.length) {
  console.error(`The guide's generated blocks are not current: ${stale.join(', ')}.\n` +
    `They are made from src/help.json; run  node scripts/make_guide.mjs --write  and check the change.`)
  process.exit(1)
}

const readme = read('README.md')
writeFileSync(at('public/llms.txt'), llmsTxt({ readme, help, version, date, exists }))
writeFileSync(at('public/llms-full.txt'), llmsFullTxt({ readme, help, version, date, exists }))
console.log(`public/llms.txt, public/llms-full.txt: the guide for AI assistants, version ${version}, ${date}`)
