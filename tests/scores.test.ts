// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Wolfray Applied Technologies, LLC

// The expected answers here were fixed before the code was written (the GAP tables of Yilgor et al. 2017, the Schwab
// modifiers of Schwab et al. 2012). Do not change an answer to make a test pass.

import { describe, it, expect } from 'vitest'
import { Features, compute } from '../src/sagittal'
import {
  gapScore, gapFromResults, gapWords, gapShortWords, scoreText, partValueText, partNote, gapPointsLine, gapClipNote,
  schwabPT, schwabPILL, validAge, GapInput, Gap, GapPart,
} from '../src/scores'

const part = (g: Gap | null, id: GapPart['id']) => g!.parts.find((p) => p.id === id)!
/** A part's points when it is worked out. */
const points = (g: Gap | null, id: GapPart['id']) => {
  const p = part(g, id)
  expect(p.reason).toBeNull()
  expect(p.min).toBe(p.max)
  return p.min
}
const PI50: GapInput = { PI: 50, SS: 38.5, LL: 60, L4S1: 39, GT: 9 }

describe('GAP score', () => {
  it('1. scores a published-style case at 10, severely disproportioned', () => {
    const g = gapScore({ PI: 43.0, SS: 27.4, LL: 15.6, L4S1: 16.6, GT: 32.1 }, 70)
    const rpv = part(g, 'RPV')
    expect(rpv.value).toBe(-7.0)
    expect(rpv.category).toBe('aligned')
    expect(points(g, 'RPV')).toBe(0)
    const rll = part(g, 'RLL')
    expect(rll.value).toBe(-40.1)
    expect(rll.category).toBe('severe hypolordosis')
    expect(points(g, 'RLL')).toBe(3)
    const ldi = part(g, 'LDI')
    expect(ldi.value).toBe(106)
    expect(ldi.category).toBe('hyperlordotic maldistribution')
    expect(points(g, 'LDI')).toBe(3)
    const rsa = part(g, 'RSA')
    expect(rsa.value).toBe(26.5)
    expect(rsa.category).toBe('severe positive malalignment')
    expect(points(g, 'RSA')).toBe(3)
    expect(points(g, 'Age')).toBe(1)
    expect(g!.min).toBe(10)
    expect(g!.max).toBe(10)
    expect(gapWords(g!)).toBe('severely disproportioned')
  })

  it('2. gives a range without global tilt and age', () => {
    const g = gapScore({ PI: 43.0, SS: 27.4, LL: 15.6, L4S1: 16.6 }, undefined)
    expect([g!.min, g!.max]).toEqual([6, 10])
    expect(gapWords(g!)).toBe('moderately to severely disproportioned')
    const rsa = part(g, 'RSA')
    expect([rsa.min, rsa.max]).toEqual([0, 3])
    expect(rsa.reason).toBe('needs global tilt (C7 body, on a whole-spine film)')
    const age = part(g, 'Age')
    expect([age.min, age.max]).toEqual([0, 1])
    expect(age.reason).toBe('needs age')
  })

  it('3. scores an aligned spine 0, proportioned', () => {
    const g = gapScore(PI50, 40)
    for (const id of ['RPV', 'RLL', 'LDI', 'RSA', 'Age'] as const) expect(points(g, id)).toBe(0)
    expect([g!.min, g!.max]).toEqual([0, 0])
    expect(gapWords(g!)).toBe('proportioned')
  })

  describe('4. either side of every cut-off (PI 50: ideal SS 38.5, LL 60, global tilt 9)', () => {
    it('RPV', () => {
      for (const [ss, p] of [[23.4, 3], [23.5, 2], [31.4, 2], [31.5, 0], [43.5, 0], [43.6, 1]]) {
        expect(points(gapScore({ ...PI50, SS: ss }, 40), 'RPV'), `SS ${ss}`).toBe(p)
      }
    })
    it('RLL', () => {
      for (const [ll, p] of [[34.9, 3], [35, 2], [45.9, 2], [46, 0], [71, 0], [71.1, 3]]) {
        expect(points(gapScore({ ...PI50, LL: ll }, 40), 'RLL'), `LL ${ll}`).toBe(p)
      }
    })
    it('LDI', () => {
      for (const [l4s1, p] of [[19.7, 2], [20, 1], [24.7, 1], [24.8, 0], [40, 0], [40.3, 3]]) {
        expect(points(gapScore({ ...PI50, LL: 50, L4S1: l4s1 }, 40), 'LDI'), `L4S1 ${l4s1}`).toBe(p)
      }
    })
    it('RSA', () => {
      for (const [gt, p] of [[27.1, 3], [27, 1], [19.1, 1], [19, 0], [2, 0], [1.9, 1]]) {
        expect(points(gapScore({ ...PI50, GT: gt }, 40), 'RSA'), `GT ${gt}`).toBe(p)
      }
    })
    it('Age', () => {
      expect(points(gapScore(PI50, 59), 'Age')).toBe(0)
      expect(points(gapScore(PI50, 60), 'Age')).toBe(1)
    })
    it('totals', () => {
      expect(gapWords({ min: 2, max: 2 })).toBe('proportioned')
      expect(gapWords({ min: 3, max: 3 })).toBe('moderately disproportioned')
      expect(gapWords({ min: 6, max: 6 })).toBe('moderately disproportioned')
      expect(gapWords({ min: 7, max: 7 })).toBe('severely disproportioned')
    })
  })

  it('5. leaves the distribution open when there is no lordosis', () => {
    const g = gapScore({ PI: 50, SS: 38.5, LL: -5, L4S1: 10, GT: 9 }, 40)
    expect(points(g, 'RLL')).toBe(3)
    const ldi = part(g, 'LDI')
    expect([ldi.min, ldi.max]).toEqual([0, 3])
    expect(ldi.reason).toBe('no lordosis to share out')
    expect(partValueText(ldi)).toBe('–')
  })

  it('6. scores a tiny lordosis by the formula and shows "over 200%"', () => {
    const g = gapScore({ PI: 50, SS: 38.5, LL: 2, L4S1: 20, GT: 9 }, 40)
    expect(points(g, 'LDI')).toBe(3)
    expect(partValueText(part(g, 'LDI'))).toBe('over 200%')
  })

  it('7. is null without PI, SS, LL or L4-S1', () => {
    for (const k of ['PI', 'SS', 'LL', 'L4S1'] as const) {
      const m = { ...PI50 }
      delete m[k]
      expect(gapScore(m, 40), k).toBeNull()
    }
  })

  it('8. leaves the pelvic part open in a plan, from 0 to its points now', () => {
    const two = gapScore({ ...PI50, SS: 31.4 }, 40, { pelvisHeld: true })
    const rpv = part(two, 'RPV')
    expect([rpv.min, rpv.max]).toEqual([0, 2])
    expect(rpv.reason).toBe('pelvis held still in the plan')
    const zero = gapScore(PI50, 40, { pelvisHeld: true })
    expect(points(zero, 'RPV')).toBe(0)
  })

  it('reads the app\'s results, and words each part for the screen and the clipboard', () => {
    const results = [
      ['PI', 43.0], ['SS', 27.4], ['LL', 15.6], ['L4S1', 16.6], ['GT', 32.1],
    ].map(([key, value]) => ({ plane: 'sagittal' as const, key: key as string, label: key as string, value: value as number, unit: '°' as const }))
    const g = gapFromResults(results, 70)
    expect([g!.min, g!.max]).toEqual([10, 10])
    expect(partValueText(part(g, 'RPV'))).toBe('−7.0°')
    expect(partNote(part(g, 'RPV'))).toBe('aligned, −7° to 5° · ideal SS 34.4°')
    expect(gapPointsLine(g!)).toBe('RPV 0 · RLL 3 · LDI 3 · RSA 3 · Age 1')
    const open = gapFromResults(results.filter((r) => r.key !== 'GT'), undefined)
    expect(gapPointsLine(open!)).toBe('RPV 0 · RLL 3 · LDI 3 · RSA 0–3 · Age 0–1')
    const note = gapClipNote(open!)
    expect(note).toContain('RPV -7.0°, 0 points')
    expect(note).toContain('RSA needs global tilt (C7 body, on a whole-spine film), 0 to 3 points')
    expect(note).not.toContain('−')
  })
})

