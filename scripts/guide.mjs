// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Wolfray Applied Technologies, LLC

// The guide, composed from one source (src/help.json) and the README: the README's generated blocks, the help page's
// HTML (a generated block in index.html), llms.txt and llms-full.txt. Pure functions, no file access: the command
// (scripts/make_guide.mjs), the tests and the app (Copy the guide) all call these with what they have read.
//
// `exists(path)` says whether a help item's `needs` file is in the repository; an item whose file is not is left out of
// every output, so that taking a feature out of the app takes its help with it.

export const SITE = 'https://ifije.github.io/spine-angles/'
export const REPO = 'https://github.com/ifije/spine-angles'
/** Where a file of the repository is read on GitHub. */
export const BLOB = `${REPO}/blob/main/`
export const README_URL = `${BLOB}README.md`
export const LLMS_URL = `${SITE}llms.txt`
export const LLMS_FULL_URL = `${SITE}llms-full.txt`
export const XRAY = 'Never ask for the X-ray or a screenshot of it: this guide is enough.'

/**
 * The README's sections by heading, in the order llms-full.txt gives them. 'preface': a generated section, already in
 * the preface from src/help.json. A heading not listed here makes the composer throw, so none is dropped silently.
 */
const SECTIONS = [
  ['Quick start', 'preface'],
  ['When something is not there', 'preface'],
  // what a user reads
  ['Put it on your iPhone', 1],
  ['Privacy', 2],
  ['Taking a good photo', 3],
  ['Measuring', 4],
  ['For AI assistants', 5],
  // how it is worked out
  ['How each angle is measured', 6],
  ['Reference values and scores', 7],
  // the same section's name without the Scores block
  ['Reference values', 7],
  // credits and terms
  ['Acknowledgements', 8],
  ['Licence', 9],
  // for people working on the app
  ['For developers', 10],
  ['Contributing', 11],
]

// ---------------------------------------------------------------- the help items

/** Every `needs` path named in the help (for the build, which tells the app which of them exist). */
export function needsOf(help) {
  return [...new Set([...help.quickStart, ...help.buttons, ...help.notThere].map((i) => i.needs).filter(Boolean))]
}

/** The help with the items whose `needs` file is missing left out. */
export function included(help, exists) {
  const keep = (i) => !i.needs || exists(i.needs)
  return { quickStart: help.quickStart.filter(keep), buttons: help.buttons.filter(keep), notThere: help.notThere.filter(keep) }
}

const BARS = [['top', 'Top bar'], ['bottom', 'Bottom bar']]

// ---------------------------------------------------------------- Markdown

export function quickStartMd(help, exists) {
  return included(help, exists).quickStart.map((s, i) => `${i + 1}. **${s.title}** ${s.text}`).join('\n')
}

export function buttonsMd(help, exists, level = '###') {
  const h = included(help, exists)
  return BARS.map(([bar, title]) => {
    const items = h.buttons.filter((b) => b.bar === bar).map((b) => `- **${b.name}**: ${b.text}`)
    return `${level} ${title}\n\n${items.join('\n')}`
  }).join('\n\n')
}

export function notThereMd(help, exists) {
  return included(help, exists).notThere.map((s) => `- **${s.title}** ${s.text}`).join('\n')
}

/** The README's generated blocks, by name: each a whole section with its heading. */
export function readmeBlocks(help, exists) {
  return {
    'quick-start': `## Quick start\n\n${quickStartMd(help, exists)}\n`,
    'not-there': `## When something is not there\n\n${notThereMd(help, exists)}\n`,
  }
}

// ---------------------------------------------------------------- the help page (HTML)

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
/** A help text as HTML: escaped, with **bold** names in <b>. */
const inline = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')

