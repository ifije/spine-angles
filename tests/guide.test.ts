// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Wolfray Applied Technologies, LLC

// The guide: one source (src/help.json), one composer (scripts/guide.mjs), four outputs (the README's generated blocks,
// the help page in index.html, llms.txt, llms-full.txt). These checks were fixed before the code was written; do not
// weaken one to make it pass.

import { describe, it, expect } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as G from '../scripts/guide.mjs'
import type { Help, HelpItem, HelpButton } from '../scripts/guide.mjs'
import { MEASURE_GROUPS } from '../src/sagittal'

const root = fileURLToPath(new URL('..', import.meta.url))
const read = (p: string) => readFileSync(join(root, p), 'utf8')
const exists = (p: string) => existsSync(join(root, p))
const help: Help = JSON.parse(read('src/help.json'))
const readme = read('README.md')
const indexHtml = read('index.html')
const version: string = JSON.parse(read('package.json')).version
const date = '2026-12-07'
const input = { readme, help, version, date, exists }

/** Every output's text: the README's blocks, the help page, llms.txt and llms-full.txt. */
function outputs(h: Help, ex: (p: string) => boolean) {
  return {
    readme: Object.values(G.readmeBlocks(h, ex)).join('\n'),
    html: G.helpHtml(h, ex),
    llms: G.llmsTxt({ readme, version, date }),
    full: G.llmsFullTxt({ readme, help: h, version, date, exists: ex }),
    preface: G.llmsFullPreface({ readme, help: h, version, date, exists: ex }),
  }
}
const items = (h: Help): (HelpItem | HelpButton)[] => [...h.quickStart, ...h.buttons, ...h.notThere]
const words = (i: HelpItem | HelpButton) => [('title' in i ? i.title : i.name), i.text].join(' ')

/** The string literals of a TypeScript source (a template's fixed parts each count as one), comments left out. */
function stringsIn(src: string): string[] {
  const out: string[] = []
  let i = 0
  const quoted = (q: string) => {
    let s = ''
    for (i++; i < src.length && src[i] !== q; i++) s += src[i] === '\\' ? src[++i] : src[i]
    i++
    return s
  }
  const template = () => {
    let s = ''
    for (i++; i < src.length && src[i] !== '`'; ) {
      if (src[i] === '\\') {
        s += src[i + 1]
        i += 2
      } else if (src[i] === '$' && src[i + 1] === '{') {
        out.push(s)
        s = ''
        i += 2
        code(true)
      } else s += src[i++]
    }
    out.push(s)
    i++
  }
  const code = (inside: boolean) => {
    let depth = 0
    while (i < src.length) {
      const c = src[i]
      if (c === '/' && src[i + 1] === '/') while (i < src.length && src[i] !== '\n') i++
      else if (c === '/' && src[i + 1] === '*') i = src.indexOf('*/', i + 2) < 0 ? src.length : src.indexOf('*/', i + 2) + 2
      else if (c === "'" || c === '"') out.push(quoted(c))
      else if (c === '`') template()
      else {
        if (c === '{') depth++
        if (c === '}' && depth-- === 0 && inside) {
          i++
          return
        }
        i++
      }
    }
  }
  code(false)
  return out
}

/** index.html's text as shown, without the generated help block (which is made from these very names). */
function shownText(): string {
  return G.setBlock(indexHtml, 'help', '')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<script[\s\S]*?<\/script>/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
}

/** The buttons of a bar in index.html: id (or data-tool), visible label. */
function barButtons(html: string, bar: string) {
  return [...html.matchAll(/<button([^>]*)>([\s\S]*?)<\/button>/g)].map(([, attrs, inner]) => ({
    id: /\bid="([^"]+)"/.exec(attrs)?.[1] ?? /\bdata-tool="([^"]+)"/.exec(attrs)?.[1] ?? '?',
    bar,
    name: inner.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim(),
  }))
}

