// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Wolfray Applied Technologies, LLC

// Scores worked out from the sagittal measurements: the Schwab modifiers for PT and PI−LL (Schwab et al., Spine
// 2012;37:1077-82) and the GAP score (Yilgor et al., J Bone Joint Surg Am 2017;99:1661-72). No DOM here.
//
// A value is put in its category as it is displayed: degrees to one decimal, percents to whole numbers. The published
// tables are printed that way, so every displayed value falls in exactly one band, and the screen never shows one value
// under two labels.

import type { Result } from './sagittal'

/** -0 reads as 0. */
const noNegZero = (v: number) => (v === 0 ? 0 : v)
/** Degrees as displayed (one decimal). */
export const shownDeg = (v: number): number => noNegZero(Number(v.toFixed(1)))
/** A percent as displayed (whole). */
export const shownPct = (v: number): number => noNegZero(Number(v.toFixed(0)))

const MINUS = '−'
const EN_DASH = '–'
/** Degrees as displayed, with a true minus sign on screen and a plain one for the clipboard. */
const degText = (v: number, ascii = false) => `${v < 0 ? (ascii ? '-' : MINUS) : ''}${Math.abs(v).toFixed(1)}°`

/** An age the scores can use: 18 to 110. Anything else (a number still being typed, say) is no age. */
export function validAge(v: number | null | undefined): number | undefined {
  return typeof v === 'number' && Number.isFinite(v) && v >= 18 && v <= 110 ? v : undefined
}

// ---------------------------------------------------------------- Schwab modifiers

export type Modifier = '0' | '+' | '++'

/** Schwab's PT modifier: below 20° "0", 20° to 30° "+", above 30° "++". */
export function schwabPT(pt: number): Modifier {
  const v = shownDeg(pt)
  return v < 20 ? '0' : v <= 30 ? '+' : '++'
}

/** Schwab's PI−LL modifier: below 10° "0", 10° to 20° "+", above 20° "++". */
export function schwabPILL(mismatch: number): Modifier {
  const v = shownDeg(mismatch)
  return v < 10 ? '0' : v <= 20 ? '+' : '++'
}

/** "PI−LL ++ · PT +", whichever of the two are measured, or null for neither. */
export function schwabText(results: Result[], ascii = false): string | null {
  const parts: string[] = []
  const mm = results.find((r) => r.key === 'PI-LL')
  const pt = results.find((r) => r.key === 'PT')
  if (mm) parts.push(`PI${ascii ? '-' : MINUS}LL ${schwabPILL(mm.value)}`)
  if (pt) parts.push(`PT ${schwabPT(pt.value)}`)
  return parts.length ? parts.join(' · ') : null
}

// ---------------------------------------------------------------- GAP score

export type GapPartId = 'RPV' | 'RLL' | 'LDI' | 'RSA' | 'Age'

export interface GapPart {
  id: GapPartId
  /** "Pelvic version", "Lumbar lordosis" … */
  name: string
  /** The value as displayed, or null when the part is open. */
  value: number | null
  unit: '°' | '%' | ''
  /** What the value is compared with, as displayed ("SS" 34.4), where there is one. */
  ideal: { label: string; value: number } | null
  /** "aligned", "severe retroversion" … ('' when open). */
  category: string
  /** The band the value falls in, in words ("−7° to 5°") ('' when open, and for the age). */
  band: string
  /** Its points; an open part runs from min to max. */
  min: number
  max: number
  /** Why it is open, or null when it is worked out. */
  reason: string | null
}

export interface Gap {
  /** RPV, RLL, LDI, RSA and Age, in that order. */
  parts: GapPart[]
  /** The total, 0 to 13; a range while any part is open. */
  min: number
  max: number
}

/** The measurements GAP is made from (degrees, unrounded). */
export interface GapInput {
  PI?: number
  SS?: number
  LL?: number
  L4S1?: number
  GT?: number
}

export interface GapOptions {
  /** A what-if plan, in which the pelvis does not move: the pelvic part is left open. */
  pelvisHeld?: boolean
}

interface Band {
  /** Whether a displayed value falls in it (bands are tried in order). */
  test: (v: number) => boolean
  points: number
  category: string
  band: string
}