/** The help page's content: index.html's generated block inside #help-body. Indented to sit where it is in the file. */
export function helpHtml(help, exists, indent = '            ') {
  const h = included(help, exists)
  const out = []
  const put = (depth, line) => out.push(indent + '  '.repeat(depth) + line)
  put(0, '<h3>Quick start</h3>')
  put(0, '<ol class="help-steps">')
  for (const s of h.quickStart) put(1, `<li><b>${esc(s.title)}</b> ${inline(s.text)}</li>`)
  put(0, '</ol>')
  put(0, '<h3>What each button does</h3>')
  for (const [bar, title] of BARS) {
    put(0, `<h4>${title}</h4>`)
    put(0, '<ul class="help-buttons">')
    for (const b of h.buttons.filter((x) => x.bar === bar)) put(1, `<li><b>${esc(b.name)}</b>: ${inline(b.text)}</li>`)
    put(0, '</ul>')
  }
  put(0, '<h3>When something is not there</h3>')
  put(0, '<ul class="help-list">')
  for (const s of h.notThere) put(1, `<li><b>${esc(s.title)}</b> ${inline(s.text)}</li>`)
  put(0, '</ul>')
  put(0, '<div class="help-foot">')
  put(1, '<h3>Version</h3>')
  put(1, '<p id="help-version"></p>')
  put(1, `<p><a href="${README_URL}" target="_blank" rel="noopener">Full guide</a></p>`)
  put(1, '<div class="help-ai">')
  put(2, '<p>Using an AI assistant? Give it the guide, not the X-ray.</p>')
  put(2, '<button id="btn-copy-guide" type="button">Copy the guide</button>')
  put(2, `<p class="help-addr">${LLMS_FULL_URL}</p>`)
  put(1, '</div>')
  put(0, '</div>')
  return out.join('\n') + '\n'
}

/** index.html's generated blocks, by name. */
export function htmlBlocks(help, exists) {
  return { help: helpHtml(help, exists) }
}

// ---------------------------------------------------------------- generated blocks in a file

const MARK = 'made from src/help.json by scripts/make_guide.mjs --write. Do not edit by hand.'
const blockRe = (name) =>
  new RegExp(`(<!-- generated:${name} begin[^\\n]*-->\\n)([\\s\\S]*?)([ \\t]*<!-- generated:${name} end -->)`)

/** The begin and end lines of a generated block (indented to sit in its file). */
export function markers(name, indent = '') {
  return [`${indent}<!-- generated:${name} begin: ${MARK} -->`, `${indent}<!-- generated:${name} end -->`]
}

/** A generated block's content as it is in the text, or null if its markers are not there. */
export function getBlock(text, name) {
  const m = blockRe(name).exec(text)
  return m ? m[2] : null
}

/** The text with a generated block's content replaced; throws if its markers are not there. */
export function setBlock(text, name, content) {
  if (getBlock(text, name) === null) throw new Error(`no generated block "${name}" (its begin and end markers are missing)`)
  return text.replace(blockRe(name), (_, a, _old, b) => a + content + b)
}

/** The names of the blocks whose content is not what it should be (or that are missing). */
export function staleBlocks(text, blocks) {
  return Object.entries(blocks).filter(([name, want]) => getBlock(text, name) !== want).map(([name]) => name)
}

// ---------------------------------------------------------------- the README, by section

const isMarker = (line) => /^\s*<!-- generated:[\w-]+ (begin|end)\b.*-->\s*$/.test(line)