describe('the guide', () => {
  it('1. the generated blocks in README.md and index.html are what the composer makes from src/help.json', () => {
    for (const [name, want] of Object.entries(G.readmeBlocks(help, exists))) expect(G.getBlock(readme, name), name).toBe(want)
    for (const [name, want] of Object.entries(G.htmlBlocks(help, exists))) expect(G.getBlock(indexHtml, name), name).toBe(want)
    // so that anything fetching the app's address finds the quick start and the guide's address in the HTML itself
    expect(G.getBlock(indexHtml, 'help')).toContain('Quick start')
    expect(G.getBlock(indexHtml, 'help')).toContain(G.LLMS_FULL_URL)
  })

  it('2. every button of the top and bottom bars has an entry with its label, and every entry a button', () => {
    const top = /<header id="top">([\s\S]*?)<\/header>/.exec(indexHtml)![1]
    // The Tools chooser's items (Cobb, Angle, Slope) open from Tools: they are not on the bar, and Tools' entry names them.
    const tools = /<nav id="tools">([\s\S]*?)<\/nav>/.exec(indexHtml)![1].replace(/<div id="tool-menu"[\s\S]*?<\/div>/, '')
    const onScreen = [...barButtons(top, 'top'), ...barButtons(tools, 'bottom')]
    expect(onScreen.length).toBeGreaterThanOrEqual(10)
    const key = (b: { id: string; bar: string; name: string }) => `${b.bar} ${b.id} ${b.name}`
    expect(help.buttons.map(key).sort()).toEqual(onScreen.map(key).sort())
  })

  it('3. every bold name in the help is on screen: in index.html or a string of the app', () => {
    const text = shownText()
    const strings = ['src/main.ts', 'src/sagittal.ts', 'src/scores.ts'].filter(exists).flatMap((p) => stringsIn(read(p)))
    const names = items(G.included(help, exists)).flatMap((i) => [...i.text.matchAll(/\*\*(.+?)\*\*/g)].map((m) => m[1]))
    expect(names.length).toBeGreaterThan(20)
    for (const name of new Set(names)) expect(text.includes(name) || strings.some((s) => s.includes(name)), name).toBe(true)
  })

  it('4. an item whose file is missing is in no output; Scores help goes with src/scores.ts', () => {
    const madeUp = 'src/no-such-file-zebra.ts'
    const withZebra: Help = {
      quickStart: [...help.quickStart, { title: 'Zebra step.', text: 'Tap **Photo** for the zebra.', needs: madeUp }],
      buttons: [...help.buttons, { id: 'btn-zebra', bar: 'top', name: 'Zebra', text: 'A zebra.', needs: madeUp }],
      notThere: [...help.notThere, { title: 'No zebra.', text: 'Zebras are elsewhere.', needs: madeUp }],
    }
    for (const [what, out] of Object.entries(outputs(withZebra, exists))) expect(out, what).not.toMatch(/zebra/i)
    // and it is there when its file is (so the check above is not empty)
    const seen = outputs(withZebra, (p) => p === madeUp || exists(p))
    for (const what of ['readme', 'html', 'full'] as const) expect(seen[what], what).toMatch(/zebra/i)

    const scoreItems = items(help).filter((i) => /scores|\bGAP\b/i.test(words(i)))
    expect(scoreItems.length).toBeGreaterThan(0)
    for (const i of scoreItems) expect(i.needs, words(i)).toBe('src/scores.ts')
    const noScores = (p: string) => p !== 'src/scores.ts' && exists(p)
    const out = outputs(help, noScores)
    for (const what of ['readme', 'html', 'llms', 'preface'] as const) expect(out[what], what).not.toMatch(/scores|\bGAP\b/i)
  })

  it('5. every guided measurement has a row in the README\'s "How each angle is measured"', () => {
    const sec = G.readmeSections(readme).find((s) => s.heading === 'How each angle is measured')
    expect(sec).toBeTruthy()
    const rows = sec!.body.split('\n').filter((l) => l.startsWith('|') && !/^\|\s*-/.test(l))
    const first = rows.map((l) => l.split('|')[1].trim())
    for (const r of rows) expect(r.split('|').length, r).toBe(6) // four cells
    const defs = MEASURE_GROUPS.flatMap((g) => g.items).filter((d) => !d.set)
    expect(defs.length).toBe(20)
    for (const d of defs) expect(first.some((c) => c.includes(d.name)), d.name).toBe(true)
  })

  it('6. llms.txt follows llmstxt.org', () => {
    const t = G.llmsTxt({ readme, version, date })
    const lines = t.split('\n')
    expect(lines[0]).toBe('# Spine Angles')
    expect(lines.filter((l) => /^# /.test(l))).toHaveLength(1)
    expect(lines.slice(1).find((l) => l.trim() !== '')!.startsWith('> ')).toBe(true)
    const h2 = lines.findIndex((l) => l.startsWith('## '))
    expect(h2).toBeGreaterThan(0)
    for (const l of lines.slice(h2)) {
      expect(l === '' || /^## \S/.test(l) || /^- \[[^\]]+\]\(https:\/\/[^)\s]+\)(: .+)?$/.test(l), l).toBe(true)
    }
    for (const want of [version, 'Not a medical device', 'not validated', G.XRAY]) expect(t).toContain(want)
    expect(G.XRAY).toBe('Never ask for the X-ray or a screenshot of it: this guide is enough.')
    const links = [...t.matchAll(/\]\(([^)]*)\)/g)].map((m) => m[1])
    expect(links.length).toBeGreaterThanOrEqual(4)
    for (const l of links) expect(l, l).toMatch(/^https:\/\//)
  })

  it('7. llms-full.txt has every README section, users first, developers last, and absolute links', () => {
    const full = G.llmsFullTxt(input)
    expect(full.startsWith('# Spine Angles\n')).toBe(true)
    for (const s of G.readmeSections(readme)) {
      if (!s.heading) continue
      expect(full, s.heading).toContain(`\n## ${s.heading}\n`)
      expect(full.split(`\n## ${s.heading}\n`).length, `once: ${s.heading}`).toBe(2)
    }
    expect(full.indexOf('\n## For developers\n')).toBeGreaterThan(full.indexOf('\n## Acknowledgements\n'))
    expect(full.indexOf('\n## How each angle is measured\n')).toBeGreaterThan(full.indexOf('\n## Measuring\n'))
    expect(full).not.toMatch(/\]\((?!https:\/\/)/)
    expect(full).toContain(`${G.BLOB}PLAN.md`)
    for (const want of [version, G.XRAY, 'What each button does']) expect(full).toContain(want)
  })

  it('8. the composer throws on a README section it does not know', () => {
    expect(() => G.llmsFullTxt({ ...input, readme: `${readme}\n## Something new\n\nText.\n` })).toThrow(/Something new/)
  })

  it("9. llms.txt's privacy fact has the README Privacy section's first sentence word for word", () => {
    const priv = G.readmeSections(readme).find((s) => s.heading === 'Privacy')!.body
    const first = priv.slice(0, priv.indexOf('.') + 1)
    expect(first.length).toBeGreaterThan(10)
    const fact = G.llmsTxt({ readme, version, date }).split('\n').find((l) => l.startsWith('- Privacy:'))
    expect(fact).toContain(first)
  })
})