const RPV_BANDS: Band[] = [
  { test: (v) => v < -15, points: 3, category: 'severe retroversion', band: `below ${MINUS}15°` },
  { test: (v) => v < -7, points: 2, category: 'moderate retroversion', band: `${MINUS}15° to ${MINUS}7.1°` },
  { test: (v) => v <= 5, points: 0, category: 'aligned', band: `${MINUS}7° to 5°` },
  { test: () => true, points: 1, category: 'anteversion', band: 'above 5°' },
]
const RLL_BANDS: Band[] = [
  { test: (v) => v < -25, points: 3, category: 'severe hypolordosis', band: `below ${MINUS}25°` },
  { test: (v) => v < -14, points: 2, category: 'moderate hypolordosis', band: `${MINUS}25° to ${MINUS}14.1°` },
  { test: (v) => v <= 11, points: 0, category: 'aligned', band: `${MINUS}14° to 11°` },
  { test: () => true, points: 3, category: 'hyperlordosis', band: 'above 11°' },
]
const LDI_BANDS: Band[] = [
  { test: (v) => v < 40, points: 2, category: 'severe hypolordotic maldistribution', band: 'below 40%' },
  { test: (v) => v < 50, points: 1, category: 'moderate hypolordotic maldistribution', band: '40% to 49%' },
  { test: (v) => v <= 80, points: 0, category: 'aligned', band: '50% to 80%' },
  { test: () => true, points: 3, category: 'hyperlordotic maldistribution', band: 'above 80%' },
]
const RSA_BANDS: Band[] = [
  { test: (v) => v > 18, points: 3, category: 'severe positive malalignment', band: 'above 18°' },
  { test: (v) => v > 10, points: 1, category: 'moderate positive malalignment', band: '10.1° to 18°' },
  { test: (v) => v >= -7, points: 0, category: 'aligned', band: `${MINUS}7° to 10°` },
  { test: () => true, points: 1, category: 'negative malalignment', band: `below ${MINUS}7°` },
]

const NAMES: Record<GapPartId, string> = {
  RPV: 'Pelvic version', RLL: 'Lumbar lordosis', LDI: 'Lordosis distribution', RSA: 'Global alignment', Age: 'Age',
}

export const GAP_REASONS = {
  RSA: 'needs global tilt (C7 body, on a whole-spine film)',
  Age: 'needs age',
  LDI: 'no lordosis to share out',
  RPV: 'pelvis held still in the plan',
} as const

function banded(id: GapPartId, value: number, unit: '°' | '%', bands: Band[], ideal: GapPart['ideal']): GapPart {
  const b = bands.find((x) => x.test(value))!
  return { id, name: NAMES[id], value, unit, ideal, category: b.category, band: b.band, min: b.points, max: b.points, reason: null }
}

function open(id: GapPartId, unit: GapPart['unit'], max: number, reason: string): GapPart {
  return { id, name: NAMES[id], value: null, unit, ideal: null, category: '', band: '', min: 0, max, reason }
}

/**
 * The GAP score (Yilgor et al. 2017) from PI, SS, LL (L1–S1), L4–S1 lordosis and global tilt, and the age; null without
 * PI, SS, LL and L4–S1. Without global tilt or a valid age, those parts are open and the total is a range.
 */
export function gapScore(m: GapInput, age?: number, opts: GapOptions = {}): Gap | null {
  const { PI, SS, LL, L4S1, GT } = m
  if (PI === undefined || SS === undefined || LL === undefined || L4S1 === undefined) return null
  const parts: GapPart[] = []

  // Relative pelvic version: SS against the ideal for this PI.
  let rpv = banded('RPV', shownDeg(SS - (0.59 * PI + 9)), '°', RPV_BANDS, { label: 'SS', value: shownDeg(0.59 * PI + 9) })
  // In a plan the pelvis stays where it is, so how it would settle is not known: from 0 to the points it has now.
  if (opts.pelvisHeld && rpv.max > 0) rpv = open('RPV', '°', rpv.max, GAP_REASONS.RPV)
  parts.push(rpv)

  // Relative lumbar lordosis: LL against the ideal for this PI.
  parts.push(banded('RLL', shownDeg(LL - (0.62 * PI + 29)), '°', RLL_BANDS, { label: 'LL', value: shownDeg(0.62 * PI + 29) }))

  // Lordosis distribution index: the share of L1–S1 lordosis that lies at L4–S1.
  parts.push(LL > 0
    ? banded('LDI', shownPct((L4S1 / LL) * 100), '%', LDI_BANDS, null)
    : open('LDI', '%', 3, GAP_REASONS.LDI))

  // Relative spinopelvic alignment: global tilt against the ideal for this PI.
  parts.push(GT !== undefined
    ? banded('RSA', shownDeg(GT - (0.48 * PI - 15)), '°', RSA_BANDS, { label: 'global tilt', value: shownDeg(0.48 * PI - 15) })
    : open('RSA', '°', 3, GAP_REASONS.RSA))

  const a = validAge(age)
  parts.push(a !== undefined
    ? { id: 'Age', name: NAMES.Age, value: a, unit: '', ideal: null, category: a >= 60 ? '60 or over' : 'under 60', band: '',
        min: a >= 60 ? 1 : 0, max: a >= 60 ? 1 : 0, reason: null }
    : open('Age', '', 1, GAP_REASONS.Age))

  return { parts, min: parts.reduce((s, p) => s + p.min, 0), max: parts.reduce((s, p) => s + p.max, 0) }
}