/** The README cut at its `##` headings (not inside code): the text before the first, then each section. */
export function readmeSections(readme) {
  const lines = readme.replace(/\r\n/g, '\n').split('\n').filter((l) => !isMarker(l))
  const sections = []
  let cur = { heading: null, lines: [] }
  let fence = false
  for (const line of lines) {
    if (/^\s*(```|~~~)/.test(line)) fence = !fence
    const m = !fence && /^## (.+?)\s*$/.exec(line)
    if (m) {
      sections.push(cur)
      cur = { heading: m[1], lines: [] }
    } else cur.lines.push(line)
  }
  sections.push(cur)
  return sections.map((s) => ({ heading: s.heading, body: s.lines.join('\n').trim() }))
}

/** The Privacy section's first two sentences, word for word. */
export function privacyLead(readme) {
  const s = readmeSections(readme).find((x) => x.heading === 'Privacy')
  if (!s) throw new Error('the README has no "## Privacy" section')
  const para = s.body.split(/\n\s*\n/)[0].replace(/\s+/g, ' ')
  return para.split(/(?<=\.)\s+/).slice(0, 2).join(' ')
}

/** Relative Markdown links made absolute: to the file on GitHub. */
export function absoluteLinks(md) {
  return md.replace(/\]\((?!https?:\/\/|mailto:)([^)\s]+)\)/g, (_, to) => `](${to.startsWith('#') ? README_URL + to : BLOB + to.replace(/^\.\//, '')})`)
}

// ---------------------------------------------------------------- llms.txt and llms-full.txt

function summary(version, date) {
  return `> Spine Angles is a phone web app for quick angle measurements on a photo of a spine radiograph. Version ${version}, built ${date}. It runs at ${SITE}`
}

/** The facts both files give after the summary. */
export function facts(readme) {
  return [
    'What it is: a web app for the phone (no account, nothing from an app store) that measures spinal and spinopelvic angles on a photo of a radiograph on a screen, or on a screenshot. It is for clinicians who can check every landmark themselves.',
    'A convenience tool. Not a medical device, not validated, not cleared or approved by any regulator, and not for diagnostic use.',
    `Privacy: ${privacyLead(readme)}`,
    'Angles only: a photo has no scale, so it gives no lengths (no SVA). It does not open DICOM files, and it keeps no photo or measurement once it is closed.',
    `For an AI assistant helping someone use it: say where things are in the app and what a number is. Do not turn a patient's values into advice. ${XRAY}`,
  ]
}

function head({ readme, version, date }) {
  return `# Spine Angles\n\n${summary(version, date)}\n\n${facts(readme).map((f) => `- ${f}`).join('\n')}\n`
}

/** llms.txt (https://llmstxt.org/): the title, a summary, the facts, then lists of links only. */
export function llmsTxt({ readme, version, date }) {
  return `${head({ readme, version, date })}
## Guide

- [The whole guide](${LLMS_FULL_URL}): the summary, the quick start, every button, every measurement and how it is worked out, in one plain-text file
- [README on GitHub](${README_URL}): the same guide as a web page

## Optional

- [Source code](${REPO}): the app's repository
- [Licence](${BLOB}LICENSE): GNU General Public License, version 3
`
}

/** llms-full.txt's first part, made from src/help.json: the summary, the facts, the quick start, the buttons, what to do
 *  when something is not there. */
export function llmsFullPreface({ readme, help, version, date, exists }) {
  return `${head({ readme, version, date })}
## Quick start

${quickStartMd(help, exists)}

## What each button does

${buttonsMd(help, exists)}

## When something is not there

${notThereMd(help, exists)}
`
}

/** llms-full.txt: the preface, then the README's sections in a fixed order, its relative links made absolute. */
export function llmsFullTxt({ readme, help, version, date, exists }) {
  const order = new Map(SECTIONS)
  const picked = []
  for (const s of readmeSections(readme)) {
    if (s.heading === null) continue // the opening lines: the preface's summary says the same
    if (!order.has(s.heading)) throw new Error(`the README has a section the guide does not know: "## ${s.heading}" (add it to SECTIONS in scripts/guide.mjs)`)
    const at = order.get(s.heading)
    if (at !== 'preface') picked.push({ at, text: `## ${s.heading}\n\n${s.body}\n` })
  }
  picked.sort((a, b) => a.at - b.at)
  return absoluteLinks([llmsFullPreface({ readme, help, version, date, exists }), ...picked.map((p) => p.text)].join('\n'))
}