describe('Schwab modifiers', () => {
  it('9. PT and PI-LL, on the value as displayed', () => {
    expect(schwabPT(19.9)).toBe('0')
    expect(schwabPT(19.96)).toBe('+')
    expect(schwabPT(20)).toBe('+')
    expect(schwabPT(30)).toBe('+')
    expect(schwabPT(30.1)).toBe('++')
    expect(schwabPILL(-12)).toBe('0')
    expect(schwabPILL(9.9)).toBe('0')
    expect(schwabPILL(10)).toBe('+')
    expect(schwabPILL(20)).toBe('+')
    expect(schwabPILL(20.1)).toBe('++')
  })
})

describe('age', () => {
  it('10. takes 18 to 110 only', () => {
    for (const v of [6, 17, 111, NaN, undefined]) expect(validAge(v), String(v)).toBeUndefined()
    for (const v of [18, 65, 110]) expect(validAge(v)).toBe(v)
  })
})

describe('words', () => {
  it('11. score text', () => {
    expect(scoreText({ min: 7, max: 7 })).toBe('7')
    expect(scoreText({ min: 6, max: 10 })).toBe('6–10')
    expect(scoreText({ min: 6, max: 10 }, true)).toBe('6 to 10')
  })

  it('12. range words', () => {
    expect(gapWords({ min: 0, max: 2 })).toBe('proportioned')
    expect(gapWords({ min: 2, max: 4 })).toBe('proportioned to moderately disproportioned')
    expect(gapWords({ min: 6, max: 10 })).toBe('moderately to severely disproportioned')
    expect(gapWords({ min: 2, max: 7 })).toBe('proportioned to severely disproportioned')
    expect(gapShortWords({ min: 2, max: 7 })).toBe('proportioned to severe')
    expect(gapShortWords({ min: 3, max: 5 })).toBe('moderate')
  })
})