/** The GAP score from the app's results (their PI, SS, LL, L4S1 and GT) and the age. */
export function gapFromResults(results: Result[], age?: number, opts: GapOptions = {}): Gap | null {
  const of = (key: string) => results.find((r) => r.plane === 'sagittal' && r.key === key)?.value
  return gapScore({ PI: of('PI'), SS: of('SS'), LL: of('LL'), L4S1: of('L4S1'), GT: of('GT') }, age, opts)
}

/** What GAP still needs, in words, when it cannot be worked out ("needs L1 and L4 endplates"). */
export function gapMissing(results: Result[]): string {
  const has = (key: string) => results.some((r) => r.plane === 'sagittal' && r.key === key)
  if (!has('PI') || !has('SS')) return 'needs the pelvis'
  const need = [!has('LL') && 'L1', !has('L4S1') && 'L4'].filter(Boolean)
  if (!need.length) return ''
  return need.length === 2 ? 'needs L1 and L4 endplates' : `needs ${need[0]} endplate`
}

// ---------------------------------------------------------------- GAP in words

const WORDS = ['proportioned', 'moderately disproportioned', 'severely disproportioned']
const LEAD = ['proportioned', 'moderately', 'severely']
const SHORT = ['proportioned', 'moderate', 'severe']
/** 0-2 proportioned, 3-6 moderately, 7 or more severely disproportioned. */
const tier = (n: number) => (n <= 2 ? 0 : n <= 6 ? 1 : 2)

/** "moderately disproportioned", or for a range "moderately to severely disproportioned". */
export function gapWords(r: { min: number; max: number }): string {
  const a = tier(r.min)
  const b = tier(r.max)
  return a === b ? WORDS[a] : `${LEAD[a]} to ${WORDS[b]}`
}

/** For the plan's row: "moderate", "proportioned to moderate" … */
export function gapShortWords(r: { min: number; max: number }): string {
  const a = tier(r.min)
  const b = tier(r.max)
  return a === b ? SHORT[a] : `${SHORT[a]} to ${SHORT[b]}`
}

/** "7", or for a range "6–10" on screen and "6 to 10" for the clipboard (a spreadsheet reads "6-10" as a date). */
export function scoreText(r: { min: number; max: number }, ascii = false): string {
  return r.min === r.max ? `${r.min}` : `${r.min}${ascii ? ' to ' : EN_DASH}${r.max}`
}

/** A part's value as displayed: "−7.0°", "106%", "over 200%", the age; "–" when open. */
export function partValueText(p: GapPart, ascii = false): string {
  if (p.value === null) return EN_DASH
  if (p.unit === '%') return p.value > 200 ? 'over 200%' : p.value < 0 ? 'under 0%' : `${p.value}%`
  if (p.unit === '°') return degText(p.value, ascii)
  return `${p.value}`
}

/** Under a part's name: its category and band, then the ideal ("aligned, −7° to 5° · ideal SS 34.4°"); or why it is open. */
export function partNote(p: GapPart): string {
  if (p.reason !== null) return p.reason
  const words = [p.category, p.band].filter(Boolean).join(', ')
  return p.ideal ? `${words} · ideal ${p.ideal.label} ${degText(p.ideal.value)}` : words
}

/** "RPV 0 · RLL 3 · LDI 3 · RSA 0–3 · Age 0–1" */
export function gapPointsLine(g: Gap): string {
  return g.parts.map((p) => `${p.id} ${scoreText(p)}`).join(' · ')
}

/** The clipboard's note for a GAP score: its category, then each part's value and points, or why it is open and its range. */
export function gapClipNote(g: Gap): string {
  const pts = (p: GapPart) => `${scoreText(p, true)} point${p.min === p.max && p.min === 1 ? '' : 's'}`
  const parts = g.parts.map((p) => `${p.id} ${p.reason ?? partValueText(p, true)}, ${pts(p)}`)
  return `${gapWords(g)}. ${parts.join('; ')}`
}
