// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Wolfray Applied Technologies, LLC

import { describe, expect, it } from 'vitest'
import { enhanceStrip, stripBox, stripWidthFrom, BODIES } from '../src/enhance'

// A made-up photo: a dim gradient, with faint horizontal stripes (vertebrae and discs) in a vertical band down the middle.
function photo(w: number, h: number) {
  const rgba = new Uint8ClampedArray(w * h * 4)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let v = 90 + (60 * y) / h
      if (Math.abs(x - w / 2) < w / 8) v += (Math.floor(y / 24) % 2 ? 6 : -6) + ((x * 7 + y * 13) % 5) - 2
      const i = (y * w + x) * 4
      rgba[i] = rgba[i + 1] = rgba[i + 2] = v
      rgba[i + 3] = 255
    }
  return rgba
}
const spread = (vals: number[]) => {
  const m = vals.reduce((a, b) => a + b, 0) / vals.length
  return Math.sqrt(vals.reduce((a, b) => a + (b - m) ** 2, 0) / vals.length)
}

describe('enhance', () => {
  const w = 400, h = 800
  const rgba = photo(w, h)
  const path = [{ x: 200, y: 40 }, { x: 200, y: 760 }]
  const width = 120
  const box = stripBox(path, width, w, h)!
  const sub = new Uint8ClampedArray(box.w * box.h * 4)
  for (let y = 0; y < box.h; y++) sub.set(rgba.subarray(((box.y + y) * w + box.x) * 4, ((box.y + y) * w + box.x + box.w) * 4), y * box.w * 4)
  const copy = sub.slice()
  const out = enhanceStrip(sub, box, path, width, 1.4)

  it('keeps the box inside the photo', () => {
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.y).toBeGreaterThanOrEqual(0)
    expect(box.x + box.w).toBeLessThanOrEqual(w)
    expect(box.y + box.h).toBeLessThanOrEqual(h)
    expect(stripBox([{ x: -500, y: -500 }], 10, w, h)).toBeNull()
  })

  it('draws nothing outside the strip and its blend', () => {
    const reach = width / 2 + (0.25 * width) / BODIES
    for (let y = 0; y < box.h; y += 7)
      for (let x = 0; x < box.w; x += 3) {
        const px = box.x + x, py = box.y + y
        const d = py < 40 ? Math.hypot(px - 200, py - 40) : py > 760 ? Math.hypot(px - 200, py - 760) : Math.abs(px - 200)
        if (d > reach + 1) expect(out[(y * box.w + x) * 4 + 3]).toBe(0)
        if (d < width / 2 - (0.25 * width) / BODIES - 1) expect(out[(y * box.w + x) * 4 + 3]).toBe(255)
      }
  })

  it('raises the contrast of faint stripes on the line by at least a quarter', () => {
    const before: number[] = [], after: number[] = []
    for (let y = 200; y < 600; y++) {
      const i = (y - box.y) * box.w + (200 - box.x)
      before.push(sub[i * 4])
      after.push(out[i * 4])
    }
    expect(spread(after)).toBeGreaterThan(1.25 * spread(before))
  })

  it('does not change the photo it was given', () => {
    expect(sub).toEqual(copy)
  })

  it('never makes a brighter pixel darker within a tile', () => {
    // A smooth ramp across a short strip: one tile, so the output follows the input's order.
    const rw = 60, rh = 60
    const ramp = new Uint8ClampedArray(rw * rh * 4)
    for (let y = 0; y < rh; y++) for (let x = 0; x < rw; x++) ramp.fill(40 + Math.floor((150 * y) / rh), (y * rw + x) * 4, (y * rw + x) * 4 + 3)
    const b = { x: 0, y: 0, w: rw, h: rh }
    const o = enhanceStrip(ramp, b, [{ x: 30, y: 0 }, { x: 30, y: 60 }], 60, 1)
    let last = -1
    for (let y = 2; y < rh - 2; y++) {
      const v = o[(y * rw + 30) * 4]
      expect(v).toBeGreaterThanOrEqual(last)
      last = v
    }
  })

  it('takes the strip width from the endplates on the photo', () => {
    expect(stripWidthFrom([])).toBeNull()
    expect(stripWidthFrom([[{ x: 0, y: 0 }, { x: 100, y: 0 }]])).toBeCloseTo(180)
    expect(stripWidthFrom([[{ x: 0, y: 0 }, { x: 100, y: 0 }], [{ x: 0, y: 0 }, { x: 0, y: 50 }], [{ x: 0, y: 0 }, { x: 0, y: 300 }]])).toBeCloseTo(180)
  })

  it('handles a strip of a few megapixels in well under a second', () => {
    const W = 1200, H = 2600
    const big = photo(W, H)
    const p = [{ x: 600, y: 100 }, { x: 640, y: 1300 }, { x: 600, y: 2500 }]
    const bb = stripBox(p, 500, W, H)!
    const part = new Uint8ClampedArray(bb.w * bb.h * 4)
    for (let y = 0; y < bb.h; y++) part.set(big.subarray(((bb.y + y) * W + bb.x) * 4, ((bb.y + y) * W + bb.x + bb.w) * 4), y * bb.w * 4)
    const t0 = performance.now()
    enhanceStrip(part, bb, p, 500, 1.6)
    expect(performance.now() - t0).toBeLessThan(1000)
  })
})