describe('13. compute()\'s notes read as before', () => {
  // Strings recorded from compute() before the scores were added (version 0.9.0).
  const P = (x: number, y: number) => ({ x, y })
  const film = (hx: number): Features => ({
    fh1: [P(hx, 1120), P(hx + 40, 1120)],
    s1: [P(560, 1000), P(440, 960)], l4: [P(560, 880), P(450, 880)], l1: [P(520, 700), P(420, 720)], l1c: [P(470, 680)],
    c7c: [P(450, 200)],
  })
  const notes = (f: Features, age?: number) =>
    Object.fromEntries(compute(f, { age }).results.filter((r) => ['PT', 'PI-LL', 'LDI', 'L1PA'].includes(r.key)).map((r) => [r.key, r.note]))

  it('Schwab 0, with and without the age', () => {
    expect(notes(film(520))).toEqual({
      PT: 'Schwab 0', 'PI-LL': 'Schwab 0', LDI: 'typical 50–80%', L1PA: 'expected ≈ -8° (0.5 × PI − 21)',
    })
    expect(notes(film(520), 65)).toEqual({
      PT: 'Schwab 0 · age target ≈ 23°', 'PI-LL': 'Schwab 0 · age target ≈ 8°', LDI: 'typical 50–80%',
      L1PA: 'expected ≈ -8° (0.5 × PI − 21)',
    })
  })

  it('Schwab + and ++', () => {
    expect(notes(film(570), 70)).toEqual({
      PT: 'Schwab + · age target ≈ 25°', 'PI-LL': 'Schwab + · age target ≈ 11°', LDI: 'typical 50–80%',
      L1PA: 'expected ≈ 2° (0.5 × PI − 21)',
    })
    expect(notes(film(600), 70)).toEqual({
      PT: 'Schwab ++ · age target ≈ 25°', 'PI-LL': 'Schwab ++ · age target ≈ 11°', LDI: 'typical 50–80%',
      L1PA: 'expected ≈ 6° (0.5 × PI − 21)',
    })
  })

  it('takes no age outside 18 to 110', () => {
    expect(notes(film(520), 6).PT).toBe('Schwab 0')
    expect(notes(film(520), 111).PT).toBe('Schwab 0')
  })
})
