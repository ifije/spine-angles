// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Wolfray Applied Technologies, LLC

// Enhance: local contrast along a strip drawn down the spine, for the eye only. The grey levels are smoothed a little,
// then each tile of the strip gets its own contrast curve (CLAHE) worked out from the strip's pixels only, so the
// contrast goes to the vertebrae and not to the lungs, shoulders and background around them. Outside the strip nothing
// is drawn; at its edge the result is blended out.

import type { Pt } from './geometry'

/** How far a tile's histogram may peak before it is clipped (the usual CLAHE clip limit). */
export const CLIP = 2.5
/** The strip is about this many vertebral bodies wide; a tile is one body. */
export const BODIES = 2.5

export interface Box {
  x: number
  y: number
  w: number
  h: number
}

/** How far the blend reaches either side of the strip's edge. */
const feather = (width: number) => (0.25 * width) / BODIES

/** The box around the strip and its blend, inside the photo; null if nothing of it is on the photo. */
export function stripBox(path: Pt[], width: number, imgW: number, imgH: number): Box | null {
  if (!path.length) return null
  const pad = width / 2 + feather(width) + 2
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const p of path) {
    x0 = Math.min(x0, p.x)
    y0 = Math.min(y0, p.y)
    x1 = Math.max(x1, p.x)
    y1 = Math.max(y1, p.y)
  }
  const bx0 = Math.max(0, Math.floor(x0 - pad))
  const by0 = Math.max(0, Math.floor(y0 - pad))
  const bx1 = Math.min(imgW, Math.ceil(x1 + pad))
  const by1 = Math.min(imgH, Math.ceil(y1 + pad))
  if (bx1 - bx0 < 2 || by1 - by0 < 2) return null
  return { x: bx0, y: by0, w: bx1 - bx0, h: by1 - by0 }
}

/** At most n points of the path, evenly picked, ends kept. */
function thin(path: Pt[], n: number): Pt[] {
  if (path.length <= n) return path
  const out: Pt[] = []
  for (let i = 0; i < n; i++) out.push(path[Math.round((i * (path.length - 1)) / (n - 1))])
  return out
}

/** Distance from (x, y) to the polyline (xs, ys). */
function polyDist(x: number, y: number, xs: Float64Array, ys: Float64Array): number {
  let best = Infinity
  if (xs.length === 1) return Math.hypot(x - xs[0], y - ys[0])
  for (let i = 0; i + 1 < xs.length; i++) {
    const ax = xs[i], ay = ys[i], dx = xs[i + 1] - ax, dy = ys[i + 1] - ay
    const l2 = dx * dx + dy * dy
    let t = l2 > 0 ? ((x - ax) * dx + (y - ay) * dy) / l2 : 0
    t = t < 0 ? 0 : t > 1 ? 1 : t
    const ex = ax + t * dx - x, ey = ay + t * dy - y
    const d = ex * ex + ey * ey
    if (d < best) best = d
  }
  return Math.sqrt(best)
}

/** One pass of a box blur of radius r along rows (step 1) or columns (step w), edges held. */
function boxPass(src: Uint8Array, dst: Uint8Array, w: number, h: number, r: number, alongRows: boolean) {
  const n = alongRows ? w : h, lines = alongRows ? h : w
  const step = alongRows ? 1 : w, next = alongRows ? w : 1
  const k = 2 * r + 1
  for (let l = 0; l < lines; l++) {
    const base = l * next
    const at = (i: number) => src[base + (i < 0 ? 0 : i >= n ? n - 1 : i) * step]
    let sum = 0
    for (let i = -r; i <= r; i++) sum += at(i)
    for (let i = 0; i < n; i++) {
      dst[base + i * step] = (sum + (k >> 1)) / k
      sum += at(i + r + 1) - at(i - r)
    }
  }
}

/** Gaussian-like smoothing: three box blurs, of the radius whose spread matches sigma. */
function smooth(g: Uint8Array, w: number, h: number, sigma: number): Uint8Array {
  const r = Math.max(1, Math.round((Math.sqrt(1 + 4 * sigma * sigma) - 1) / 2))
  const a = g.slice()
  const b = new Uint8Array(g.length)
  for (let pass = 0; pass < 3; pass++) {
    boxPass(a, b, w, h, r, true)
    boxPass(b, a, w, h, r, false)
  }
  return a
}

/** A tile's contrast curve: its clipped histogram, the excess spread evenly, summed and scaled to 0..255. */
function curve(hist: Uint32Array, off: number, count: number): Float32Array {
  const limit = (CLIP * count) / 256
  let excess = 0
  for (let v = 0; v < 256; v++) excess += Math.max(0, hist[off + v] - limit)
  const lut = new Float32Array(256)
  let cdf = 0
  for (let v = 0; v < 256; v++) {
    cdf += Math.min(hist[off + v], limit) + excess / 256
    lut[v] = cdf
  }
  for (let v = 0; v < 256; v++) lut[v] = (lut[v] / cdf) * 255
  return lut
}

/**
 * The enhanced strip for the box, as RGBA: grey where enhanced, alpha the blend (0 outside the strip). `rgba` holds the
 * photo's pixels in the box and is not changed. `path` is in photo pixels, `width` the strip's full width, `sigma` the
 * smoothing before the contrast.
 */
