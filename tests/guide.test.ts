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
    html: Object.values(G.htmlBlocks(h, ex)).join('\n'),
    llms: G.llmsTxt({ readme, help: h, version, date, exists: ex }),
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

  // ---- what the app gives, and who made it (0.11.2). Written before the wording was put in. Three marks were then
  // rewritten on the design critic's points, before the build was judged: the page's description is plain words that
  // end with the caution (not the abbreviations); the note of what the app gives is the last of the start screen's
  // notes, so that the caution stays in view; the contact line says that issues are public. Do not weaken.

  const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
  const startScreen = () => /<section id="empty">([\s\S]*?)<\/section>/.exec(indexHtml)![1]

  it('10. what the app gives is one line, the same on the start screen, in the page description, the README and llms.txt', () => {
    const g = G.givesText(help, exists)
    expect(g.length).toBeGreaterThan(40)
    expect(g.length).toBeLessThan(200) // a line, not a paragraph
    expect(g.endsWith('.')).toBe(true)
    expect(G.getBlock(indexHtml, 'gives')).toContain(`>What it gives: ${esc(g)}</li>`)
    // the page's description: plain words for a search result, ending with the caution; its GAP sentence goes with Scores
    const d = G.metaDescription(help, exists)
    const meta = G.getBlock(indexHtml, 'meta')!
    expect(meta).toContain(`<meta name="description" content="${esc(d)}" />`)
    expect(meta).toContain(`<meta property="og:description" content="${esc(d)}" />`)
    expect(meta).toContain('<meta property="og:title" content="Spine Angles" />')
    expect(d).toMatch(/pelvic incidence/)
    expect(d).toMatch(/on a phone photo of a spine radiograph\./)
    expect(d.endsWith('Approximate; not a medical device.')).toBe(true)
    expect(d.length).toBeLessThanOrEqual(220)
    for (const sentence of help.describe ?? []) if (/GAP|score/i.test(sentence.text)) expect(sentence.needs, sentence.text).toBe('src/scores.ts')
    const dNoScores = G.metaDescription(help, (p) => p !== 'src/scores.ts' && exists(p))
    expect(dNoScores).not.toMatch(/GAP|score/i)
    expect(dNoScores.endsWith('Approximate; not a medical device.')).toBe(true)
    expect(G.getBlock(readme, 'about')).toContain(`**What it gives:** ${g}`)
    expect(G.llmsTxt({ readme, help, version, date, exists })).toContain(`\n- What it gives: ${g}\n`)
    expect(G.llmsFullTxt(input)).toContain(`\n- What it gives: ${g}\n`)
    // the README opens with the same first line as the page's description
    expect(readme.split('\n')[2].startsWith(G.TAGLINE)).toBe(true)
    // on the start screen it is the last of the notes: below the main button, and after the caution, which stays in view
    const start = startScreen()
    expect(start.indexOf('id="btn-open-big"')).toBeGreaterThan(0)
    expect(start.indexOf('id="btn-open-big"')).toBeLessThan(start.indexOf('id="note-gives"'))
    const notes = /<ul>([\s\S]*?)<\/ul>/.exec(start)![1]
    const lis = [...notes.matchAll(/<li[^>]*>/g)].map((m) => m[0])
    expect(lis.length).toBe(4)
    expect(lis[lis.length - 1]).toContain('id="note-gives"')
    expect(notes.indexOf('not for diagnostic use')).toBeLessThan(notes.indexOf('id="note-gives"'))
    // in the README it comes before the link to the app and before the caution, which is still there
    expect(readme.indexOf('**What it gives:**')).toBeLessThan(readme.indexOf('**Open it here:'))
    expect(readme).toContain('not a medical device')
  })

  it('11. every phrase of what the app gives is backed by the app, and it claims nothing the app lacks', () => {
    const g = G.givesText(help, exists)
    const d = G.metaDescription(help, exists)
    const keys = MEASURE_GROUPS.flatMap((x) => x.items).map((d) => d.key)
    const sag = read('src/sagittal.ts')
    const names = new Set(G.included(help, exists).buttons.map((b) => b.name))
    // a term in the line, and what must be in the app for it
    const backing: [RegExp, () => boolean, string][] = [
      [/\bPI\b/, () => keys.includes('PI'), 'PI'],
      [/\bPT\b/, () => keys.includes('PT'), 'PT'],
      [/\bSS\b/, () => keys.includes('SS'), 'SS'],
      [/\bLL\b/, () => keys.includes('LL'), 'LL'],
      [/PI−LL/, () => keys.includes('PI-LL'), 'PI−LL'],
      [/\bL1\b|L1PA/, () => keys.includes('L1PA'), 'L1 pelvic angle'],
      [/\bT4\b|T4PA/, () => keys.includes('T4PA'), 'T4 pelvic angle'],
      [/\bT1\b|TPA|T1PA/, () => keys.includes('TPA'), 'T1 pelvic angle'],
      [/global tilt/i, () => keys.includes('GT'), 'global tilt'],
      [/Cobb/, () => keys.some((k) => /Cobb/.test(k)), 'Cobb'],
      [/GAP/, () => exists('src/scores.ts') && /export function gapScore\b/.test(read('src/scores.ts')), 'the GAP score'],
      [/Schwab/, () => /Schwab \$\{schwabPT\(|Schwab \$\{schwabPILL\(/.test(sag) || /`Schwab /.test(sag), 'Schwab modifiers'],
      [/age-adjusted/, () => (sag.match(/age target ≈/g) ?? []).length >= 2, 'age-adjusted targets'],
      [/PSO/, () => names.has('PSO'), 'PSO'],
      [/cage/i, () => names.has('Cage'), 'Cage'],
    ]
    let found = 0
    for (const [term, there, what] of backing) {
      if (!term.test(g) && !term.test(d)) continue
      if (term.test(g)) found++
      expect(there(), what).toBe(true)
    }
    expect(found).toBeGreaterThanOrEqual(8)
    // every word that looks like a named measure or framework (capitals or a digit) is one of the terms above
    // ("SRS-Schwab" is the same backing as "Schwab": the critic's wording, which says whose modifiers they are)
    const known = /^(PI|PT|SS|LL|PI−LL|L1|T4|T1|L1PA|T4PA|TPA|T1PA|GAP|Schwab|SRS-Schwab|PSO|Cobb)$/
    for (const w of g.split(/[^A-Za-z0-9−-]+/).filter((x) => /[A-Z0-9]/.test(x))) expect(known.test(w), w).toBe(true)
    const plainStart = /^(Measure|Gives|Approximate)$/ // a sentence's first word
    for (const w of d.split(/[^A-Za-z0-9−-]+/).filter((x) => /[A-Z0-9]/.test(x))) expect(known.test(w) || plainStart.test(w), w).toBe(true)
    // the Schwab modifiers are named as the two the app gives, never as the whole classification
    if (/Schwab/.test(d)) expect(d).toMatch(/the SRS-Schwab PT and PI−LL modifiers/)
    expect((g + d).match(/Schwab/g)!.length).toBe((g + d).match(/SRS-Schwab (PT and PI−LL modifiers|modifiers and age-adjusted targets for PT and PI−LL)/g)!.length)
    expect(g).toMatch(/SRS-Schwab modifiers and age-adjusted targets for PT and PI−LL/)
    // nothing that needs a scale, no whole classification, no clinical claim
    for (const text of [g, d]) expect(text).not.toMatch(/SVA|\bmm\b|\bcm\b|length|classif|diagnos|validat|accura|automat|plan/i)
    // and the GAP phrase goes with its file
    for (const ph of help.gives ?? []) if (/GAP|score/i.test(ph.text)) expect(ph.needs, ph.text).toBe('src/scores.ts')
  })

  it('12. the maker is named once, shown on the start screen, in How to use, the README and llms.txt; the caution and the copyright stay', () => {
    const by = help.madeBy!
    expect(by.text).toBe('Made by Ifije Ohiorhenuan, MD, spine surgeon.')
    expect(by.contactLead).toBe('Questions or problems:')
    expect(by.contactLink).toBe('open an issue on GitHub')
    expect(by.contactNote).toBe('Issues are public: no patient pictures or details.')
    expect(G.ISSUES_URL).toBe('https://github.com/ifije/spine-angles/issues')
    expect(G.getBlock(indexHtml, 'made-by')).toContain(`>${by.text}</span>`)
    const helpBlock = G.getBlock(indexHtml, 'help')!
    expect(helpBlock).toContain(`>${by.text}</p>`)
    expect(helpBlock).toContain(`${by.contactLead} <a href="${G.ISSUES_URL}" target="_blank" rel="noopener">${by.contactLink}</a>. ${by.contactNote}</p>`)
    expect(G.getBlock(readme, 'about')).toContain(`${by.text} ${by.contactLead} [${by.contactLink}](${G.ISSUES_URL}). ${by.contactNote}\n`)
    const llms = G.llmsTxt({ readme, help, version, date, exists })
    expect(llms).toContain(`\n- ${by.text} ${by.contactLead} ${by.contactLink} (${G.ISSUES_URL}). ${by.contactNote}\n`)
    // the name is said once in each place, not scattered
    for (const [where, text] of [['README', readme], ['llms.txt', llms], ['the start screen', startScreen()]] as const) {
      expect(text.split('Ohiorhenuan').length - 1, where).toBe(1)
    }
    // on the start screen: under the first line, above the main button; the cautions are still there
    const start = startScreen()
    expect(start.indexOf('Quick angle measurements')).toBeLessThan(start.indexOf('id="made-by"'))
    expect(start.indexOf('id="made-by"')).toBeLessThan(start.indexOf('id="btn-open-big"'))
    expect(start).toContain('not for diagnostic use')
    expect(llms).toContain('Not a medical device')
    expect(readme).toMatch(/> Measurements made on a photograph are approximate\. This is a convenience tool, not a medical device/)
    // the copyright is the company's, as before; the maker's line claims no endorsement, employer or approval
    expect(readme).toContain('Copyright (C) 2026 Wolfray Applied Technologies, LLC.')
    expect(by.text).not.toMatch(/hospital|university|approved|endorsed|certified/i)
  })

  it("9. llms.txt's privacy fact has the README Privacy section's first sentence word for word", () => {
    const priv = G.readmeSections(readme).find((s) => s.heading === 'Privacy')!.body
    const first = priv.slice(0, priv.indexOf('.') + 1)
    expect(first.length).toBeGreaterThan(10)
    const fact = G.llmsTxt({ readme, version, date }).split('\n').find((l) => l.startsWith('- Privacy:'))
    expect(fact).toContain(first)
  })
})