export function enhanceStrip(rgba: Uint8ClampedArray, box: Box, path: Pt[], width: number, sigma: number): Uint8ClampedArray<ArrayBuffer> {
  const { w, h } = box
  const n = w * h
  const out = new Uint8ClampedArray(n * 4)
  const pts = thin(path, 96)
  const xs = Float64Array.from(pts, (p) => p.x - box.x)
  const ys = Float64Array.from(pts, (p) => p.y - box.y)
  const half = width / 2, f = feather(width)

  // Distance to the line on a coarse grid, then for every pixel by interpolation (it changes smoothly).
  const q = Math.max(2, Math.floor(width / 32))
  const gw = Math.ceil(w / q) + 1, gh = Math.ceil(h / q) + 1
  const grid = new Float32Array(gw * gh)
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) grid[j * gw + i] = polyDist(i * q, j * q, xs, ys)
  const dist = new Float32Array(n)
  for (let y = 0; y < h; y++) {
    const gy = y / q, j0 = Math.floor(gy), j1 = Math.min(j0 + 1, gh - 1), wy = gy - j0
    for (let x = 0; x < w; x++) {
      const gx = x / q, i0 = Math.floor(gx), i1 = Math.min(i0 + 1, gw - 1), wx = gx - i0
      dist[y * w + x] =
        (1 - wy) * ((1 - wx) * grid[j0 * gw + i0] + wx * grid[j0 * gw + i1]) + wy * ((1 - wx) * grid[j1 * gw + i0] + wx * grid[j1 * gw + i1])
    }
  }

  // Grey levels, smoothed.
  const grey = new Uint8Array(n)
  for (let i = 0; i < n; i++) grey[i] = (77 * rgba[i * 4] + 150 * rgba[i * 4 + 1] + 29 * rgba[i * 4 + 2] + 128) >> 8
  const s = smooth(grey, w, h, sigma)

  // Each tile's histogram from the strip's pixels only.
  const body = width / BODIES
  const nx = Math.max(1, Math.round(w / body)), ny = Math.max(1, Math.round(h / body))
  const tw = w / nx, th = h / ny
  const hist = new Uint32Array(nx * ny * 256)
  const count = new Uint32Array(nx * ny)
  for (let y = 0; y < h; y++) {
    const ty = Math.min(ny - 1, Math.floor(y / th))
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      if (dist[i] > half) continue
      const t = ty * nx + Math.min(nx - 1, Math.floor(x / tw))
      hist[t * 256 + s[i]]++
      count[t]++
    }
  }
  const luts: (Float32Array | null)[] = []
  for (let t = 0; t < nx * ny; t++) luts.push(count[t] >= 0.1 * tw * th ? curve(hist, t * 256, count[t]) : null)
  if (luts.every((l) => !l)) return out
  // A tile with too little of the strip borrows the nearest tile that has enough.
  const filled = luts.map((l, t) => {
    if (l) return l
    const ty = Math.floor(t / nx), tx = t % nx
    let best = Infinity, pick: Float32Array | null = null
    luts.forEach((m, u) => {
      if (!m) return
      const d = (Math.floor(u / nx) - ty) ** 2 + ((u % nx) - tx) ** 2
      if (d < best) {
        best = d
        pick = m
      }
    })
    return pick!
  })

  // Every pixel in the strip or its blend: its curves blended between tile centres, as in ordinary CLAHE.
  const fxs = new Float32Array(w), j0s = new Int32Array(w), j1s = new Int32Array(w)
  for (let x = 0; x < w; x++) {
    const fx = Math.min(nx - 1, Math.max(0, (x + 0.5) / tw - 0.5))
    j0s[x] = Math.floor(fx)
    j1s[x] = Math.min(j0s[x] + 1, nx - 1)
    fxs[x] = fx - j0s[x]
  }
  for (let y = 0; y < h; y++) {
    const fy = Math.min(ny - 1, Math.max(0, (y + 0.5) / th - 0.5))
    const i0 = Math.floor(fy), i1 = Math.min(i0 + 1, ny - 1), wy = fy - i0
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      const d = dist[i]
      if (d >= half + f) continue
      const a = Math.min(1, (half + f - d) / (2 * f))
      const v = s[i], wx = fxs[x], j0 = j0s[x], j1 = j1s[x]
      const val =
        (1 - wy) * ((1 - wx) * filled[i0 * nx + j0][v] + wx * filled[i0 * nx + j1][v]) +
        wy * ((1 - wx) * filled[i1 * nx + j0][v] + wx * filled[i1 * nx + j1][v])
      out[i * 4] = out[i * 4 + 1] = out[i * 4 + 2] = val
      out[i * 4 + 3] = Math.round(a * 255)
    }
  }
  return out
}

/** The strip's width from the endplates on the photo (median length), or null when there are none. */
export function stripWidthFrom(endplates: Pt[][]): number | null {
  const lengths = endplates.filter((e) => e.length === 2).map(([a, b]) => Math.hypot(b.x - a.x, b.y - a.y)).filter((l) => l > 0)
  if (!lengths.length) return null
  lengths.sort((a, b) => a - b)
  const m = lengths.length >> 1
  const median = lengths.length % 2 ? lengths[m] : (lengths[m - 1] + lengths[m]) / 2
  return 1.8 * median
}
