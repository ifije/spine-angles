// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Wolfray Applied Technologies, LLC

import './style.css'
import { Pt, dist, mid, rot } from './geometry'
import { Doc, Mat, Measure, PlannedCage, ToolKind, NEED, TOOL_NAME, apply, invert, matrix, isDone, measureText } from './model'
import { drawOverlay, colorFor, drawPieces, drawWedge, drawCage } from './draw'
import {
  Wedge, WedgeProblem, makeWedge, isWedge, Cage, CageProblem, makeCage, isCage, Cut, psoCut, cageCut, moveThrough,
  moveFeaturesThrough, moveLinesThrough, discOutline, distToOutline, cageClash,
} from './osteotomy'
import { psoStops, psoCorrection, psoStop } from './osteotomy'
import { loadPhoto, rotate90, flipH, toneCss, Tone } from './image'
import { enhanceStrip, stripBox, stripWidthFrom } from './enhance'
import { exportView, resultsClipboard, copyResults, saveLabels, fileStamp } from './export'
import { buildLabels, hasLabels, readLabels } from './labels'
import {
  findDetector, findService, requestGuess, addDetectorFile, removeDetectorFile, endDetector, dropPublished, setGuessOff,
  NotOffered, DetectorFileError, type Detector, type Found,
} from './auto'
import { guessView, failureText, ofMB } from './waiting'
import {
  FEATURES, FEATURE_BY_ID, MEASURE_GROUPS, MEASURE_BY_KEY, FeatureId, MeasureDef, MeasureState, NeedState, Plane, Result,
  stepsFor, isComplete, compute, formatValue, measureState, needsText,
} from './sagittal'
import {
  GapPart, gapFromResults, gapMissing, gapWords, gapShortWords, gapPointsLine, gapClipNote, scoreText, partValueText, partNote,
  schwabText, schwabPILL, validAge,
} from './scores'

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T

const stage = $('stage')
const cvImage = $<HTMLCanvasElement>('cv-image')
const cvOverlay = $<HTMLCanvasElement>('cv-overlay')
const ictx = cvImage.getContext('2d')!
const octx = cvOverlay.getContext('2d')!
const loupeEl = $('loupe')
const cvLoupeImage = $<HTMLCanvasElement>('loupe-image')
const cvLoupeOverlay = $<HTMLCanvasElement>('loupe-overlay')
/** The Tools chooser above the bottom bar: Cobb, Angle and Slope. */
const toolMenu = $('tool-menu')
const LOUPE = 132
const LOUPE_ZOOM = 2.5

// ---------------------------------------------------------------- state

let src: HTMLCanvasElement | null = null
let doc: Doc = { measures: [], features: {}, tilt: 0 }
let undoStack: string[] = []
let nextId = 1
const view = { s: 1, tx: 0, ty: 0 }
let tone: Tone = { brightness: 1, contrast: 1, invert: false }

type Tool = ToolKind | 'guided' | 'pso' | 'cage' | null
let tool: Tool = null
/**
 * Whether the PSO's correction is shown on the photo (it is put back while points are tapped). How far the wedge is
 * drawn closed comes from the plan itself (see psoClose), so undo, the slider and the picture always agree.
 */
let psoShown = true
/** Whether the cages' changes of their disc angles are shown on the photo (they are put back while points are tapped). */
let cageShown = true
/** The cage the Cage tool is changing (its place in doc.cages), or null for none chosen. */
let cageSel: number | null = null
/** The next taps place another cage (Add). */
let cageNew = false
/** The PSO and Cage tools plan on the photo; while one is out the landmarks are hidden. */
const planTool = (t: Tool) => t === 'pso' || t === 'cage'
/** Cobb, Angle and Slope measure on the photo; while one is out only the measurement being placed is drawn. */
const measureTool = (t: Tool) => t === 'cobb' || t === 'angle3' || t === 'slope'
/** Free measurement currently being placed. */
let activeId: number | null = null
let selected: number | null = null
/** Guided landmark tapped on the image, so it can be deleted on its own. */
let selectedFeature: FeatureId | null = null
/** Guided result shown on its own on the image (its key), or null to show them all. */
let focus: string | null = null
let steps: FeatureId[] = []
/** Name of the measurement being guided, shown in the prompt. */
let guidedTitle = ''
/** A landmark being placed again: it stays where it is until the first tap starts it anew. */
let replacing: FeatureId | null = null
/** The measurement whose own panel is open in the Guided sheet (its key), or null for the list. */
let panelKey: string | null = null
/** Where that panel was opened from, so that Back returns there. */
let panelFrom: 'guided' | 'results' = 'guided'
/** Where the Guided list was scrolled to before a panel opened. */
let listScroll = 0
/** Results' "Not measured yet" list: open or closed by the user, or null to have it open only while nothing is measured. */
let notYetOpen: boolean | null = null
/** Results' GAP score row: its five parts shown under it. Closed for each new photo. */
let gapOpen = false
/** Which set of guided measurements the Guided and Results panels show. */
let plane: Plane = 'sagittal'
try {
  if (localStorage.getItem('plane') === 'coronal') plane = 'coronal'
} catch {
  /* storage unavailable: start on sagittal */
}
const skipped = new Set<FeatureId>()
let facingOverride = 0
let age: number | undefined
/** The detector for automatic guesses: a detector file run on this device, or a service the user runs; null (the normal case) for none. */
let detector: Detector | null = null
/** The user has added a detector file (kept on this device, or for this session if the browser would not keep it). */
let detectorAdded = false
/** A detector is here, but this browser can run it in no way (neither the engine nor the slower way). */
let notOffered = false
/** Why a detector file could not be used, in plain words, or null. */
let detectorProblem: string | null = null
/** The on-device detector has started (its self-test passed) and is waiting for photos. */
let detectorReady = false
/** What was found last (the built-in detector's download, whether the guess is turned off). */
let found: Found | null = null
/** The built-in detector's download: bytes so far and in all; whether it failed (tried again at the next opening). */
let dlGot = 0
let dlTotal = 0
let dlFailed = false
/** Whether the built-in detector is kept on this device (null: not known yet). */
let keptHere: boolean | null = null
/** The slower way's own download (the runtime), where the engine cannot run: bytes so far and in all. */
let rtGot = 0
let rtTotal = 0
/** The app is still finding out whether there is a detector. */
let looking = true
/** The automatic guess wanted for the photo on screen (it opened, or Auto was tapped), until placed, skipped or failed;
 *  `edits`: the count of hand edits when it was asked for (`manual`: asked for with Auto, so placed even after hand edits). */
let wanted: { photo: HTMLCanvasElement; edits: number; manual: boolean } | null = null
/** Hand edits so far (every change a person makes): a guess asked for by opening a photo is not placed over them. */
let handEdits = 0
/** The guess for this photo is running (the detector is ready) since this time, or null. */
let findingSince: number | null = null
/** The detector became ready after the user worked by hand: Auto places the guess for what is not placed yet. */
let readyForAuto = false
/** Why the last attempt failed, in plain words, until dismissed or tried again; whether its line was closed. */
let guessFailure: string | null = null
let lineDismissed = false
/** The slower way is in use: why, and about how long a photo takes. */
let slower: { why: 'no-webgpu' | 'engine-failed' | null; perPhotoS: number | null } | null = null
/** Counts guess requests: a reply is used only if it is still the latest and for the same photo. */
let guessToken = 0
let guessing = false

type SheetId = 'adjust' | 'guided' | 'results'
let sheet: SheetId | null = null
/** The panel is sliding away after a swipe down (or a tap on its handle): the timer that closes it, or 0. Until then it is
 *  shown but counts as closed, so a bar button tapped meanwhile opens its own panel; opening anything cancels the close. */
let sheetClosing = 0

let W = 0
let H = 0
let dpr = 1
let loupeAt: Pt | null = null

const viewMat = (): Mat => matrix(view.s, doc.tilt, view.tx, view.ty)
const sagittal = () => compute(doc.features, { tilt: doc.tilt, facing: facingOverride, age })

/** The planned osteotomy once its three points are there (or why they make no wedge), else null. */
const wedge = (): Wedge | WedgeProblem | null =>
  doc.pso?.length === 3 ? makeWedge(doc.pso[0], doc.pso[1], doc.pso[2], doc.tilt) : null
/** The PSO's correction the plan holds, degrees: the slider's, within 0 and the wedge's angle (0 without a wedge). */
function psoCorr(): number {
  const w = wedge()
  return isWedge(w) ? Math.min(Math.max(doc.psoDeg ?? 0, 0), w.deg) : 0
}
/** How far the wedge is drawn closed (0 open, 1 closed): the plan's correction while the PSO is shown, else none. */
function psoClose(): number {
  const w = wedge()
  return psoShown && isWedge(w) ? psoCorr() / w.deg : 0
}
/**
 * Which way the patient faces, for the cage: the Facing button, else the landmarks' endplates, else the cage's own taps
 * (the front corner of each endplate is asked for first).
 */
function cageFacing(pts: Pt[]): number {
  if (facingOverride) return facingOverride
  if (FEATURES.some((f) => f.plane === 'sagittal' && f.kind === 'line' && isComplete(doc.features, f.id))) return sagittal().facing
  let v = 0
  for (let i = 0; i + 1 < pts.length; i += 2) v += Math.sign(rot(pts[i], doc.tilt).x - rot(pts[i + 1], doc.tilt).x)
  return v < 0 ? -1 : 1
}
const cagesOf = (): PlannedCage[] => doc.cages ?? []
/** Cage i once its four points are there (or why they make none), else null. */
function cageAt(i: number): Cage | CageProblem | null {
  const g = doc.cages?.[i]
  return g?.pts.length === 4 ? makeCage(g.pts, g.facing ?? cageFacing(g.pts), doc.tilt) : null
}
/** The angle cage i sets its disc to: the disc's own angle until it is changed. */
function cageTarget(i: number): number | null {
  const c = cageAt(i)
  return isCage(c) ? doc.cages![i].target ?? c.deg : null
}
/** Cage i's cut, when it changes its disc's angle; else null. */
function cageCutOf(i: number): Cut | null {
  const c = cageAt(i)
  const tg = cageTarget(i)
  return isCage(c) && tg !== null && Math.abs(tg - c.deg) > 1e-9 ? cageCut(c, tg, doc.tilt, `cage${i}`) : null
}
/** The plan's cuts as shown on the photo: the PSO as far as it is closed, the cages when shown and changing their discs. */
function shownCuts(): Cut[] {
  const cuts: Cut[] = []
  const w = wedge()
  if (isWedge(w) && psoClose() > 0) cuts.push(psoCut(w, psoClose(), doc.tilt))
  if (cageShown) cagesOf().forEach((_, i) => {
    const c = cageCutOf(i)
    if (c) cuts.push(c)
  })
  return cuts
}
/** The whole plan: the PSO at its correction, each cage at its angle. */
function plannedCuts(): Cut[] {
  const cuts: Cut[] = []
  const w = wedge()
  if (isWedge(w) && psoCorr() > 0) cuts.push(psoCut(w, psoCorr() / w.deg, doc.tilt))
  cagesOf().forEach((_, i) => {
    const c = cageCutOf(i)
    if (c) cuts.push(c)
  })
  return cuts
}
const hasPlan = () => isWedge(wedge()) || cagesOf().some((_, i) => isCage(cageAt(i)))

/** p turned by r radians about h (clockwise on screen, as canvas rotate). */
function turnAbout(h: Pt, p: Pt, r: number): Pt {
  const c = Math.cos(r)
  const s = Math.sin(r)
  const dx = p.x - h.x
  const dy = p.y - h.y
  return { x: h.x + dx * c - dy * s, y: h.y + dx * s + dy * c }
}
/**
 * Where corner j of cage i is drawn when it is kept at x: carried by the plan's other cuts as shown, and an upper corner
 * also turned by the cage's own change (which a dragged corner keeps).
 */
function cornerShown(i: number, j: number, x: Pt): Pt {
  const g = cagesOf()[i]
  const cuts = shownCuts()
  const own = cuts.find((c) => c.key === `cage${i}`)
  const others = cuts.filter((c) => c !== own)
  let p = x
  if (own && g.pts.length === 4) {
    const pts = g.pts.map((q, k) => (k === j ? x : q))
    const c = makeCage(pts, g.facing ?? cageFacing(pts), doc.tilt)
    if (isCage(c) && c.upper.includes(x)) p = turnAbout(c.h, x, own.turn)
  }
  return moveThrough(others, p)
}
/** The cage's outline as drawn. */
const cageShape = (i: number): Pt[] => discOutline(cagesOf()[i].pts.map((x, j) => cornerShown(i, j, x)))
/**
 * The kept point that `show` draws at q, starting from p: a point dragged on the plan as shown is kept where it is on the
 * photo as it is. Each step is exact for a map that turns and shifts; more steps follow a hinge that moves with the point.
 */
function pullBack(show: (x: Pt) => Pt, q: Pt, p: Pt): Pt {
  for (let n = 0; n < 4; n++) {
    const a = show(p)
    const b = show({ x: p.x + 1, y: p.y })
    const r = -Math.atan2(b.y - a.y, b.x - a.x)
    const d = { x: q.x - a.x, y: q.y - a.y }
    p = { x: p.x + d.x * Math.cos(r) - d.y * Math.sin(r), y: p.y + d.x * Math.sin(r) + d.y * Math.cos(r) }
  }
  return p
}
/** The document as shown: with the plan shown, everything above each cut moved with its piece of the spine. */
function shownDoc(): Doc {
  const cuts = shownCuts()
  if (!cuts.length) return doc
  return {
    ...doc,
    features: moveFeaturesThrough(doc.features, cuts),
    measures: doc.measures.map((m) => ({ ...m, pts: moveLinesThrough(m.pts, cuts, m.kind !== 'angle3') })),
  }
}
/** While a measuring tool is out: the measurement being placed and nothing else (no landmarks, no other lines). */
function placingOnly(): Doc {
  return { ...doc, features: {}, measures: doc.measures.filter((m) => m.id === activeId) }
}
/** The guided results with these cuts made. Facing is the photo's own. */
const sagittalWith = (cuts: Cut[]) =>
  compute(moveFeaturesThrough(doc.features, cuts), { tilt: doc.tilt, facing: facingOverride || sagittal().facing, age })
/** The guided results as shown. */
function shownSagittal() {
  const cuts = shownCuts()
  return cuts.length ? sagittalWith(cuts) : sagittal()
}

/**
 * The plan's own marks (the PSO's wedge, each cage's disc), each carried by the other cuts as shown. With the Cage tool
 * out, the cage being changed (or placed) has its corners ringed and the others are fainter.
 */
function drawPlanMarks(ctx: CanvasRenderingContext2D, M: Mat, k: number, onScreen: boolean) {
  const cuts = shownCuts()
  if (doc.pso?.length) {
    const others = cuts.filter((c) => c.kind !== 'pso')
    drawWedge(ctx, M, doc.pso, wedge(), psoClose(), k, onScreen && tool === 'pso' && psoCorr() === 0, (p) => moveThrough(others, p))
  }
  const cages = cagesOf()
  const out = onScreen && tool === 'cage'
  const adding = placingCage()
  cages.forEach((g, i) => {
    if (!g.pts.length) return
    const own = cuts.find((c) => c.key === `cage${i}`)
    const others = cuts.filter((c) => c !== own)
    const chosen = out && !adding && i === cageSel
    const placingThis = out && g.pts.length < 4
    drawCage(ctx, M, g.pts, cageAt(i), cageTarget(i), own ? own.turn : 0, k, {
      rings: chosen || placingThis,
      dim: out && !chosen && !placingThis,
      num: cages.length > 1 ? i + 1 : 0,
      carry: (p) => moveThrough(others, p),
    })
  })
}

// ---------------------------------------------------------------- drawing

let drawQueued = false
function requestDraw() {
  if (drawQueued) return
  drawQueued = true
  requestAnimationFrame(() => {
    drawQueued = false
    draw()
  })
}

function draw() {
  const M = viewMat()
  ictx.setTransform(1, 0, 0, 1, 0, 0)
  ictx.clearRect(0, 0, cvImage.width, cvImage.height)
  octx.setTransform(dpr, 0, 0, dpr, 0, 0)
  octx.clearRect(0, 0, W, H)
  if (!src) return
  ictx.setTransform(M[0] * dpr, M[1] * dpr, M[2] * dpr, M[3] * dpr, M[4] * dpr, M[5] * dpr)
  ictx.imageSmoothingQuality = 'high'
  const cuts = shownCuts()
  if (cuts.length) drawPieces(ictx, src, cuts, 0.25)
  else ictx.drawImage(src, 0, 0)
  // While a planning tool is out, only the photo and the plan: the landmarks come back, moved, with Done. While a
  // measuring tool is out, only the photo and the measurement being placed.
  if (measureTool(tool)) drawOverlay(octx, M, placingOnly(), { k: 1 })
  else if (!planTool(tool)) drawOverlay(octx, M, shownDoc(), { k: 1, selected, selectedFeature, sag: shownSagittal(), focus })
  if (!measureTool(tool)) drawPlanMarks(octx, M, 1, true)
  if (loupeAt) drawLoupe()
  enhanceDraw()
}

function drawLoupe() {
  if (!src || !loupeAt) return
  const R = LOUPE / 2
  const base = matrix(view.s * LOUPE_ZOOM, doc.tilt, 0, 0)
  const c = apply(base, loupeAt)
  const M: Mat = [base[0], base[1], base[2], base[3], R - c.x, R - c.y]
  const li = cvLoupeImage.getContext('2d')!
  li.setTransform(1, 0, 0, 1, 0, 0)
  li.fillStyle = '#000'
  li.fillRect(0, 0, cvLoupeImage.width, cvLoupeImage.height)
  li.setTransform(M[0] * dpr, M[1] * dpr, M[2] * dpr, M[3] * dpr, M[4] * dpr, M[5] * dpr)
  // The plan as shown, so a corner dragged on it sits on the bone it is drawn on.
  const cuts = shownCuts()
  if (cuts.length) drawPieces(li, src, cuts, 0.25)
  else li.drawImage(src, 0, 0)
  const lo = cvLoupeOverlay.getContext('2d')!
  lo.setTransform(dpr, 0, 0, dpr, 0, 0)
  lo.clearRect(0, 0, LOUPE, LOUPE)
  if (measureTool(tool)) drawOverlay(lo, M, placingOnly(), { k: 1, noLabels: true })
  else if (!planTool(tool)) drawOverlay(lo, M, doc, { k: 1, selected, noLabels: true, sag: sagittal(), focus })
  if (!measureTool(tool)) drawPlanMarks(lo, M, 1, true)
  // Crosshair ticks, leaving the centre clear.
  for (const [color, width] of [['rgba(0,0,0,0.7)', 3], ['#fff', 1]] as const) {
    lo.strokeStyle = color
    lo.lineWidth = width
    lo.beginPath()
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      lo.moveTo(R + dx * 14, R + dy * 14)
      lo.lineTo(R + dx * 40, R + dy * 40)
    }
    lo.stroke()
  }
  enhanceOnto(li)
}

function resize() {
  const r = stage.getBoundingClientRect()
  if (!r.width || !r.height) return
  const first = W === 0
  W = r.width
  H = r.height
  dpr = Math.min(window.devicePixelRatio || 1, 3)
  for (const c of [cvImage, cvOverlay]) {
    c.width = Math.round(W * dpr)
    c.height = Math.round(H * dpr)
  }
  for (const c of [cvLoupeImage, cvLoupeOverlay]) {
    c.width = c.height = Math.round(LOUPE * dpr)
  }
  if (first && src) fit()
  draw()
}
new ResizeObserver(resize).observe(stage)

/** The view that scales and centres the (levelled) photo in the stage. */
function fitView(): { s: number; tx: number; ty: number } {
  const m = matrix(1, doc.tilt, 0, 0)
  const cs = [{ x: 0, y: 0 }, { x: src!.width, y: 0 }, { x: 0, y: src!.height }, { x: src!.width, y: src!.height }].map((p) => apply(m, p))
  const xs = cs.map((p) => p.x)
  const ys = cs.map((p) => p.y)
  const minX = Math.min(...xs)
  const minY = Math.min(...ys)
  const bw = Math.max(...xs) - minX
  const bh = Math.max(...ys) - minY
  const s = Math.min(W / bw, H / bh) * 0.96
  return { s, tx: W / 2 - s * (minX + bw / 2), ty: H / 2 - s * (minY + bh / 2) }
}

/** Scale and centre the (levelled) photo in the stage. */
function fit() {
  if (!src || !W) return
  Object.assign(view, fitView())
  requestDraw()
}

/** Bring a landmark to the middle of the stage, at least twice the fitted size, and select it. */
function showFeature(id: FeatureId) {
  const pts = doc.features[id]
  if (!src || !W || !pts?.length) return
  const c = FEATURE_BY_ID[id].kind === 'line' && pts.length === 2 ? mid(pts[0], pts[1]) : pts[0]
  const s = Math.min(12, Math.max(view.s, 2 * fitView().s))
  const q = apply(matrix(s, doc.tilt, 0, 0), c)
  view.s = s
  view.tx = W / 2 - q.x
  view.ty = H / 2 - q.y
  selected = null
  selectedFeature = id
  refresh()
}

function zoomAt(p: Pt, factor: number) {
  if (!src) return
  const minS = 0.3 * Math.min(W / src.width, H / src.height)
  const s = Math.min(12, Math.max(minS, view.s * factor))
  const r = s / view.s
  view.tx = p.x - (p.x - view.tx) * r
  view.ty = p.y - (p.y - view.ty) * r
  view.s = s
  requestDraw()
}

function setTilt(deg: number) {
  const centre = { x: W / 2, y: H / 2 }
  const anchor = invert(viewMat(), centre)
  doc.tilt = deg
  const q = apply(matrix(view.s, deg, 0, 0), anchor)
  view.tx = centre.x - q.x
  view.ty = centre.y - q.y
}

// ---------------------------------------------------------------- undo

const snapshot = () => JSON.stringify({ doc, activeId, replacing, cageSel })

function pushUndo(snap = snapshot()) {
  handEdits++
  undoStack.push(snap)
  if (undoStack.length > 200) undoStack.shift()
}

function undo() {
  const snap = undoStack.pop()
  if (!snap) return
  handEdits++
  const s = JSON.parse(snap) as { doc: Doc; activeId: number | null; replacing?: FeatureId | null; cageSel?: number | null }
  doc = s.doc
  // The cage that was chosen then (a cage deleted and brought back is chosen again, not the one now in its place).
  if (s.cageSel !== undefined) cageSel = s.cageSel
  const partial = doc.measures.find((m) => !isDone(m))
  if (partial) {
    activeId = partial.id
    tool = partial.kind
  } else {
    activeId = null
    // A part-placed wedge or cage comes back with its tool, as a part-placed measurement does: a stray tap on Guided or
    // Results half-way through one costs one Undo.
    if (doc.pso && doc.pso.length < 3) tool = 'pso'
    else if (cagesOf().some((g) => g.pts.length < 4)) tool = 'cage'
    // And a part-placed landmark brings Guided's prompts back at it, when the prompts' steps hold it and it is not
    // skipped (so that the prompts then have a current step: a skipped one would end them at once and drop it again).
    else if (steps.some((id) => doc.features[id] && !isComplete(doc.features, id) && !skipped.has(id))) tool = 'guided'
  }
  // After the tool is known: a landmark being placed again belongs to Guided's prompts only.
  replacing = tool === 'guided' ? s.replacing ?? null : null
  if (selected !== null && !doc.measures.some((m) => m.id === selected)) selected = null
  if (cageSel !== null && cageSel >= cagesOf().length) cageSel = cagesOf().length ? cagesOf().length - 1 : null
  // A measuring tool brought back by undo works on the photo as it is; undone past a plan tool's placing, the plan shows
  // again as it was.
  if (placing()) openPlan(planTool(tool))
  else if (planTool(tool) && reopen) showPlanAgain(false)
  syncAdjustInputs()
  // One thing at a time on the bottom bar: Undo closes the Tools chooser (as a touch on its button does), and a tool it
  // brings out closes Guided's or Results' panel (Adjust may stay).
  setToolMenu(false)
  if (tool && (sheet === 'guided' || sheet === 'results')) openSheet(null)
  // Undone past everything the prompts asked for: the prompts are over.
  if (tool === 'guided' && !currentStep()) return finishGuided()
  refresh()
}

// ---------------------------------------------------------------- tools

const FREE_PROMPTS: Record<ToolKind, string[]> = {
  cobb: ['tap one end of the first endplate', 'tap its other end', 'tap one end of the second endplate', 'tap its other end'],
  angle3: ['tap the end of one arm', 'tap the vertex', 'tap the end of the other arm'],
  slope: ['tap one end of the line', 'tap the other end'],
}

const currentStep = (): FeatureId | undefined =>
  steps.find((id) => id === replacing || (!isComplete(doc.features, id) && !skipped.has(id)))

/** Drop half-placed free measurements and half-placed landmarks. */
function dropPartials() {
  const partialM = doc.measures.some((m) => !isDone(m))
  const partialF = FEATURES.some((f) => doc.features[f.id] && !isComplete(doc.features, f.id))
  const partialP = !!doc.pso && doc.pso.length < 3
  const partialC = cagesOf().some((g) => g.pts.length < 4)
  if (!partialM && !partialF && !partialP && !partialC) return
  pushUndo()
  doc.measures = doc.measures.filter(isDone)
  for (const f of FEATURES) if (!isComplete(doc.features, f.id)) delete doc.features[f.id]
  if (partialP) delete doc.pso
  if (partialP) delete doc.psoDeg
  if (partialC) {
    doc.cages = cagesOf().filter((g) => g.pts.length === 4)
    if (!doc.cages.length) delete doc.cages
    if (cageSel !== null && cageSel >= cagesOf().length) cageSel = null
  }
  activeId = null
}

/** The Cage tool is placing a cage's corners: another one (Add, or none yet), or the last one, part-placed. */
function placingCage(): boolean {
  const cages = cagesOf()
  return tool === 'cage' && (cageNew || !cages.length || cages[cages.length - 1].pts.length < 4)
}

/** The tool out places points by tapping the photo (rather than working a slider). */
const placing = () =>
  !!tool && (tool === 'pso' ? (doc.pso?.length ?? 0) < 3 : tool === 'cage' ? placingCage() : true)

/** How the plan was shown before it was opened to place points, to show it so again once they are placed. */
let reopen: { pso: boolean; cages: boolean } | null = null

/**
 * Taps work on the photo as it is: a plan that moves the picture is put back first. It stays planned. `keep`: a plan tool
 * is placing points, and the plan is shown again as it was once they are placed (see showPlanAgain); a measuring tool
 * leaves it open.
 */
function openPlan(keep = false) {
  if (!keep) reopen = null
  if (!shownCuts().length) return
  if (keep) reopen = { pso: psoShown, cages: cageShown }
  psoShown = false
  cageShown = false
  toast('Plan opened to place points')
}

/**
 * A plan tool's points are placed (or the placing is cancelled): the plan is shown as it was before it was opened. A new
 * wedge starts open; the cages show their changes.
 */
function showPlanAgain(newWedge: boolean) {
  // A new wedge (at 0) is shown, so that its slider moves the picture.
  psoShown = reopen && !newWedge && isWedge(wedge()) ? reopen.pso : true
  cageShown = true
  reopen = null
}

/** A slide under way on a plan's slider is ended as a lifted finger ends it: one undo step, if it changed the plan. */
function endSlide() {
  if (psoBefore !== null && psoBefore !== snapshot()) pushUndo(psoBefore)
  if (cageBefore !== null && cageBefore !== snapshot()) pushUndo(cageBefore)
  psoBefore = null
  cageBefore = null
  planSliding = false
}

/**
 * Put away whatever tool is out, quietly: no panel of its own opens (Guided's and Results' buttons open theirs). A slide
 * under way ends first; a part-placed thing goes, as when another tool is chosen (one undo step, and Undo brings it back
 * with its tool); a plan part-way through placing shows again as it was; everything finished stays. The same state as
 * Done or Cancel leaves (finishPlan, finishGuided, armTool), without what they open.
 */
function putAway() {
  if (!tool) return
  endSlide()
  if (planTool(tool)) {
    if (placing()) showPlanAgain(false)
    cageNew = false
  }
  // Before `replacing` is cleared, as finishGuided does: the undo step keeps a landmark still waiting to be placed again.
  dropPartials()
  if (tool === 'guided') {
    replacing = null
    selectedFeature = null
  }
  if (measureTool(tool)) selected = null
  tool = null
  activeId = null
}

function armTool(kind: ToolKind) {
  if (!src) return toast('Choose a photo first')
  const wasOn = tool === kind
  const planShown = shownCuts().length > 0
  if (!wasOn) openPlan()
  dropPartials()
  tool = wasOn ? null : kind
  activeId = null
  selected = null
  setToolMenu(false)
  openSheet(null)
  refresh()
  // The other lines are hidden while a measurement is placed; say so when there are any.
  const lines = doc.measures.length || Object.keys(doc.features).length || doc.pso?.length || hasPlan()
  if (tool && planShown) toast('Plan opened, and other lines hidden, while you measure')
  else if (tool && lines) toast('Other lines hidden while you measure; they come back when you finish')
}

// ---------------------------------------------------------------- osteotomy (PSO)

const PSO_PROMPTS = [
  'tap the hinge, at the front of the vertebral body',
  'tap where one cut meets the back wall of the body',
  'tap where the other cut meets the back wall',
]

/** The PSO button: start placing the wedge, or show its slider again; tapped again, put it away. */
function armPso() {
  armPlan('pso')
}

/** A planning tool's button: start placing its points, or show its slider again; tapped again, put it away. */
function armPlan(which: 'pso' | 'cage') {
  if (!src) return toast('Choose a photo first')
  if (tool === which) return finishPlan()
  // From another plan tool part-way through placing its points: the plan shows as it was.
  if (planTool(tool) && placing()) showPlanAgain(false)
  dropPartials()
  tool = which
  activeId = null
  selected = null
  selectedFeature = null
  if (which === 'cage') {
    // Back to the cage changed last (or the last one made); with none yet, the taps place the first.
    cageNew = false
    const n = cagesOf().length
    if (cageSel === null || cageSel >= n) cageSel = n ? n - 1 : null
  }
  if (placing()) openPlan(true)
  else if (which === 'cage') cageShown = true
  else psoShown = true
  setToolMenu(false)
  openSheet(null)
  refresh()
  if (doc.measures.length || Object.keys(doc.features).length) toast('Landmarks hidden while you plan; Done brings them back')
}

/** Done: the plan stays as it is and Results shows what it changes. */
function finishPlan() {
  // Done (or Cancel) before the points were all placed: the plan shows as it was.
  if (placing()) showPlanAgain(false)
  cageNew = false
  dropPartials()
  tool = null
  openSheet(hasPlan() ? 'results' : null)
  refresh()
}

/** A step of the plan tapped in Results: its tool, with that step to change. */
function editPlan(which: 'pso' | number) {
  if (which === 'pso') {
    if (tool !== 'pso') armPlan('pso')
    else openSheet(null)
    return
  }
  if (tool === 'cage' && placingCage()) {
    // The part-placed cage goes (it is the last, so the index stays right) and the plan shows as it was.
    showPlanAgain(false)
    cageNew = false
    dropPartials()
  }
  if (tool !== 'cage') armPlan('cage')
  cageSel = which
  cageNew = false
  cageShown = true
  openSheet(null)
  refresh()
}

function removePlan() {
  if (!doc.pso && !doc.cages) return
  pushUndo()
  delete doc.pso
  delete doc.cages
  delete doc.psoDeg
  cageSel = null
  cageNew = false
  reopen = null
  if (planTool(tool)) tool = null
  refresh()
}

function removePso() {
  if (!doc.pso) return
  pushUndo()
  delete doc.pso
  delete doc.psoDeg
  if (tool === 'pso') tool = null
  refresh()
}

/** Delete on the PSO's bar: the wedge goes as from Results' ✕ (one undo step, the tool closes), and the user is told. */
function deletePso() {
  removePso()
  toast('PSO deleted. Undo brings it back.')
}

/** A finger is on a plan's slider: the hint bar is not rebuilt under it (iOS can drop a drag whose element is moved). */
let planSliding = false
/** The closing slider lives in the hint bar. It is made once, so that redrawing the hint never takes it from under a finger. */
const psoSlider = document.createElement('input')
psoSlider.type = 'range'
psoSlider.id = 'in-pso'
psoSlider.min = '0'
psoSlider.max = '100'
psoSlider.step = '1'
psoSlider.value = '0'
psoSlider.setAttribute('aria-label', 'How far the wedge is closed')
let psoBefore: string | null = null
psoSlider.addEventListener('input', () => {
  // Only while its tool is out and the chooser is closed: a finger left on it, or the keyboard left on it (Firefox and
  // Safari on a Mac keep it there after a click on Tools), must not change the plan unseen. The next redraw puts it right.
  if (tool !== 'pso' || !toolMenu.hidden) return
  const w = wedge()
  if (!isWedge(w)) return
  if (psoBefore === null) psoBefore = snapshot()
  setPsoStop(w, Number(psoSlider.value))
  // Only the picture and the hint's text follow while sliding; the rest catches up when the finger lifts.
  $('hint-text').textContent = psoText(w)
  requestDraw()
})
/** The finger lifts (or the browser says the value changed): one undo step, if the correction changed. */
function endPsoSlide() {
  if (psoBefore !== null && psoBefore !== snapshot()) pushUndo(psoBefore)
  psoBefore = null
  planSliding = false
  refresh()
}
psoSlider.addEventListener('change', endPsoSlide)
psoSlider.addEventListener('pointerdown', () => (planSliding = true))
psoSlider.addEventListener('pointerup', endPsoSlide)
psoSlider.addEventListener('pointercancel', endPsoSlide)

/** A stop of the slider made the plan's correction (none kept at 0), and shown. */
function setPsoStop(w: Wedge, stop: number) {
  const c = psoCorrection(stop, w.deg)
  if (c > 0) doc.psoDeg = c
  else delete doc.psoDeg
  psoShown = true
  reopen = null
}

/** The bar counts the degrees of correction added, out of the wedge's angle; never a percent. */
function psoText(w: Wedge): string {
  const W = Math.round(w.deg)
  const s = psoStop(psoCorr(), w.deg)
  return s === 0 ? `PSO 0° of ${W}°: slide to close` : s >= psoStops(w.deg) ? `PSO ${W}° of ${W}°, closed` : `PSO ${s}° of ${W}°`
}

/** One stop of the slider down or up, from the buttons beside the text: one undo step a tap. */
function stepPso(by: 1 | -1) {
  const w = wedge()
  if (!isWedge(w)) return
  const s = psoStop(psoCorr(), w.deg) + by
  if (s < 0 || s > psoStops(w.deg)) return
  pushUndo()
  setPsoStop(w, s)
  refresh()
}

// ---------------------------------------------------------------- interbody cage

const CAGE_PROMPTS = [
  'tap the front corner of the upper endplate of the disc',
  'tap its back corner',
  'tap the front corner of the lower endplate',
  'tap its back corner',
]

function armCage() {
  armPlan('cage')
}

/** Add: the next four taps place another cage, on the photo as it is. */
function addCage() {
  cageNew = true
  openPlan(true)
  refresh()
}

/** Cancel while placing: the part-placed cage goes; back to the cages there are, or the tool goes when there are none. */
function cancelCage() {
  cageNew = false
  dropPartials()
  const n = cagesOf().length
  if (!n) return finishPlan()
  if (cageSel === null || cageSel >= n) cageSel = n - 1
  showPlanAgain(false)
  refresh()
}

/** Take cage i out of the plan; the others keep their numbers in order. */
function removeCage(i: number) {
  const cages = cagesOf()
  if (!cages[i]) return
  pushUndo()
  cages.splice(i, 1)
  if (!cages.length) delete doc.cages
  if (cageSel !== null) cageSel = cageSel === i ? null : cageSel > i ? cageSel - 1 : cageSel
  if (tool === 'cage' && !cagesOf().length) tool = null
  refresh()
}

/** Why a corner cannot go where it was tapped or dragged: it would make cage n overlap another. */
function clashText(corners: number, n: number): string {
  if (corners === 4) return `That disc would overlap cage ${n}: cages cannot overlap`
  if (corners === 2) return `That endplate would cross cage ${n}: cages cannot overlap`
  return `That is inside cage ${n}: cages cannot overlap`
}

/** The cage, if any, whose disc as drawn is at p (photo pixels) or within tol of it: the nearest. */
function cageNear(p: Pt, tol: number): number | null {
  let best: number | null = null
  let bestD = tol
  cagesOf().forEach((g, i) => {
    if (g.pts.length < 4) return
    const d = distToOutline(cageShape(i), p)
    if (d <= bestD) {
      bestD = d
      best = i
    }
  })
  return best
}

/** Cage i's other cages, each its four corners, with their own numbers. */
function otherCages(i: number): { pts: Pt[]; n: number }[] {
  return cagesOf().flatMap((g, k) => (k !== i && g.pts.length === 4 ? [{ pts: g.pts, n: k + 1 }] : []))
}

let clashToldAt = 0
/**
 * A corner of cage i dragged to p: refused where the cage would overlap another. The cage keeps `keep`, its change of
 * angle when the drag began (none: the disc as measured), even if the disc runs up the picture part-way through.
 */
function moveCorner(i: number, j: number, p: Pt, keep?: number) {
  const g = cagesOf()[i]
  const pts = g.pts.map((q, k) => (k === j ? p : q))
  const others = otherCages(i)
  const k = cageClash(pts, others.map((o) => o.pts))
  if (k >= 0) {
    if (performance.now() - clashToldAt > 1500) toast(clashText(4, others[k].n))
    clashToldAt = performance.now()
    return
  }
  g.pts[j] = p
  const now = cageAt(i)
  if (keep !== undefined && isCage(now)) g.target = now.deg + keep
}

/** The disc-angle slider, made once like the PSO's. A change is one undo step, taken when the finger lifts. */
const cageSlider = document.createElement('input')
cageSlider.type = 'range'
cageSlider.id = 'in-cage'
cageSlider.step = '1'
cageSlider.setAttribute('aria-label', 'The disc angle the cage sets')
let cageBefore: string | null = null
cageSlider.addEventListener('input', () => {
  // As the PSO's: only while its tool is out and the chooser is closed.
  if (tool !== 'cage' || !toolMenu.hidden) return
  const i = cageSel
  if (i === null || !cagesOf()[i]) return
  if (cageBefore === null) cageBefore = snapshot()
  setCageTarget(i, Number(cageSlider.value))
  cageShown = true
  $('hint-text').textContent = cageText(i)
  requestDraw()
})
/** The finger lifts (or the browser says the value changed): one undo step, if anything changed. */
function endCageSlide() {
  if (cageBefore !== null && cageBefore !== snapshot()) pushUndo(cageBefore)
  cageBefore = null
  planSliding = false
  refresh()
}
cageSlider.addEventListener('change', endCageSlide)
cageSlider.addEventListener('pointerdown', () => (planSliding = true))
cageSlider.addEventListener('pointerup', endCageSlide)
cageSlider.addEventListener('pointercancel', endCageSlide)

/** One degree more or less for the cage being changed, from the buttons beside the slider. */
function stepCage(by: number) {
  const i = cageSel
  const tg = i === null ? null : cageTarget(i)
  if (i === null || tg === null) return
  pushUndo()
  setCageTarget(i, Math.round(tg) + by)
  cageShown = true
  refresh()
}

/** Whole degrees; the whole degree nearest the disc's measured angle means the disc as measured. */
function setCageTarget(i: number, v: number) {
  const c = cageAt(i)
  const g = cagesOf()[i]
  if (!g || !isCage(c)) return
  if (v === Math.round(c.deg)) delete g.target
  else g.target = v
}

function cageText(i: number): string {
  const c = cageAt(i)
  const name = `Cage ${i + 1}`
  if (!isCage(c)) return `${name}: the disc should run across the spine. Drag its corners.`
  const tg = cageTarget(i) ?? c.deg
  return Math.round(tg) === Math.round(c.deg) ? `${name}: disc ${Math.round(c.deg)}°, slide to change` : `${name}: disc ${Math.round(c.deg)}° → ${Math.round(tg)}°`
}

/**
 * Prompt for these landmarks, one tap at a time in the usual order (caudal to cranial), then come back to the open
 * measurement's panel. `again` is a landmark that is there already and is to be placed anew: it stays until the first tap.
 */
function placeLandmarks(ids: FeatureId[], title: string, again: FeatureId | null = null) {
  openPlan()
  dropPartials()
  // A second femoral head that was skipped stays skipped until landmarks are cleared, unless it is asked for.
  const keepFh2 = skipped.has('fh2') && isComplete(doc.features, 'fh1') && !ids.includes('fh2')
  skipped.clear()
  if (keepFh2) skipped.add('fh2')
  steps = stepsFor(ids).filter((id) => id === again || !isComplete(doc.features, id))
  if (!steps.length) return refresh()
  replacing = again
  guidedTitle = title
  selected = null
  // The landmark being placed again is drawn heavier until it is replaced.
  selectedFeature = again
  tool = 'guided'
  setToolMenu(false)
  openSheet(null)
  refresh()
}

function finishGuided() {
  dropPartials()
  tool = null
  replacing = null
  selectedFeature = null
  // Back to the measurement the prompts were for, where its value now shows.
  openSheet(panelKey ? 'guided' : 'results')
  refresh()
}

function skipStep() {
  const cur = currentStep()
  if (!cur) return
  if (doc.features[cur]) {
    pushUndo()
    delete doc.features[cur]
  }
  if (cur === replacing) replacing = null
  skipped.add(cur)
  if (!currentStep()) finishGuided()
  else refresh()
}

function defaultHeadRadius(): number {
  const F = doc.features
  if (isComplete(F, 'fh1')) return dist(F.fh1![0], F.fh1![1])
  if (isComplete(F, 's1')) return 0.7 * dist(F.s1![0], F.s1![1])
  return 0.035 * Math.max(src!.width, src!.height)
}

let lastTap = 0
function onTap(screen: Pt) {
  if (!src) return
  const p = invert(viewMat(), screen)
  const inside = p.x >= 0 && p.y >= 0 && p.x <= src.width && p.y <= src.height
  const now = performance.now()
  if (!tool) {
    if (selected !== null || selectedFeature) {
      selected = null
      selectedFeature = null
    } else if (now - lastTap < 320) fit()
    lastTap = now
    refresh()
    return
  }
  if (!inside) return
  if (tool === 'pso') {
    if ((doc.pso?.length ?? 0) >= 3) return
    pushUndo()
    ;(doc.pso ??= []).push(p)
    if (doc.pso.length === 3) {
      delete doc.psoDeg
      showPlanAgain(true)
    }
    refresh()
    return
  }
  if (tool === 'cage') {
    if (!placingCage()) {
      // A tap on a cage's disc (or near it: a disc is a few points tall on a phone) chooses it to change.
      const i = cageNear(p, 24 / view.s)
      if (i !== null && i !== cageSel) {
        cageSel = i
        cageShown = true
        refresh()
      }
      return
    }
    const cages = cagesOf()
    const last = cages[cages.length - 1]
    const fresh = !last || last.pts.length >= 4
    const pts = fresh ? [p] : [...last.pts, p]
    // Cages may not overlap: a corner that would make this one overlap another is not placed.
    const others = otherCages(-1)
    const k = cageClash(pts, others.map((o) => o.pts))
    if (k >= 0) return toast(clashText(pts.length, others[k].n))
    pushUndo()
    const g: PlannedCage = fresh ? { pts: [] } : last
    if (fresh) (doc.cages ??= []).push(g)
    g.pts.push(p)
    if (g.pts.length === 4) {
      // Which way the patient faces is settled now, so a later landmark or guess cannot turn the cage round.
      g.facing = cageFacing(g.pts) < 0 ? -1 : 1
      showPlanAgain(false)
      cageNew = false
      cageSel = cagesOf().length - 1
    }
    refresh()
    return
  }
  if (tool === 'guided') {
    const cur = currentStep()
    if (!cur) return
    pushUndo()
    if (cur === replacing) {
      // Placed again: the first tap starts it anew, as the user's own landmark.
      doc.features[cur] = []
      if (doc.auto) delete doc.auto[cur]
      replacing = null
      selectedFeature = null
    }
    const pts = doc.features[cur] ?? (doc.features[cur] = [])
    pts.push(p)
    if (FEATURE_BY_ID[cur].kind === 'circle') {
      const r = defaultHeadRadius()
      pts.push({ x: p.x + r * Math.SQRT1_2, y: p.y - r * Math.SQRT1_2 })
    }
    if (!currentStep()) finishGuided()
    else refresh()
    return
  }
  pushUndo()
  let m = doc.measures.find((x) => x.id === activeId)
  if (!m) {
    m = { id: nextId++, kind: tool, pts: [] }
    doc.measures.push(m)
    activeId = m.id
  }
  m.pts.push(p)
  if (isDone(m)) {
    selected = m.id
    activeId = null
    tool = null
  }
  refresh()
}

function deleteMeasure(id: number) {
  pushUndo()
  doc.measures = doc.measures.filter((m) => m.id !== id)
  if (selected === id) selected = null
  if (activeId === id) activeId = null
  refresh()
}

function deleteFeature(id: FeatureId) {
  if (!doc.features[id]) return
  pushUndo()
  delete doc.features[id]
  selectedFeature = null
  refresh()
}

/** Accept an automatic guess where it is: it stops being marked as a guess. */
function keepFeature(id: FeatureId) {
  if (doc.auto?.[id] === undefined) return
  pushUndo()
  delete doc.auto[id]
  refresh()
}

// ---------------------------------------------------------------- automatic guess

/**
 * Ask the detector for its best guess and place it as ordinary landmarks, to be dragged, kept or deleted. Landmarks a person
 * placed, moved or kept are left alone; guesses from an earlier run that nobody touched are replaced. A guess asked for by
 * opening a photo waits for the detector (the photo screen says how far it is) and is not placed if the user has started
 * by hand meanwhile: then the line says that Auto is ready. One asked for with Auto is placed in any case.
 */
async function runGuess() {
  if (!src || !detector || guessing || !wanted || wanted.photo !== src) return
  const photo = src
  const want = wanted
  const d = detector
  const token = ++guessToken
  guessing = true
  guessFailure = null
  readyForAuto = false
  lineDismissed = false
  refresh()
  let stage: 'download' | 'runtime' | 'start' | 'guess' = 'start'
  try {
    if (d.kind === 'device') {
      try {
        await d.device.ready
      } catch (err) {
        stage = err instanceof NotOffered ? 'start' : d.device.failedAt === 'runtime' ? 'runtime' : d.device.failedAt === 'file' ? 'download' : 'start'
        throw err
      }
    }
    if (token !== guessToken || photo !== src) return
    if (!want.manual && handEdits !== want.edits) {
      // The user started by hand while waiting: nothing is placed for them; Auto is there when they want it.
      readyForAuto = true
      return
    }
    stage = 'guess'
    findingSince = performance.now()
    refresh()
    const rec = await requestGuess(d, photo)
    if (token !== guessToken || photo !== src) return
    const got = readLabels(rec, 0.035 * Math.max(photo.width, photo.height))
    pushUndo()
    const stale = Object.keys(doc.auto ?? {}) as FeatureId[]
    for (const id of stale) delete doc.features[id]
    doc.auto = {}
    let n = 0
    for (const f of FEATURES) {
      const pts = got.features[f.id]
      if (!pts || doc.features[f.id]) continue
      doc.features[f.id] = pts
      doc.auto[f.id] = got.confidence[f.id] ?? 0
      n++
    }
    if (!n && !stale.length) undoStack.pop() // nothing changed, so there is nothing to undo
    if (wanted === want) wanted = null
    // The longer message stays longer (about 4.5 s), so that its last sentence can be read.
    if (n) toast(`${n} landmark${n > 1 ? 's' : ''} guessed. Drag to adjust; tap one to delete it. The full list is in Results.`, 4500)
    else toast('Nothing was found to place on this photo')
  } catch (err) {
    if (token === guessToken && !(err instanceof NotOffered)) guessFailure = failureText(err, stage)
  } finally {
    if (token === guessToken) {
      guessing = false
      findingSince = null
      refresh()
    }
  }
}

/** Auto, or "Try again": a guess for the photo on screen, placed even over hand work (only where nothing is placed). After a
 *  failure the detector is looked for again (a download that stopped starts again). */
function askGuess() {
  if (!src) return
  wanted = { photo: src, edits: handEdits, manual: true }
  readyForAuto = false
  lineDismissed = false
  const failedBefore = !!guessFailure || dlFailed || !!detectorProblem || !!found?.later || !detector
  guessFailure = null
  if (failedBefore && !guessing) {
    redownloaded = false
    startFinding()
    refresh()
    return
  }
  void runGuess()
}

/** Clear one group: the basic tools' measurements, or one plane's guided landmarks. */
function clearGroup(group: 'basic' | Plane) {
  pushUndo()
  if (group === 'basic') {
    doc.measures = []
    selected = null
    activeId = null
    if (tool && tool !== 'guided' && !planTool(tool)) tool = null
  } else {
    for (const f of FEATURES) if (f.plane === group) delete doc.features[f.id]
    selectedFeature = null
    skipped.clear()
    if (tool === 'guided') tool = null
  }
  refresh()
}

function clearAll() {
  if (!doc.measures.length && !Object.keys(doc.features).length && !doc.pso && !doc.cages) return
  pushUndo()
  doc.measures = []
  doc.features = {}
  delete doc.pso
  delete doc.cages
  delete doc.psoDeg
  cageSel = null
  cageNew = false
  reopen = null
  skipped.clear()
  tool = null
  activeId = null
  selected = null
  selectedFeature = null
  refresh()
}

// ---------------------------------------------------------------- pointer input

interface Handle {
  pts: Pt[]
  i: number
  measureId?: number
  feature?: FeatureId
  /** A cage's corner: the cage's place in doc.cages. */
  cage?: number
  /** For a cage's corner: the cage's change of angle when the drag began (target − measured), which it keeps. */
  keep?: number
  /** Where the point is drawn when it is kept at x (a plan's point, carried by the plan as shown); else where it is kept. */
  show?: (x: Pt) => Pt
}

/** Where a handle's point is drawn, in photo pixels. */
const shownAt = (h: Handle): Pt => (h.show ? h.show(h.pts[h.i]) : h.pts[h.i])

function hitHandle(screen: Pt, radius: number): Handle | null {
  const M = viewMat()
  let best: Handle | null = null
  let bestD = radius
  const consider = (h: Handle) => {
    const d = dist(apply(M, shownAt(h)), screen)
    if (d <= bestD) {
      // With a measuring tool out the other lines are hidden: only the measurement being placed can be grabbed (the
      // plan is opened for it, so everything else reaches the loops at the end).
      if (measureTool(tool) && (h.measureId === undefined || h.measureId !== activeId)) return
      bestD = d
      best = h
    }
  }
  // With the PSO tool out the landmarks are hidden, so only the wedge's points can be dragged (while it is open; cages
  // shown below it carry them, and a drag is carried back); while its three points go down, every tap places one (two
  // back points can be a few pixels apart).
  if (tool === 'pso') {
    if ((doc.pso?.length ?? 0) < 3 || psoCorr() > 0) return null
    const others = shownCuts()
    const show = (x: Pt) => moveThrough(others, x)
    doc.pso!.forEach((_, i) => consider({ pts: doc.pso!, i, show }))
    return best
  }
  // With the Cage tool out, the corners of the cage being changed, where they are drawn.
  if (tool === 'cage') {
    const i = cageSel
    const g = i === null ? undefined : cagesOf()[i]
    if (i === null || !g || g.pts.length < 4 || placingCage()) return null
    // A touch nearer another cage's disc is a tap that chooses that cage, not a drag of this one's corner.
    const near = cageNear(invert(M, screen), radius / view.s)
    if (near !== null && near !== i) return null
    const c = cageAt(i)
    const keep = isCage(c) && g.target !== undefined ? g.target - c.deg : undefined
    g.pts.forEach((_, j) => consider({ pts: g.pts, i: j, cage: i, keep, show: (x) => cornerShown(i, j, x) }))
    return best
  }
  // With the plan shown, the landmarks are drawn away from where they are kept: nothing is dragged until it is put back.
  if (shownCuts().length) return null
  for (const m of doc.measures) m.pts.forEach((_, i) => consider({ pts: m.pts, i, measureId: m.id }))
  for (const f of FEATURES) doc.features[f.id]?.forEach((_, i) => consider({ pts: doc.features[f.id]!, i, feature: f.id }))
  return best
}

function moveHandle(h: Handle, p: Pt) {
  if (h.cage !== undefined) return moveCorner(h.cage, h.i, p, h.keep)
  const old = h.pts[h.i]
  // A guess that has been moved is the user's landmark from then on.
  if (h.feature && doc.auto) delete doc.auto[h.feature]
  h.pts[h.i] = p
  // Dragging a femoral head's centre carries its rim point with it.
  if (h.feature && FEATURE_BY_ID[h.feature].kind === 'circle' && h.i === 0 && h.pts[1]) {
    h.pts[1] = { x: h.pts[1].x + p.x - old.x, y: h.pts[1].y + p.y - old.y }
  }
}

type Gesture =
  | { type: 'tap'; id: number; start: Pt }
  | { type: 'pan'; id: number; last: Pt }
  | { type: 'drag'; id: number; h: Handle; start: Pt; off: Pt; before: string; moved: boolean }
  | { type: 'pinch'; d0: number; m0: Pt; s0: number; tx0: number; ty0: number }

const pointers = new Map<number, Pt>()
let gesture: Gesture | null = null

const eventPos = (e: PointerEvent | WheelEvent): Pt => {
  const r = cvOverlay.getBoundingClientRect()
  return { x: e.clientX - r.left, y: e.clientY - r.top }
}

function showLoupe(at: Pt, finger: Pt) {
  loupeAt = at
  loupeEl.hidden = false
  // Sit top-left unless the finger is working there.
  loupeEl.classList.toggle('right', finger.x < W / 2 && finger.y < LOUPE + 70)
}

function endDrag() {
  if (gesture?.type !== 'drag') return
  if (gesture.moved && gesture.before !== snapshot()) pushUndo(gesture.before)
  loupeAt = null
  loupeEl.hidden = true
}

cvOverlay.addEventListener('pointerdown', (e) => {
  if (!src) return
  e.preventDefault()
  // A touch on the photo with the Tools chooser open only closes the chooser.
  if (!toolMenu.hidden) return showToolMenu(false)
  try {
    cvOverlay.setPointerCapture(e.pointerId)
  } catch {
    /* capture is a nicety; gestures still work without it */
  }
  const p = eventPos(e)
  pointers.set(e.pointerId, p)
  if (pointers.size === 2) {
    endDrag()
    const [a, b] = [...pointers.values()]
    gesture = { type: 'pinch', d0: Math.max(1, dist(a, b)), m0: mid(a, b), s0: view.s, tx0: view.tx, ty0: view.ty }
    refresh()
    return
  }
  if (pointers.size > 2) return
  const h = hitHandle(p, e.pointerType === 'mouse' ? 12 : 26)
  if (h) {
    const sp = apply(viewMat(), shownAt(h))
    gesture = { type: 'drag', id: e.pointerId, h, start: p, off: { x: sp.x - p.x, y: sp.y - p.y }, before: snapshot(), moved: false }
    if (!tool) {
      selected = h.measureId ?? null
      selectedFeature = h.feature ?? null
    }
    showLoupe(shownAt(h), p)
    refresh()
  } else {
    gesture = { type: 'tap', id: e.pointerId, start: p }
  }
})

cvOverlay.addEventListener('pointermove', (e) => {
  if (!pointers.has(e.pointerId) || !src) return
  const p = eventPos(e)
  pointers.set(e.pointerId, p)
  const g = gesture
  if (!g) return
  if (g.type === 'pinch') {
    if (pointers.size < 2) return
    const [a, b] = [...pointers.values()]
    const m = mid(a, b)
    const minS = 0.3 * Math.min(W / src.width, H / src.height)
    const s = Math.min(12, Math.max(minS, (g.s0 * dist(a, b)) / g.d0))
    const r = s / g.s0
    view.s = s
    view.tx = m.x - (g.m0.x - g.tx0) * r
    view.ty = m.y - (g.m0.y - g.ty0) * r
    requestDraw()
  } else if (g.id !== e.pointerId) {
    return
  } else if (g.type === 'drag') {
    // Ignore the small wobble of a tap so that selecting a point does not nudge it.
    if (!g.moved && dist(p, g.start) < 3) return
    g.moved = true
    let ip = invert(viewMat(), { x: p.x + g.off.x, y: p.y + g.off.y })
    // A plan's point drawn where the plan carries it is kept where that is on the photo as it is.
    if (g.h.show) ip = pullBack(g.h.show, ip, g.h.pts[g.h.i])
    ip.x = Math.min(src.width, Math.max(0, ip.x))
    ip.y = Math.min(src.height, Math.max(0, ip.y))
    moveHandle(g.h, ip)
    showLoupe(shownAt(g.h), p)
    refresh()
  } else if (g.type === 'tap') {
    if (dist(p, g.start) > 8) gesture = { type: 'pan', id: g.id, last: p }
  } else {
    view.tx += p.x - g.last.x
    view.ty += p.y - g.last.y
    g.last = p
    requestDraw()
  }
})

function pointerEnd(e: PointerEvent) {
  if (!pointers.delete(e.pointerId)) return
  const g = gesture
  if (!g) return
  if (g.type === 'pinch') {
    // Carry on panning with whichever finger is still down.
    const rest = [...pointers.entries()][0]
    gesture = rest ? { type: 'pan', id: rest[0], last: rest[1] } : null
    return
  }
  if (g.id !== e.pointerId) return
  gesture = null
  if (g.type === 'drag') {
    gesture = g
    endDrag()
    gesture = null
    // With a tool armed, a tap that happens to land on an existing point (e.g. an endplate
    // already used for a Cobb angle) still places the new point there.
    if (!g.moved && tool && e.type === 'pointerup') onTap(g.start)
    else refresh()
  } else if (g.type === 'tap' && e.type === 'pointerup') {
    onTap(g.start)
  }
}
cvOverlay.addEventListener('pointerup', pointerEnd)
cvOverlay.addEventListener('pointercancel', pointerEnd)
// A tap on the photo can open a panel, or the hint, right under the finger (the last landmark of a guided measurement
// brings its panel back). The click the browser then makes from the same touch must not land on it and press a button.
cvOverlay.addEventListener('touchend', (e) => e.preventDefault(), { passive: false })

cvOverlay.addEventListener('wheel', (e) => {
  e.preventDefault()
  zoomAt(eventPos(e), Math.exp(-e.deltaY * 0.0015))
}, { passive: false })

// The start screen scrolls by one finger when it is taller than its box (a short phone, or Credits open). This listener
// hears a finger move before the page-wide blocker below does, and keeps from the blocker the moves that scroll the
// start screen. A pull past the top or bottom edge is left to the blocker: a browser that does not keep such a pull
// inside the box (Safari before iOS 16) would drag the whole page with it. Two fingers are left to the blocker too.
const startScreen = $('empty')
let fingerStartY = 0
const oneFingerDown = (e: TouchEvent) => { if (e.touches.length === 1) fingerStartY = e.touches[0].clientY }
document.addEventListener('touchstart', oneFingerDown, { capture: true, passive: true })
document.addEventListener('touchend', oneFingerDown, { capture: true, passive: true })
document.addEventListener('touchmove', (e) => {
  if (!(e.target as Element).closest?.('#empty')) return
  // A scroll already under way cannot be cancelled, so there is nothing for the blocker to do.
  if (!e.cancelable) { e.stopPropagation(); return }
  const room = startScreen.scrollHeight - startScreen.clientHeight
  if (e.touches.length !== 1 || room <= 1) return
  const dy = e.touches[0].clientY - fingerStartY
  const pastEdge = (startScreen.scrollTop <= 0 && dy > 0) || (startScreen.scrollTop >= room - 1 && dy < 0)
  if (!pastEdge) e.stopPropagation()
}, { capture: true, passive: true })

// Stop Safari's page-level pinch and rubber-band scrolling; the sheet still scrolls.
document.addEventListener('gesturestart', (e) => e.preventDefault())
document.addEventListener('touchmove', (e) => {
  // The PSO's closing slider sits in the hint bar on the photo, and needs its drag; How to use scrolls.
  if (!(e.target as Element).closest?.('#sheet, #help, #hint input[type="range"]')) e.preventDefault()
}, { passive: false })

// ---------------------------------------------------------------- UI

function button(label: string, onClick: () => void, cls = ''): HTMLButtonElement {
  const b = document.createElement('button')
  b.textContent = label
  if (cls) b.className = cls
  b.addEventListener('click', onClick)
  return b
}

function el(tag: string, cls: string, text?: string): HTMLElement {
  const e = document.createElement(tag)
  if (cls) e.className = cls
  if (text !== undefined) e.textContent = text
  return e
}

/** "Cobb 2" style names, numbered per tool in the order they were made. */
function measureName(m: Measure): string {
  const n = doc.measures.filter((x) => x.kind === m.kind && x.id <= m.id).length
  return `${TOOL_NAME[m.kind]} ${n}`
}

/**
 * Sets what a bar holds without taking out a control that stays. A slider must not leave the page while it is in use:
 * Firefox then never ends the drag, and at the next mouse move puts back the value from before it (found 2026-12-08).
 * Controls that stay are stepped over where they are; the others are taken out, and the new ones put in around them.
 */
function setChildren(parent: HTMLElement, wanted: Node[]) {
  const keep = new Set(wanted)
  for (const c of [...parent.childNodes]) if (!keep.has(c)) c.remove()
  let at: ChildNode | null = parent.firstChild
  for (const n of wanted) {
    if (n === at) at = at.nextSibling
    else parent.insertBefore(n, at)
  }
}

function updateHint() {
  const hint = $('hint')
  const bar = $('hint-actions')
  // No slide can be under way once the sliders are out of the page: a lift that was never reported must not hold the bar.
  if (planSliding && !psoSlider.isConnected && !cageSlider.isConnected) planSliding = false
  if (planSliding && planTool(tool)) {
    const w = wedge()
    if (tool === 'pso' && isWedge(w)) $('hint-text').textContent = psoText(w)
    if (tool === 'cage' && cageSel !== null && cagesOf()[cageSel]) $('hint-text').textContent = cageText(cageSel)
    return
  }
  // Gathered here and put in place at the end (setChildren), so that a slider which stays is never taken out.
  const want: Node[] = []
  const actions = { append: (...n: Node[]) => void want.push(...n) }
  const more = $('hint-more')
  more.replaceChildren()
  hint.classList.remove('two', 'more')
  let text = ''
  if (src && tool === 'guided') {
    const cur = currentStep()
    if (cur) {
      const def = FEATURE_BY_ID[cur]
      const n = cur === replacing ? 0 : doc.features[cur]?.length ?? 0
      text = `${guidedTitle} ${steps.indexOf(cur) + 1}/${steps.length} · ${def.name}: ${def.prompts[Math.min(n, def.prompts.length - 1)]}`
      actions.append(button('Skip', skipStep), button('Done', finishGuided))
    }
  } else if (src && tool === 'pso') {
    const n = doc.pso?.length ?? 0
    const w = wedge()
    if (n < 3) {
      text = `PSO ${n + 1}/3: ${PSO_PROMPTS[n]}`
      actions.append(button('Cancel', armPso))
    } else if (!isWedge(w)) {
      text = w === 'thin' ? 'PSO: the two cuts lie on one line. Drag a back point.' : 'PSO: the wedge should open towards the back. Put the hinge at the front, both back points behind it.'
      actions.append(button('Delete', deletePso, 'danger'), button('Done', finishPlan))
    } else {
      text = psoText(w)
      // Delete beside the text, as the cage's; −, the slider, + (a degree at a time) and Done on the line below.
      hint.classList.add('two', 'more')
      more.append(button('Delete', deletePso, 'danger'))
      const stop = psoStop(psoCorr(), w.deg)
      const [less, plus] = ([['−', -1, 'One degree less'], ['+', 1, 'One degree more']] as const).map(([label, by, name]) => {
        const b = button(label, () => stepPso(by), 'step')
        b.setAttribute('aria-label', name)
        b.disabled = by < 0 ? stop === 0 : stop >= psoStops(w.deg)
        return b
      })
      psoSlider.max = String(psoStops(w.deg))
      psoSlider.value = String(stop)
      actions.append(less, psoSlider, plus, button('Done', finishPlan))
    }
  } else if (src && tool === 'cage') {
    const cages = cagesOf()
    const i = cageSel
    if (placingCage()) {
      const last = cages[cages.length - 1]
      const part = !!last && last.pts.length < 4
      const n = part ? last.pts.length : 0
      const num = part ? cages.length : cages.length + 1
      text = num === 1 ? `Cage ${n + 1}/4: ${CAGE_PROMPTS[n]}` : `Cage ${num} · ${n + 1}/4: ${CAGE_PROMPTS[n]}`
      actions.append(button('Cancel', cancelCage))
    } else if (i === null || !cages[i]) {
      text = 'Cage: tap a cage to change it, or add another'
      actions.append(button('Add', addCage), button('Done', finishPlan))
    } else {
      const c = cageAt(i)
      text = cageText(i)
      hint.classList.add('two', 'more')
      more.append(button('Add', addCage), button('Delete', () => removeCage(i), 'danger'))
      if (isCage(c)) {
        const tg = Math.round(cageTarget(i) ?? c.deg)
        cageSlider.min = String(Math.min(-10, Math.round(c.deg) - 10))
        cageSlider.max = String(Math.max(40, Math.round(c.deg) + 10))
        cageSlider.value = String(tg)
        actions.append(button('−', () => stepCage(-1), 'step'), cageSlider, button('+', () => stepCage(1), 'step'), button('Done', finishPlan))
      } else {
        actions.append(button('Done', finishPlan))
      }
    }
  } else if (src && tool && !planTool(tool) && tool !== 'guided') {
    const n = doc.measures.find((m) => m.id === activeId)?.pts.length ?? 0
    text = `${TOOL_NAME[tool]} ${n + 1}/${NEED[tool]}: ${FREE_PROMPTS[tool][n]}`
    const kind = tool
    actions.append(button('Cancel', () => armTool(kind)))
  } else if (src && selected !== null) {
    const m = doc.measures.find((x) => x.id === selected)
    if (m) {
      const id = m.id
      text = `${measureName(m)}: ${measureText(m, doc.tilt) ?? ''}`
      actions.append(button('Delete', () => deleteMeasure(id), 'danger'))
    }
  } else if (src && selectedFeature && doc.features[selectedFeature]) {
    const id = selectedFeature
    const guessed = doc.auto?.[id] !== undefined
    text = `${FEATURE_BY_ID[id].name} landmark${guessed ? ' (automatic guess)' : ''}`
    if (guessed) actions.append(button('Keep', () => keepFeature(id)))
    actions.append(button('Delete', () => deleteFeature(id), 'danger'))
  } else if (src && focus) {
    const r = sagittal().results.find((x) => x.key === focus)
    if (r) {
      text = `Showing only ${r.label}: ${formatValue(r)}`
      actions.append(button('Show all', () => {
        focus = null
        refresh()
      }))
    }
  }
  setChildren(bar, want)
  $('hint-text').textContent = text
  hint.hidden = !text
}

/** Section heading with its own Clear button. */
function sectionHead(title: string, onClear: (() => void) | null): HTMLElement {
  const head = el('div', 'sec')
  head.append(el('h3', '', title))
  if (onClear) head.append(button('Clear', onClear))
  return head
}

function renderResults() {
  const body = $('results-body')
  body.replaceChildren()
  const done = doc.measures.filter(isDone)
  if (done.length) {
    body.append(sectionHead('Measurements', () => clearGroup('basic')))
    for (const m of done) {
      const row = el('div', 'res' + (m.id === selected ? ' sel' : ''))
      const name = el('div', 'name', measureName(m))
      name.style.color = colorFor(m.id)
      const id = m.id
      row.append(name, el('div', 'val', measureText(m, doc.tilt) ?? ''), button('✕', () => deleteMeasure(id)))
      body.append(row)
    }
  }
  const sag = sagittal()
  if (plane === 'sagittal' && hasPlan()) renderPlan(body, sag)
  if (plane === 'sagittal') renderScores(body, sag)
  const shown = sag.results.filter((r) => r.plane === plane)
  const hasLandmarks = FEATURES.some((f) => f.plane === plane && doc.features[f.id])
  body.append(sectionHead(plane === 'sagittal' ? 'Sagittal parameters' : 'Coronal parameters', hasLandmarks ? () => clearGroup(plane) : null))
  if (!shown.length) {
    body.append(el('div', 'empty-note', 'None yet. Tap a measurement below to see the landmarks it needs.'))
  }
  for (const r of shown) {
    const row = el('div', 'res tap' + (r.key === focus ? ' sel' : ''))
    row.addEventListener('click', () => {
      focus = focus === r.key ? null : r.key
      selected = null
      refresh()
    })
    const name = el('div', 'name', `${r.label}`)
    if (r.note) name.append(el('small', '', r.note))
    row.append(name, el('div', 'val', formatValue(r)), el('span', ''))
    body.append(row)
  }
  renderNotYet(body, shown.length > 0)
  // Facing and age only apply to the sagittal parameters.
  $('btn-facing').hidden = plane !== 'sagittal'
  $('age-wrap').hidden = plane !== 'sagittal'
  $('btn-facing').textContent = `Facing ${sag.facing > 0 ? 'right' : 'left'}${facingOverride ? '' : ' (auto)'}`
}

/** The measures a plan is judged by: always listed when they can be measured. */
const PLAN_KEYS = ['LL', 'L4S1', 'PI-LL', 'L1PA', 'T4PA', 'TPA']
/** The pelvis's own measures, which the plan holds still. */
const PELVIS_KEYS = ['PI', 'PT', 'SS']

interface PlanStep {
  name: string
  value: string
  /** The value as Results' row shows it, where that is shorter than `value` (which is what Copy results gives). */
  row?: string
  /** A few words under the name in Results, if any. */
  note?: string
  remove: () => void
  /** Its tool, with this step to change. */
  edit: () => void
}

/** The plan's steps, each with what it does, a way to change it and a way to take it out. */
function planSteps(): PlanStep[] {
  const out: PlanStep[] = []
  const w = wedge()
  const c = psoCorr()
  // The correction where the slider stands; short of the whole wedge, the wedge it is part of.
  const of = isWedge(w) && c < w.deg - 1e-9 ? `of a ${w.deg.toFixed(1)}° wedge${c > 0 ? '' : ', not closed yet'}` : undefined
  if (isWedge(w)) out.push({ name: 'PSO correction', value: `${c.toFixed(1)}°${of ? ` ${of}` : ''}`, row: `${c.toFixed(1)}°`, note: of, remove: removePso, edit: () => editPlan('pso') })
  cagesOf().forEach((_, i) => {
    const c = cageAt(i)
    if (!isCage(c)) return
    out.push({
      name: `Cage ${i + 1}: disc angle`, value: `${c.deg.toFixed(1)}° → ${(cageTarget(i) ?? c.deg).toFixed(1)}°`,
      remove: () => removeCage(i), edit: () => editPlan(i),
    })
  })
  return out
}
/** A step of the plan as Copy results gives it. */
const stepClip = (s: PlanStep) => ({ name: `${s.name} (planned)`, short: s.name, value: s.value, note: 'the pelvis held still' })

/** What the whole plan does: each sagittal measure before and after it (those it leaves alone are skipped). */
function planChanges(before = sagittal()): { before: Result; after: Result }[] {
  const after = sagittalWith(plannedCuts())
  const out: { before: Result; after: Result }[] = []
  for (const b of before.results) {
    if (b.plane !== 'sagittal' || PELVIS_KEYS.includes(b.key)) continue
    const a = after.results.find((r) => r.key === b.key)
    if (!a || (!PLAN_KEYS.includes(b.key) && Math.abs(a.value - b.value) < 0.05)) continue
    out.push({ before: b, after: a })
  }
  return out
}

/** Results' plan section: each step, then each measure before and after the whole plan. */
function renderPlan(body: HTMLElement, before: ReturnType<typeof compute>) {
  body.append(sectionHead('Plan', removePlan))
  for (const s of planSteps()) {
    // Tapped, the step's tool comes out to change it; its ✕ takes it out.
    const row = el('div', 'res plan tap')
    row.addEventListener('click', (e) => {
      if (!(e.target as Element).closest('button')) s.edit()
    })
    const name = el('div', 'name', s.name)
    if (s.note) name.append(el('small', '', s.note))
    row.append(name, el('div', 'val', s.row ?? s.value), button('✕', s.remove))
    body.append(row)
  }
  // A plan that changes nothing yet has no "after": only its steps, and how to make it change something.
  if (!plannedCuts().length) {
    body.append(el('div', 'empty-note', 'Slide to close the wedge, or set a cage\'s angle, to see what the plan changes.'))
    return
  }
  const changes = planChanges(before)
  for (const { before: b, after: a } of changes) {
    const r = el('div', 'res plan')
    const name = el('div', 'name', b.label)
    const d = a.value - b.value
    name.append(el('small', '', `${d >= 0 ? '+' : '−'}${Math.abs(d).toFixed(b.unit === '%' ? 0 : 1)}${b.unit}`))
    r.append(name, el('div', 'val', `${formatValue(b)} → ${formatValue(a)}`), el('span', ''))
    body.append(r)
  }
  // The scores before and after: the pelvis is held still, so GAP's pelvic part is left open after the plan.
  const after = sagittalWith(plannedCuts())
  const gb = gapFromResults(before.results, age)
  const ga = gapFromResults(after.results, age, { pelvisHeld: true })
  if (gb && ga) {
    const r = el('div', 'res plan')
    const name = el('div', 'name', 'GAP score')
    name.append(el('small', '', `${gapShortWords(gb)} → ${gapShortWords(ga)}`))
    r.append(name, el('div', 'val', `${scoreText(gb)} → ${scoreText(ga)}`), el('span', ''))
    body.append(r)
  }
  const mb = before.results.find((x) => x.key === 'PI-LL')
  const ma = after.results.find((x) => x.key === 'PI-LL')
  if (mb && ma) {
    const r = el('div', 'res plan')
    r.append(el('div', 'name', 'Schwab modifiers'), el('div', 'val', `PI−LL ${schwabPILL(mb.value)} → ${schwabPILL(ma.value)}`), el('span', ''))
    body.append(r)
  }
  const note = changes.length
    ? 'After the whole plan: everything above each cut turns about its hinge; the pelvis stays where it is. The image shows the plan as far as it is shown.'
    : 'Place S1 and L1 (Guided) to see what the plan does to lordosis; the femoral heads too for PI − LL and the pelvic angles.'
  // Said only when that part really is open (it is simply 0 when it has no points now).
  const pelvicOpen = !!gb && !!ga && ga.parts.some((p) => p.id === 'RPV' && p.reason !== null)
  body.append(el('div', 'empty-note', pelvicOpen ? `${note} The pelvic part of GAP is left open after the plan, because the pelvis stays where it is.` : note))
}

/**
 * Results' Scores section, once PI is measured: the GAP score (tapped, its five parts open under it) and the Schwab
 * modifiers, from the values as measured.
 */
function renderScores(body: HTMLElement, sag: ReturnType<typeof compute>) {
  if (!sag.results.some((r) => r.key === 'PI')) return
  body.append(sectionHead('Scores', null))
  const g = gapFromResults(sag.results, age)
  const row = el('div', 'res tap score')
  const name = el('div', 'name', 'GAP score')
  const val = el('div', 'val')
  if (g) {
    val.append(scoreText(g), el('small', '', '/13'))
    name.append(el('small', '', gapWords(g)), el('small', '', gapPointsLine(g)))
    row.setAttribute('aria-expanded', String(gapOpen))
    actsAsButton(row, () => {
      gapOpen = !gapOpen
      refresh()
    })
  } else {
    // Without L1 or L4 there is no score: the row opens the page that places the pelvis and lumbar landmarks.
    val.textContent = '–'
    name.append(el('small', '', gapMissing(sag.results)))
    actsAsButton(row, () => openPanel('SET-LP', 'results'))
  }
  row.append(name, val, el('span', 'chev' + (g && gapOpen ? ' open' : ''), '›'))
  body.append(row)
  if (g && gapOpen) for (const p of g.parts) body.append(gapPartRow(p))
  const sw = schwabText(sag.results)
  if (sw) {
    const r = el('div', 'res')
    r.append(el('div', 'name', 'Schwab modifiers'), el('div', 'val', sw), el('span', ''))
    body.append(r)
  }
}

/** One part of the GAP score: its name, category and band (or why it is open), its value and its points. */
function gapPartRow(p: GapPart): HTMLElement {
  const open = p.reason !== null
  // An open part that one more thing would settle takes you to it: global tilt's page, or the age box.
  const go = open && p.id === 'RSA' ? () => openPanel('GT', 'results') : open && p.id === 'Age' ? focusAge : null
  const row = el('div', 'res part' + (go ? ' tap' : ''))
  const name = el('div', 'name', p.id === 'Age' ? p.name : `${p.name} (${p.id})`)
  name.append(el('small', '', partNote(p)))
  const pts = el('span', 'pts', scoreText(p))
  pts.setAttribute('aria-label', `${scoreText(p)} point${p.min === p.max && p.min === 1 ? '' : 's'}`)
  row.append(name, el('div', 'val', partValueText(p)), pts)
  if (go) actsAsButton(row, go)
  return row
}

/** A Results row that is tapped like a button (and works from a keyboard: Enter or Space). */
function actsAsButton(row: HTMLElement, onTap: () => void) {
  row.setAttribute('role', 'button')
  row.tabIndex = 0
  row.addEventListener('click', onTap)
  row.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return
    e.preventDefault()
    onTap()
  })
}

/** Brings the age box into view and puts the cursor in it. */
function focusAge() {
  const input = $<HTMLInputElement>('in-age')
  input.focus({ preventScroll: true })
  input.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
}

/** What the Share footer says about the plan, or nothing without one. */
function planNote(): string | undefined {
  const parts: string[] = []
  const w = wedge()
  if (isWedge(w)) {
    const W = Math.round(w.deg)
    const s = psoStop(psoCorr(), w.deg)
    parts.push(`PSO ${s >= psoStops(w.deg) ? `${W}°` : `${s}° of ${W}°`}${psoCorr() > 0 && psoClose() === 0 ? ' (not shown)' : ''}`)
  }
  const many = cagesOf().length > 1
  cagesOf().forEach((_, i) => {
    const c = cageAt(i)
    const tg = cageTarget(i)
    if (isCage(c) && tg !== null) {
      parts.push(`${many ? `cage ${i + 1} ` : ''}disc ${Math.round(c.deg)}° → ${Math.round(tg)}°${cageShown ? '' : ' (not shown)'}`)
    }
  })
  return parts.length ? `Plan: ${parts.join('; ')}. Values as shown.` : undefined
}

/** The state of a guided measurement with the current landmarks (shared by the list, the panel and Results). */
const stateOf = (def: MeasureDef): MeasureState => measureState(def, doc.features, doc.auto, skipped)
const planeOf = (def: MeasureDef): Plane => FEATURE_BY_ID[def.needs[0]].plane

const STATUS_WORDS: Record<NeedState['status'], string> = {
  placed: 'placed', guessed: 'guessed, not checked', missing: 'not placed', skipped: 'skipped',
}
const needWords = (n: NeedState) => STATUS_WORDS[n.status] + (n.optional && n.status !== 'placed' && n.status !== 'guessed' ? ' · optional' : '')

/**
 * A landmark's tag, as drawn on the image, in its state: placed (filled), guessed and not checked (outlined, with a question
 * mark), or not placed (hollow, dashed outline); a skipped one is struck through.
 */
function tagEl(n: NeedState): HTMLElement {
  const f = FEATURE_BY_ID[n.id]
  const t = el('span', `tag ${n.status} k-${f.kind}`, n.status === 'guessed' ? `${f.tag}?` : f.tag)
  t.title = `${f.short}: ${needWords(n)}`
  return t
}

const chevron = () => el('span', 'chev', '›')

/** One measurement in the Guided list: its name, its value or what it still needs, and its landmarks' tags. */
function measureRow(def: MeasureDef, values: Map<string, Result>): HTMLElement {
  const st = stateOf(def)
  const r = values.get(def.key)
  const row = button('', () => openPanel(def.key, 'guided'), 'mrow')
  row.dataset.key = def.key
  const all = st.needs.every((n) => n.status !== 'missing')
  const status = def.set
    ? el('span', st.measured ? 'mrow-val small' : 'mrow-need', st.measured ? (all ? 'all placed' : '') : needsText(st))
    : r ? el('span', 'mrow-val', formatValue(r)) : el('span', 'mrow-need', needsText(st))
  const tags = el('span', 'tags')
  if (def.set) {
    const have = st.needs.filter((n) => n.status === 'placed' || n.status === 'guessed').length
    tags.append(el('span', 'count', `${have} of ${st.needs.length} landmarks placed`))
  } else {
    for (const n of st.needs) tags.append(tagEl(n))
  }
  row.append(el('span', 'mrow-name', def.label), status, tags, chevron())
  row.setAttribute('aria-label', `${def.name}: ${r ? formatValue(r) : status.textContent || tags.textContent}`)
  return row
}

function renderGuided() {
  const def = panelKey ? MEASURE_BY_KEY[panelKey] : undefined
  if (panelKey && (!def || planeOf(def) !== plane)) panelKey = null
  $('guided-list').hidden = !!panelKey
  $('guided-panel').hidden = !panelKey
  $('plane-tabs').hidden = !!panelKey
  if (panelKey && def) return renderPanel(def)
  const body = $('guided-body')
  body.replaceChildren()
  const values = new Map(sagittal().results.map((r) => [r.key, r]))
  for (const group of MEASURE_GROUPS.filter((g) => g.plane === plane)) {
    body.append(el('h3', '', group.title))
    const list = el('div', 'mlist')
    for (const item of group.items) list.append(measureRow(item, values))
    body.append(list)
  }
  $('guided-note').textContent =
    plane === 'sagittal'
      ? 'On each endplate tap the anterior corner first. Landmarks already placed are reused.'
      : 'Tap the two ends of each line in either order. Level the photo first (Adjust): pelvic obliquity and T1 tilt are measured against horizontal.'
}

/** A measurement's own panel: its value, the landmarks it needs with their state, and a way to place what is missing. */
function renderPanel(def: MeasureDef) {
  const box = $('guided-panel')
  box.replaceChildren()
  const st = stateOf(def)
  const r = sagittal().results.find((x) => x.key === def.key)
  const head = el('div', 'p-head')
  const back = button('‹', closePanel, 'back')
  back.title = panelFrom === 'results' ? 'Back to Results' : 'Back to all measurements'
  back.setAttribute('aria-label', back.title)
  const title = el('div', 'p-title')
  title.append(el('h2', '', def.name))
  if (def.label !== def.name) title.append(el('span', 'p-key', def.label))
  head.append(back, title)
  box.append(head)
  if (r) {
    const v = el('div', 'p-val', formatValue(r))
    if (r.note) v.append(el('small', '', r.note))
    box.append(v)
  } else {
    box.append(el('p', 'p-status', def.set && st.measured ? 'Every landmark it needs is placed.' : `Not measured yet: it ${needsText(st)}.`))
  }
  if (!st.measured) {
    const n = st.toPlace.length
    const label = n === 1 ? 'Place the missing landmark' : `Place the ${n} missing landmarks`
    box.append(button(label, () => placeLandmarks(st.toPlace, def.label), 'primary wide main'))
  } else if (!def.set && r) {
    const on = focus === def.key
    box.append(button(on ? 'Show all measurements' : 'Show on the image', () => {
      focus = on ? null : def.key
      selected = null
      selectedFeature = null
      refresh()
    }, 'wide main' + (on ? ' on' : '')))
  }
  box.append(el('h3', '', 'Landmarks it needs'))
  const list = el('div', 'lms')
  for (const n of st.needs) {
    const f = FEATURE_BY_ID[n.id]
    const present = n.status === 'placed' || n.status === 'guessed'
    const line = el('div', 'lm' + (present ? ' stack' : '') + (selectedFeature === n.id ? ' sel' : ''))
    line.dataset.id = n.id
    const info = el('div', 'lm-info')
    const name = el('div', 'lm-name')
    name.append(tagEl(n), el('span', '', f.short))
    info.append(name, el('div', `lm-state ${n.status}`, needWords(n)))
    const acts = el('div', 'lm-acts')
    if (present) {
      acts.append(button('Show', () => showFeature(n.id)))
      if (n.status === 'guessed') acts.append(button('Keep', () => keepFeature(n.id)))
      acts.append(button('Place again', () => placeLandmarks([n.id], def.label, n.id)))
    } else {
      acts.append(button('Place', () => placeLandmarks([n.id], def.label)))
    }
    line.append(info, acts)
    list.append(line)
  }
  box.append(list)
  if (st.needs.some((n) => n.status === 'guessed')) {
    box.append(el('p', 'fine', 'A question mark means the automatic guess placed it and nobody has checked it: Show it, then drag it into place, Keep it, or Place it again.'))
  }
}

function openPanel(key: string, from: 'guided' | 'results') {
  if (sheet === 'guided' && !panelKey) listScroll = $('sheet').scrollTop
  panelKey = key
  panelFrom = from
  openSheet('guided')
  refresh()
  $('sheet').scrollTop = 0
}

function closePanel() {
  const from = panelFrom
  panelKey = null
  openSheet(from)
  refresh()
  $('sheet').scrollTop = from === 'guided' ? listScroll : 0
}

/** Results: the current plane's measurements that have no value yet, each with what it needs; one opens its panel. */
function renderNotYet(body: HTMLElement, anyShown: boolean) {
  const left = MEASURE_GROUPS.filter((g) => g.plane === plane).flatMap((g) => g.items)
    .filter((d) => !d.set).map(stateOf).filter((x) => !x.measured)
  if (!left.length) return
  const open = notYetOpen ?? !anyShown
  const head = button('', () => {
    notYetOpen = !open
    refresh()
  }, 'notyet-head')
  head.setAttribute('aria-expanded', String(open))
  head.append(el('span', '', `Not measured yet (${left.length})`), el('span', 'chev' + (open ? ' open' : ''), '›'))
  body.append(head)
  if (!open) return
  const list = el('div', 'mlist notyet')
  for (const x of left) {
    const row = button('', () => openPanel(x.def.key, 'results'), 'mrow compact')
    row.dataset.key = x.def.key
    row.append(el('span', 'mrow-name', x.def.label), el('span', 'mrow-need', needsText(x)), chevron())
    row.setAttribute('aria-label', `${x.def.name}: ${needsText(x)}`)
    list.append(row)
  }
  body.append(list)
}

function openSheet(id: SheetId | null) {
  // A swipe-down close still under way gives way to what is shown now (it would otherwise close a panel opened meanwhile).
  if (sheetClosing) {
    clearTimeout(sheetClosing)
    sheetClosing = 0
    $('sheet').style.transition = ''
    $('sheet').style.transform = ''
  }
  sheet = id
  // One thing at a time on the bottom bar: a panel shown closes the Tools chooser.
  if (id) setToolMenu(false)
  $('sheet').hidden = !id
  for (const s of ['adjust', 'guided', 'results'] as const) $(`sheet-${s}`).hidden = s !== id
  // A measurement's own panel belongs to one plane, so the switch is shown with the list only.
  $('plane-tabs').hidden = !(id === 'results' || (id === 'guided' && !panelKey))
}

/** Whether panel id is open, for a button that opens or closes it: one sliding away after a swipe down counts as closed. */
const sheetOpen = (id: SheetId) => sheet === id && !sheetClosing

/**
 * A panel's button: it closes its own panel, or opens it in place of another. Guided's list and Results are one thing at a
 * time with the tools: opened, they put away whatever tool is out (Adjust does not, so brightness can be set while placing
 * points). Opening or closing is decided from the state before the tap.
 */
function toggleSheet(id: SheetId) {
  if (id !== 'results' && !src) return toast('Choose a photo first')
  const open = sheetOpen(id)
  if (!open && id !== 'adjust') putAway()
  openSheet(open ? null : id)
  refresh()
}

function refresh() {
  // An isolated result that no longer exists (landmark cleared or undone) stops being isolated.
  if (focus && !sagittal().results.some((r) => r.key === focus)) focus = null
  if (selectedFeature && !doc.features[selectedFeature]) selectedFeature = null
  // A landmark that is gone is no longer anybody's guess.
  if (doc.auto) for (const id of Object.keys(doc.auto) as FeatureId[]) if (!doc.features[id]) delete doc.auto[id]
  updateHint()
  const has = !!src
  showGuessState()
  $<HTMLButtonElement>('btn-undo').disabled = !undoStack.length
  for (const id of ['btn-adjust', 'btn-clear', 'btn-share']) $<HTMLButtonElement>(id).disabled = !has
  $('btn-adjust').classList.toggle('on', sheet === 'adjust')
  // One button lit on the bottom bar. While the chooser is open it is the one thing: only Tools is lit (its own buttons
  // still mark the tool that is out underneath). Enhance waiting with no tool out lights Tools too (enhanceRefresh).
  const menu = !toolMenu.hidden
  document.querySelectorAll<HTMLElement>('#tools [data-tool]').forEach((b) => {
    const t = b.dataset.tool
    b.classList.toggle('on', (!menu || toolMenu.contains(b)) && (t === tool || (t === 'guided' && sheet === 'guided')))
  })
  $('btn-results').classList.toggle('on', !menu && sheet === 'results')
  $('btn-tools').classList.toggle('on', menu || measureTool(tool))
  document.querySelectorAll<HTMLElement>('#plane-tabs [data-plane]').forEach((b) => b.classList.toggle('on', b.dataset.plane === plane))
  $('empty').hidden = has
  enhanceRefresh()
  if (sheet === 'results') renderResults()
  if (sheet === 'guided') renderGuided()
  requestDraw()
}

let toastTimer = 0
/** A short message over the photo (and over How to use), for `ms` milliseconds. */
function toast(msg: string, ms = 2400) {
  const t = $('toast')
  t.textContent = msg
  t.hidden = false
  clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => (t.hidden = true), ms)
}

function applyTone() {
  const css = toneCss(tone)
  cvImage.style.filter = css
  cvLoupeImage.style.filter = css
}

function syncAdjustInputs() {
  $<HTMLInputElement>('in-brightness').value = String(tone.brightness)
  $<HTMLInputElement>('in-contrast').value = String(tone.contrast)
  $<HTMLInputElement>('in-tilt').value = String(doc.tilt)
  $('out-tilt').textContent = `${doc.tilt.toFixed(1)}°`
  $('btn-invert').classList.toggle('on', tone.invert)
  applyTone()
}

// ---------------------------------------------------------------- photo

async function openPhoto(file: Blob) {
  const hasWork = doc.measures.length > 0 || Object.keys(doc.features).length > 0 || !!doc.pso || !!doc.cages
  if (src && hasWork && !confirm('Replace the current photo and its measurements?')) return
  try {
    src = await loadPhoto(file)
  } catch (err) {
    toast(err instanceof Error ? err.message : 'Could not open that image')
    return
  }
  doc = { measures: [], features: {}, tilt: 0 }
  undoStack = []
  // A slide whose end was never reported holds a record of the old photo's marks: it goes with the undo list.
  psoBefore = null
  cageBefore = null
  planSliding = false
  tone = { brightness: 1, contrast: 1, invert: false }
  tool = null
  psoShown = true
  cageShown = true
  cageSel = null
  cageNew = false
  reopen = null
  activeId = null
  selected = null
  selectedFeature = null
  facingOverride = 0
  // Age belongs to the previous patient; leaving it would apply their age targets to this one.
  age = undefined
  $<HTMLInputElement>('in-age').value = ''
  steps = []
  replacing = null
  panelKey = null
  gapOpen = false
  skipped.clear()
  openSheet(null)
  syncAdjustInputs()
  refresh()
  // The stage may have changed size when the sheet closed; fit after layout settles.
  requestAnimationFrame(() => {
    resize()
    fit()
  })
  // A reply still on its way belongs to the previous photo.
  guessToken++
  guessing = false
  findingSince = null
  guessFailure = null
  readyForAuto = false
  lineDismissed = false
  wanted = found?.off ? null : { photo: src, edits: handEdits, manual: false }
  if (detector) void runGuess()
  refresh()
}

function transformPhoto(next: HTMLCanvasElement, map: (p: Pt) => Pt) {
  src = next
  for (const m of doc.measures) m.pts = m.pts.map(map)
  for (const f of FEATURES) if (doc.features[f.id]) doc.features[f.id] = doc.features[f.id]!.map(map)
  if (doc.pso) doc.pso = doc.pso.map(map)
  for (const g of cagesOf()) g.pts = g.pts.map(map)
  // Earlier snapshots refer to the old orientation (and so does a slide's record of before, if its end was never reported).
  undoStack = []
  psoBefore = null
  cageBefore = null
  planSliding = false
  fit()
  refresh()
}

const fileInput = $<HTMLInputElement>('file')
const pickPhoto = () => fileInput.click()
fileInput.addEventListener('change', () => {
  const f = fileInput.files?.[0]
  fileInput.value = ''
  if (f) void openPhoto(f)
})
$('btn-open').addEventListener('click', pickPhoto)
$('btn-open-big').addEventListener('click', pickPhoto)

document.addEventListener('paste', (e) => {
  const f = [...(e.clipboardData?.files ?? [])].find((x) => x.type.startsWith('image/'))
  if (f) void openPhoto(f)
})
stage.addEventListener('dragover', (e) => e.preventDefault())
stage.addEventListener('drop', (e) => {
  e.preventDefault()
  const f = [...(e.dataTransfer?.files ?? [])].find((x) => x.type.startsWith('image/'))
  if (f) void openPhoto(f)
})

// ---------------------------------------------------------------- wiring

// Swipe a bottom panel down to dismiss it (or tap its handle).
{
  const sheetEl = $('sheet')
  let startY = 0
  let startT = 0
  let dy = 0
  let tracking = false
  let dragging = false

  // The panel slides away, then closes; a panel opened meanwhile cancels the close (openSheet), so it is not closed with it.
  const closeSheet = () => {
    if (sheetClosing) return
    sheetEl.style.transition = 'transform 0.16s ease-in'
    sheetEl.style.transform = 'translateY(100%)'
    sheetClosing = window.setTimeout(() => {
      sheetClosing = 0
      sheetEl.style.transition = ''
      sheetEl.style.transform = ''
      openSheet(null)
      refresh()
    }, 160)
  }

  $('sheet-grab').addEventListener('click', closeSheet)

  sheetEl.addEventListener('touchstart', (e) => {
    const t = e.target as HTMLElement
    // Sliders and text fields keep their own gestures; a scrolled list scrolls first.
    tracking = e.touches.length === 1 && !t.closest('input') && (sheetEl.scrollTop <= 0 || !!t.closest('#sheet-grab'))
    dragging = false
    dy = 0
    startY = e.touches[0].clientY
    startT = performance.now()
  }, { passive: true })

  sheetEl.addEventListener('touchmove', (e) => {
    if (!tracking) return
    dy = e.touches[0].clientY - startY
    if (!dragging) {
      if (dy < -6) tracking = false // moving up: let the list scroll
      if (dy < 8) return
      dragging = true
      sheetEl.style.transition = ''
    }
    e.preventDefault()
    sheetEl.style.transform = `translateY(${Math.max(0, dy)}px)`
  }, { passive: false })

  const end = () => {
    if (!dragging) return
    dragging = false
    tracking = false
    const fast = dy > 24 && dy / (performance.now() - startT) > 0.5
    if (dy > 70 || fast) return closeSheet()
    sheetEl.style.transition = 'transform 0.16s ease-out'
    sheetEl.style.transform = ''
  }
  sheetEl.addEventListener('touchend', end)
  sheetEl.addEventListener('touchcancel', end)
}

$('btn-undo').addEventListener('click', undo)
$('btn-auto').addEventListener('click', askGuess)

// ---------------------------------------------------------------- finding a detector

const CANNOT_RUN = 'Automatic landmark guess: it cannot run in this browser. Measure with the tools as usual.'
const PRIVACY = $('note-privacy').textContent ?? ''

const hostOf = (base: string) => {
  try {
    return new URL(base).host
  } catch {
    return base
  }
}

const mb = (n: number) => `${Math.max(1, Math.round(n / 1e6))} MB`
/** The built-in detector, or the slower way's files, still downloading. */
const downloading = () => found?.published?.from === 'download' && !detectorReady && dlTotal > 0 && dlGot < dlTotal
const runtimeDownloading = () => detector?.kind === 'device' && detector.device.stage === 'runtime' && rtTotal > 0 && rtGot < rtTotal
/** Why the slower way: known from its start (while its files download), then from what it said when ready. */
const slowerReason = () => slower?.why ?? (detector?.kind === 'device' ? detector.device.why : null)
const slowerWhy = () => (slowerReason() === 'engine-failed' ? "this device's graphics chip did not pass the detector's check" : 'this browser has no WebGPU')

/** Say on the start screen what the automatic guess is doing, in plain words, with its one switch. */
function showDetector() {
  const d = detector
  const off = !!found?.off
  const size = mb(found?.published?.bytes || dlTotal || 13e6)
  let text: string
  if (off) text = 'Automatic landmark guess: off.'
  else if (d?.kind === 'device') {
    if (downloading()) text = `Automatic landmark guess: downloading the landmark detector, ${ofMB(dlGot, dlTotal)}. This happens once; it is then kept on this device.`
    else if (runtimeDownloading()) text = `Automatic landmark guess: ${slowerWhy()}, so the app is downloading what the slower way needs, ${ofMB(rtGot, rtTotal)}. This happens once.`
    else if (!detectorReady) text = d.device.stage === 'runtime' || d.device.stage === 'processor' ? 'Automatic landmark guess: getting the slower way ready…' : 'Automatic landmark guess: getting ready…'
    else if (slower) text = `Automatic landmark guess: on, the slower way: ${slowerWhy()}. A photo takes about ${slower.perPhotoS ?? 'ten'} seconds.`
    else if (d.from === 'added') text = 'Automatic landmark guess: on, with your own detector file.'
    else if (keptHere === false) text = 'Automatic landmark guess: on. This browser does not let the app keep the landmark detector, so it is downloaded again each time the app opens.'
    else text = 'Automatic landmark guess: on.'
  } else if (notOffered) text = CANNOT_RUN
  else if (detectorProblem) text = detectorProblem
  else if (dlFailed) text = 'Automatic landmark guess: the landmark detector could not be downloaded. The app tries again the next time it opens.'
  else if (found?.later) text = `Automatic landmark guess: the landmark detector (${size}) will be downloaded the next time the app opens with a connection.`
  else if (d?.kind === 'service') text = `Automatic landmark guess: on, from the detector at ${hostOf(d.base)}.`
  else if (looking) text = 'Automatic landmark guess: getting ready…'
  else text = 'Automatic landmark guess: off.'
  $('auto-text').textContent = text
  const toggle = $<HTMLButtonElement>('btn-auto-toggle')
  // One switch: off stops the download and removes the kept copy; on fetches it again. Nothing to switch where nothing can run.
  toggle.hidden = !off && !d && !dlFailed && !found?.later && !detectorProblem
  toggle.textContent = off ? 'Turn on' : 'Turn off'
  const bar = $('auto-bar')
  const dl = downloading() ? [dlGot, dlTotal] : runtimeDownloading() ? [rtGot, rtTotal] : null
  bar.hidden = !(d?.kind === 'device' && dl)
  ;(bar.querySelector('.fill') as HTMLElement).style.width = dl ? `${Math.round((100 * dl[0]) / dl[1])}%` : '0'
  $('faster').hidden = !(d?.kind === 'device' && detectorReady && slower)
  $('btn-detector-add').hidden = detectorAdded
  $('btn-detector-remove').hidden = !detectorAdded
  $('own-text').textContent = detectorAdded
    ? 'Your own detector file is kept on this device and used instead of the built-in one.'
    : 'If you have a detector file of your own, add it here. It is kept on this device and used instead of the built-in one.'
  $('note-privacy').textContent =
    d?.kind === 'device' ? 'Automatic guess is on: it is worked out on this device, and your photo is sent nowhere.'
      : d?.kind === 'service' ? `Automatic guess is on: each photo you open is sent to the detector at ${hostOf(d.base)} to find landmarks, and nowhere else.`
      : PRIVACY
}

/** The photo screen's line about the automatic guess, and the Auto button, from the state above (waiting.ts). */
function showGuessState() {
  const d = detector
  const dl = downloading() ? { what: 'detector' as const, got: dlGot, total: dlTotal } : runtimeDownloading() ? { what: 'runtime' as const, got: rtGot, total: rtTotal } : null
  const v = guessView({
    wanted: !!src && !!wanted && wanted.photo === src,
    off: !!found?.off,
    looking,
    kind: d?.kind ?? null,
    stage: d?.kind === 'device' ? (detectorReady ? 'ready' : d.device.stage) : null,
    download: dl,
    slower: d?.kind === 'device' && (slower || d.device.stage === 'runtime' || d.device.stage === 'processor') ? slower ?? { why: slowerReason(), perPhotoS: null } : null,
    finding: findingSince === null ? null : (performance.now() - findingSince) / 1000,
    byHand: !!wanted && !wanted.manual && handEdits !== wanted.edits,
    readyForAuto,
    failed: guessFailure ?? (src && wanted && !d && !looking && !notOffered && (dlFailed || detectorProblem || found?.later)
      ? dlFailed ? failureText(null, 'download') : detectorProblem ?? `Automatic guess: the landmark detector will be downloaded the next time there is a connection.`
      : null),
    cannotRun: notOffered && !d,
    dismissed: lineDismissed,
  })
  const line = $('wait-line')
  line.hidden = !v.line
  if (v.line) {
    $('wait-text').textContent = v.line.text
    $('wait-bar').hidden = v.line.progress === null
    ;($('wait-bar').querySelector('.fill') as HTMLElement).style.width = `${v.line.progress ?? 0}%`
    $('btn-wait-retry').hidden = !v.line.retry
    $('btn-wait-close').hidden = !v.line.dismiss
  }
  stage.style.setProperty('--wait-h', v.line ? `${line.offsetHeight + 8}px` : '0px')
  const auto = $<HTMLButtonElement>('btn-auto')
  auto.hidden = v.auto.hidden || !src
  auto.disabled = v.auto.disabled || !src
  auto.textContent = v.auto.label
  // how far its download is, filled behind the label
  // busy, not dead: the guess is on its way (not dimmed like a button that does nothing)
  auto.classList.toggle('busy', v.auto.disabled && !v.auto.hidden && v.auto.label !== 'Auto')
  auto.style.background = v.auto.progress === null ? '' : `linear-gradient(to right, rgba(255, 213, 74, 0.45) ${v.auto.progress}%, var(--panel-2) ${v.auto.progress}%)`
}

// While a guess runs the slower way, its seconds count on the photo screen.
setInterval(() => {
  if (findingSince !== null && slower) showGuessState()
}, 500)

/** Use what was found. A detector whose engine cannot run here gives way to a detector service, if the user runs one. */
function useDetector(f: Found) {
  if (detector !== f.detector) endDetector(detector)
  found = f
  looking = false
  detector = f.detector
  notOffered = f.notOffered
  detectorAdded = f.added
  detectorProblem = null
  detectorReady = false
  dlFailed = false
  keptHere = null
  slower = null
  const d = detector
  if (d?.kind === 'device') {
    f.published?.kept.then((k) => {
      if (detector !== d) return
      keptHere = k
      showDetector()
    })
    // the start's stages (the slower way's files, its start) are shown as they come
    const watching = setInterval(() => {
      if (detector !== d || detectorReady || d.device.stage === 'failed') return clearInterval(watching)
      showDetector()
      showGuessState()
    }, 400)
    d.device.ready.then((info) => {
      if (detector !== d) return
      detectorReady = true
      slower = info.how === 'processor' ? { why: info.why, perPhotoS: info.perPhotoS } : null
      showDetector()
      refresh()
    }, async (err) => {
      if (detector !== d) return
      detector = null
      if (err instanceof NotOffered) notOffered = true
      else if (err instanceof DetectorFileError && f.published?.from === 'store' && !redownloaded) {
        // The copy kept on this device is damaged: it is removed and the detector downloaded again, once.
        redownloaded = true
        await dropPublished()
        return startFinding()
      } else if (err instanceof DetectorFileError) detectorProblem = err.message
      else if (d.device.failedAt === 'file' && f.published?.from === 'download') dlFailed = true
      else detectorProblem = failureText(err, d.device.failedAt === 'runtime' ? 'runtime' : 'start')
      showDetector()
      refresh()
      const base = await findService()
      if (base && detector === null) {
        detector = { kind: 'service', base }
        showDetector()
        refresh()
      }
    })
  }
  showDetector()
  refresh()
  // A photo that opened before the detector was known gets its guess now.
  if (detector && src && wanted && wanted.photo === src) void runGuess()
}

let redownloaded = false
let finding: AbortController | null = null
let shownMb = -1
/** Look for a detector (and download the built-in one if it is not kept here yet), in the background. */
function startFinding() {
  finding?.abort()
  const ctl = (finding = new AbortController())
  dlGot = dlTotal = rtGot = rtTotal = 0
  looking = true
  showDetector()
  void findDetector({
    signal: ctl.signal,
    progress: (got, total, what) => {
      if (finding !== ctl) return
      if (what === 'runtime') {
        rtGot = got
        rtTotal = total
      } else {
        dlGot = got
        dlTotal = total
      }
      const now = Math.floor(got / 2.5e5)
      if (now === shownMb && got < total) return
      shownMb = now
      showDetector()
      showGuessState()
    },
  }).then((f) => {
    if (finding === ctl) useDetector(f)
  })
}

// The built-in detector is fetched once, in the background, and kept on this device; later openings read it from there.
startFinding()

$('btn-auto-toggle').addEventListener('click', async () => {
  if (found?.off) {
    await setGuessOff(false)
    toast('Automatic guess turned on')
    startFinding()
    return
  }
  finding?.abort()
  finding = null
  endDetector(detector)
  detector = null
  guessToken++
  guessing = false
  findingSince = null
  wanted = null
  await setGuessOff(true)
  useDetector({ detector: null, notOffered: false, added: detectorAdded, off: true, published: null, later: false, gpu: true })
  toast('Automatic guess turned off. What it had downloaded was removed from this device.')
})
$('btn-wait-retry').addEventListener('click', askGuess)
$('btn-wait-close').addEventListener('click', () => {
  lineDismissed = true
  refresh()
})

const detectorInput = $<HTMLInputElement>('detector-file')
$('btn-detector-add').addEventListener('click', () => detectorInput.click())
detectorInput.addEventListener('change', async () => {
  const f = detectorInput.files?.[0]
  detectorInput.value = ''
  if (!f) return
  try {
    const got = await addDetectorFile(f)
    finding?.abort()
    finding = null
    const base = { notOffered: false, added: true, off: false, published: null, later: false, gpu: true }
    useDetector({ ...base, detector: got.detector })
    toast(got.kept ? 'Detector file added and kept on this device.' : 'Detector file added for this session only: this browser would not keep it.')
  } catch (err) {
    toast(err instanceof Error ? err.message : 'That file could not be used.')
  }
})
$('btn-detector-remove').addEventListener('click', async () => {
  if (!confirm('Remove your detector file from this device? The app goes back to its built-in detector.')) return
  await removeDetectorFile()
  endDetector(detector)
  detector = null
  detectorAdded = false
  startFinding()
  toast('Your detector file was removed')
})
$('btn-clear').addEventListener('click', clearAll)
$('btn-adjust').addEventListener('click', () => toggleSheet('adjust'))
// The bottom bar's buttons first close the Tools chooser: a button worked from the keyboard (Enter or Space) makes no
// pointer event, so the chooser's close-on-touch below never runs for it. What the button then does is decided from the
// tool and the panel as they were before the tap.
$('btn-results').addEventListener('click', () => {
  setToolMenu(false)
  toggleSheet('results')
})

document.querySelectorAll<HTMLElement>('#tools [data-tool]').forEach((b) => {
  b.addEventListener('click', () => {
    const t = b.dataset.tool as ToolKind | 'guided' | 'pso' | 'cage'
    const wasOpen = setToolMenu(false)
    // Under the open chooser, the bar's PSO, Cage or Guided is not lit even when its own tool is out underneath: pressed,
    // it brings that tool back as it was (the chooser closes, nothing more), rather than putting it away. Here is the one
    // place this is decided, for a touch, a mouse and a key alike (the close-on-touch below leaves these buttons to it).
    if (wasOpen && !toolMenu.contains(b) && t === tool) return refresh()
    if (t === 'pso') return armPso()
    if (t === 'cage') return armCage()
    if (t !== 'guided') return armTool(t)
    if (tool === 'guided') {
      finishGuided()
      openSheet(null)
      refresh()
    } else {
      // The bottom bar always opens the list; a measurement's panel is reached from it. Its list puts away a tool that
      // is out (toggleSheet).
      if (!sheetOpen('guided')) panelKey = null
      toggleSheet('guided')
    }
  })
})

// ---------------------------------------------------------------- the Tools chooser

/**
 * Open or close the Tools chooser, over the Tools button and inside the screen. While it is open it is the one thing on
 * the bottom bar: an open panel closes (Adjust, Guided or Results), only Tools is lit, and the line over the photo is not
 * shown. A tool that is out stays out underneath with all it has placed, and is back as it was when the chooser closes
 * with nothing chosen.
 */
function showToolMenu(open: boolean) {
  if (!setToolMenu(open)) return
  if (open) {
    // A finger still on a plan's slider: its slide ends here, as a lifted finger ends it.
    endSlide()
    openSheet(null)
  }
  refresh()
}

/** The chooser opened or closed, and the line over the photo hidden under it, without drawing again; true if it changed. */
function setToolMenu(open: boolean): boolean {
  if (open === !toolMenu.hidden) return false
  toolMenu.hidden = !open
  // Hidden by visibility, not `hidden`: nothing moves, and the line keeps what it holds (a slider stays in the page).
  $('hint').classList.toggle('under-menu', open)
  const b = $('btn-tools')
  b.setAttribute('aria-expanded', String(open))
  if (open) {
    const room = (toolMenu.offsetParent as HTMLElement | null)?.clientWidth ?? window.innerWidth
    const left = b.offsetLeft + b.offsetWidth / 2 - toolMenu.offsetWidth / 2
    toolMenu.style.left = `${Math.max(6, Math.min(left, room - toolMenu.offsetWidth - 6))}px`
  }
  return true
}

$('btn-tools').addEventListener('click', () => {
  if (!src) return toast('Choose a photo first')
  showToolMenu(toolMenu.hidden === true)
})
// A tool chosen (its own listener puts it out, or away if it was out), then the chooser closes.
toolMenu.addEventListener('click', (e) => {
  if ((e.target as HTMLElement).closest('[data-tool]')) showToolMenu(false)
})
// A touch anywhere else closes the chooser and does what it would have done; on the photo it does nothing more. The bar's
// PSO, Cage, Guided and Results close it in their own click handlers instead (PSO, Cage and Guided know whether their
// tool is the one underneath; for Results, the tool's line does not flash back while the finger is down).
const closeOnClick = [...document.querySelectorAll<HTMLElement>('#tools > [data-tool], #btn-results')]
document.addEventListener(
  'pointerdown',
  (e) => {
    const t = e.target as Node
    if (toolMenu.hidden || t === cvOverlay || toolMenu.contains(t) || $('btn-tools').contains(t)) return
    if (closeOnClick.some((b) => b.contains(t))) return
    showToolMenu(false)
  },
  true,
)
// It is placed when it opens, so a turned screen closes it.
window.addEventListener('resize', () => showToolMenu(false))
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !toolMenu.hidden) {
    e.stopImmediatePropagation()
    showToolMenu(false)
  }
})

document.querySelectorAll<HTMLElement>('#plane-tabs [data-plane]').forEach((b) => {
  b.addEventListener('click', () => {
    plane = b.dataset.plane as Plane
    try {
      localStorage.setItem('plane', plane)
    } catch {
      /* not remembered */
    }
    refresh()
  })
})

$('btn-guided-clear').addEventListener('click', () => {
  if (!Object.keys(doc.features).length) return
  pushUndo()
  doc.features = {}
  skipped.clear()
  toast('Landmarks cleared')
  refresh()
})

$('in-brightness').addEventListener('input', (e) => {
  tone.brightness = Number((e.target as HTMLInputElement).value)
  applyTone()
})
$('in-contrast').addEventListener('input', (e) => {
  tone.contrast = Number((e.target as HTMLInputElement).value)
  applyTone()
})
$('in-tilt').addEventListener('input', (e) => {
  setTilt(Number((e.target as HTMLInputElement).value))
  $('out-tilt').textContent = `${doc.tilt.toFixed(1)}°`
  refresh()
})
$('btn-invert').addEventListener('click', () => {
  tone.invert = !tone.invert
  syncAdjustInputs()
})
$('btn-rotate').addEventListener('click', () => {
  if (!src) return
  const h = src.height
  transformPhoto(rotate90(src), (p) => ({ x: h - p.y, y: p.x }))
})
$('btn-flip').addEventListener('click', () => {
  if (!src) return
  const w = src.width
  doc.tilt = -doc.tilt
  for (const g of cagesOf()) if (g.facing) g.facing = g.facing > 0 ? -1 : 1
  transformPhoto(flipH(src), (p) => ({ x: w - p.x, y: p.y }))
  syncAdjustInputs()
})
$('btn-fit').addEventListener('click', fit)
$('btn-reset').addEventListener('click', () => {
  tone = { brightness: 1, contrast: 1, invert: false }
  setTilt(0)
  syncAdjustInputs()
  fit()
  refresh()
})

$('btn-facing').addEventListener('click', () => {
  facingOverride = facingOverride ? 0 : -sagittal().facing
  // The cages follow the photo's facing; each disc is measured anew, so the angle it was set to goes back to as measured.
  const f = sagittal().facing
  let changed = false
  for (const g of cagesOf()) {
    if (g.facing === undefined || g.facing === f) continue
    if (!changed) pushUndo()
    changed = true
    g.facing = f
    delete g.target
  }
  refresh()
})
$('in-age').addEventListener('input', (e) => {
  // "6" on the way to "65" is no age yet.
  age = validAge(Number((e.target as HTMLInputElement).value))
  refresh()
})
$('btn-copy').addEventListener('click', async () => {
  const sag = sagittal()
  // The scores (sagittal only), with " to " for a range and plain minus signs.
  const scores: { name: string; short: string; value: string; note: string }[] = []
  const g = gapFromResults(sag.results, age)
  if (g) scores.push({ name: 'GAP score', short: 'GAP', value: scoreText(g, true), note: gapClipNote(g) })
  const sw = schwabText(sag.results, true)
  if (sw) scores.push({ name: 'Schwab modifiers', short: 'Schwab', value: sw, note: '' })
  const ga = hasPlan() ? gapFromResults(sagittalWith(plannedCuts()).results, age, { pelvisHeld: true }) : null
  const plan = hasPlan()
    ? !plannedCuts().length ? planSteps().map(stepClip) : [
        ...planSteps().map((s) => ({ name: `${s.name} (planned)`, short: s.name, value: s.value, note: 'the pelvis held still' })),
        ...planChanges(sag).map(({ before: b, after: a }) => ({
          name: `${a.label} after the plan (${a.key})`, short: `${a.key} after plan`, value: formatValue(a), note: `before ${formatValue(b)}`,
        })),
        ...(g && ga
          ? [{ name: 'GAP score after the plan', short: 'GAP after plan', value: scoreText(ga, true), note: `before ${scoreText(g, true)}; ${gapClipNote(ga)}` }]
          : []),
      ]
    : []
  const results = resultsClipboard(doc, sag, measureName, [...scores, ...plan])
  if (!results) return toast('Nothing to copy yet')
  try {
    await copyResults(results)
    toast('Results copied')
  } catch {
    toast('Copy was blocked by the browser')
  }
})

const LABELS_NOTICE = 'spine-angles:labels-notice'
$('btn-labels').addEventListener('click', async () => {
  if (!src) return toast('Choose a photo first')
  const sag = sagittal()
  const id = `spine-labels-${fileStamp()}`
  const record = buildLabels({
    doc, width: src.width, height: src.height,
    facing: sag.facing, facingAuto: !facingOverride,
    skipped: [...skipped], results: sag.results,
    imageFile: `${id}.jpg`, imageId: id,
    saved: new Date().toISOString(), appVersion: __APP_VERSION__,
  })
  if (!hasLabels(record)) return toast('Place some landmarks first')
  // Unlike Share, this saves the whole photo, so say so once.
  let seen = false
  try {
    seen = localStorage.getItem(LABELS_NOTICE) === '1'
  } catch {
    // Storage unavailable: ask every time.
  }
  if (!seen) {
    const ok = confirm(
      'Save labels stores the whole photo together with the landmark positions.\n\n' +
        'Anything visible on the photo, such as a name or date, is included. Continue?',
    )
    if (!ok) return
    try {
      localStorage.setItem(LABELS_NOTICE, '1')
    } catch {
      // Not remembered; the question comes back next time.
    }
  }
  try {
    const outcome = await saveLabels(src, record)
    if (outcome === 'downloaded') toast('Photo and labels saved')
  } catch {
    toast('Could not save the labels')
  }
})

$('btn-share').addEventListener('click', async () => {
  if (!src) return
  try {
    const cuts = shownCuts()
    const photo = src
    const shown = shownSagittal()
    // The GAP score of the values the footer shows: with the plan shown, its pelvic part is left open.
    const g = gapFromResults(shown.results, age, { pelvisHeld: cuts.length > 0 })
    const outcome = await exportView({
      src, doc: shownDoc(), tone, M: viewMat(), W, H, sagittal: shown, focus, overlay: !planTool(tool),
      paint: cuts.length ? (c) => drawPieces(c, photo, cuts, 0.25) : undefined,
      decorate: doc.pso?.length || doc.cages?.length ? (c, M, k) => drawPlanMarks(c, M, k, false) : undefined,
      note: planNote(),
      items: g ? [`GAP ${scoreText(g)}`] : [],
    })
    if (outcome === 'downloaded') toast('Image saved')
  } catch {
    toast('Could not export the image')
  }
})

document.addEventListener('keydown', (e) => {
  // Typing in a field is left alone. A plan's slider is not typing: it now stays in the bar and keeps the keyboard
  // after a drag, and Ctrl+Z and Escape must still work then (its own keys, the arrows, are not handled here).
  const from = e.target as HTMLElement
  if (from.tagName === 'INPUT' && from !== psoSlider && from !== cageSlider) return
  // While a slider is being dragged no key acts on the plan beneath it (Escape would take the slider out mid-drag).
  if (planSliding) return
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault()
    undo()
  } else if (e.key === 'Escape' && tool) {
    if (tool === 'guided') finishGuided()
    else if (planTool(tool)) finishPlan()
    else armTool(tool)
  } else if ((e.key === 'Delete' || e.key === 'Backspace') && selected !== null) {
    deleteMeasure(selected)
  } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedFeature) {
    deleteFeature(selectedFeature)
  }
})

// ---------------------------------------------------------------- Enhance: local contrast along the spine

// Tools, Enhance: one finger swiped down the spine draws a strip about 2.5 vertebral bodies wide; on lifting it, the strip
// gets local contrast worked out from its own pixels (enhance.ts). Two fingers still zoom and pan. For the eye only: the
// photo, the guess, saved labels and the shared picture do not change. Enhance chosen again turns it off; a new photo,
// Rotate or Flip removes it (it belongs to the photo it was made from). Start-up may refresh before this section has run,
// so everything here waits for `enhanceReady`.
// eslint-disable-next-line no-var
var enhanceReady: boolean | undefined
/** The sagittal endplates whose lengths set the strip's width. */
const ENDPLATES: FeatureId[] = ['s1', 'l4', 'l1', 't12', 't4', 't1', 'c7', 'c2']
let enhanceArmed = false
/** The tool that was out when Enhance was chosen: choosing another one puts Enhance away. */
let enhanceWith: Tool = null
let swipe: { id: number; pts: Pt[]; start: Pt; last: Pt; client: Pt; width: number; moved: boolean } | null = null
let enhanced: { photo: HTMLCanvasElement; canvas: HTMLCanvasElement; x: number; y: number } | null = null
let replaying = false

const enhanceBtn = document.createElement('button')
enhanceBtn.dataset.tool = 'enhance'
enhanceBtn.setAttribute('role', 'menuitem')
enhanceBtn.setAttribute('aria-label', 'Enhance: swipe down the spine to bring out the vertebrae')
enhanceBtn.innerHTML =
  '<svg viewBox="0 0 24 24"><path d="M12 4a8 8 0 1 0 0 16a8 8 0 1 0 0-16z" /><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor" /></svg>Enhance'
// In the Tools chooser; on the bar if there is no chooser.
;(document.getElementById('tool-menu') ?? $('tools')).append(enhanceBtn)

/** The strip's width in photo pixels: 1.8 times the median endplate on the photo, or a quarter of the width on screen. */
function swipeWidth(): number {
  const fromPlates = stripWidthFrom(ENDPLATES.map((id) => doc.features[id] ?? []))
  return Math.max(20, Math.min(fromPlates ?? (0.25 * W) / view.s, 0.6 * Math.min(src!.width, src!.height)))
}

const enhancedShown = () => !!enhanced && enhanced.photo === src && !shownCuts().length

/** The enhanced strip on the photo; while Enhance waits for its swipe, only the swipe on the overlay. */
function enhanceDraw() {
  if (!enhanceReady || !src) return
  if (enhancedShown()) ictx.drawImage(enhanced!.canvas, enhanced!.x, enhanced!.y)
  if (!enhanceArmed) return
  octx.setTransform(dpr, 0, 0, dpr, 0, 0)
  octx.clearRect(0, 0, W, H)
  if (!swipe || swipe.pts.length < 2) return
  const M = viewMat()
  const pts = swipe.pts.map((p) => apply(M, p))
  octx.lineCap = 'round'
  octx.lineJoin = 'round'
  for (const [color, width] of [['rgba(255, 196, 0, 0.22)', swipe.width * view.s], ['rgba(255, 196, 0, 0.9)', 2]] as const) {
    octx.strokeStyle = color
    octx.lineWidth = width
    octx.beginPath()
    pts.forEach((p, i) => (i ? octx.lineTo(p.x, p.y) : octx.moveTo(p.x, p.y)))
    octx.stroke()
  }
}

/** The same in the magnifier (its context is already set to the magnified view). */
function enhanceOnto(c: CanvasRenderingContext2D) {
  if (enhanceReady && enhancedShown()) c.drawImage(enhanced!.canvas, enhanced!.x, enhanced!.y)
}

function enhanceRefresh() {
  if (!enhanceReady) return
  if (enhanced && enhanced.photo !== src) enhanced = null
  // The wait ends with the tool it was chosen with, and when Guided's or Results' panel opens (one thing at a time on the
  // bottom bar; Adjust may stay open while it waits).
  if (enhanceArmed && (!src || tool !== enhanceWith || sheet === 'guided' || sheet === 'results')) {
    enhanceArmed = false
    swipe = null
  }
  enhanceBtn.classList.toggle('on', enhanceArmed || !!enhanced)
  // Waiting with no tool out, Tools is the one lit; with a tool out, that tool's button is (PSO or Cage stay lit alone).
  if (enhanceArmed && !tool) document.getElementById('btn-tools')?.classList.add('on')
}

/** The strip along the swiped line, enhanced and kept for this photo. */
function enhanceAlong(pts: Pt[], width: number) {
  enhanceArmed = false
  const photo = src
  const box = photo && stripBox(pts, width, photo.width, photo.height)
  if (!photo || !box) {
    refresh()
    return toast('That line was off the photo')
  }
  const data = photo.getContext('2d')!.getImageData(box.x, box.y, box.w, box.h)
  const rgba = enhanceStrip(data.data, box, pts, width, Math.max(1, 0.0004 * Math.max(photo.width, photo.height)))
  const canvas = document.createElement('canvas')
  canvas.width = box.w
  canvas.height = box.h
  canvas.getContext('2d')!.putImageData(new ImageData(rgba, box.w, box.h), 0, 0)
  enhanced = { photo, canvas, x: box.x, y: box.y }
  refresh()
}

enhanceBtn.addEventListener('click', () => {
  if (!src) return toast('Choose a photo first')
  if (enhanceArmed) {
    enhanceArmed = false
    swipe = null
    return refresh()
  }
  if (enhanced && enhanced.photo === src) {
    enhanced = null
    refresh()
    return toast('Enhance off')
  }
  // The swipe is on the photo as it is: a plan that moves the picture is put back first, as for placing points.
  openPlan()
  enhanceArmed = true
  enhanceWith = tool
  refresh()
  toast('Swipe one finger down the middle of the spine, over the part you want to see')
})

// While Enhance waits, one finger on the photo draws the line; these listeners see it before the photo's own, which
// never do. A second finger means zoom or pan after all: the first is handed to the photo's own listeners.
stage.addEventListener(
  'pointerdown',
  (e) => {
    if (!enhanceReady || !enhanceArmed || !src || replaying || e.target !== cvOverlay) return
    if (document.getElementById('tool-menu')?.hidden === false) return
    if (swipe) {
      const first = swipe
      swipe = null
      replaying = true
      try {
        cvOverlay.dispatchEvent(new PointerEvent('pointerdown', {
          pointerId: first.id, clientX: first.client.x, clientY: first.client.y, pointerType: 'touch', isPrimary: true, bubbles: true, cancelable: true,
        }))
      } finally {
        replaying = false
      }
      requestDraw()
      return
    }
    e.stopPropagation()
    e.preventDefault()
    try {
      cvOverlay.setPointerCapture(e.pointerId)
    } catch {
      /* capture is a nicety */
    }
    const p = eventPos(e)
    swipe = { id: e.pointerId, pts: [invert(viewMat(), p)], start: p, last: p, client: { x: e.clientX, y: e.clientY }, width: swipeWidth(), moved: false }
    requestDraw()
  },
  true,
)
stage.addEventListener(
  'pointermove',
  (e) => {
    if (!swipe || e.pointerId !== swipe.id) return
    e.stopPropagation()
    const p = eventPos(e)
    swipe.client = { x: e.clientX, y: e.clientY }
    if (dist(p, swipe.last) < 2) return
    swipe.last = p
    swipe.moved ||= dist(p, swipe.start) > 8
    swipe.pts.push(invert(viewMat(), p))
    requestDraw()
  },
  true,
)
function swipeEnd(e: PointerEvent) {
  if (!swipe || e.pointerId !== swipe.id) return
  e.stopPropagation()
  const s = swipe
  swipe = null
  const M = viewMat()
  const onScreen = s.pts.slice(1).reduce((sum, p, i) => sum + dist(apply(M, p), apply(M, s.pts[i])), 0)
  if (e.type === 'pointerup' && s.moved && onScreen >= 40) return enhanceAlong(s.pts, s.width)
  if (e.type === 'pointerup') toast('Swipe one finger down the spine; two fingers zoom and pan')
  requestDraw()
}
stage.addEventListener('pointerup', swipeEnd, true)
stage.addEventListener('pointercancel', swipeEnd, true)
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && enhanceReady && enhanceArmed) {
    enhanceArmed = false
    swipe = null
    refresh()
  }
})
enhanceReady = true

// Temporary: which release is on screen (a phone keeps an offline copy that changes only when it is opened afresh).
$('version-tag').textContent = `v${__APP_VERSION__}`

// ---------------------------------------------------------------- How to use

// A page over the whole app, opened from the start screen or the foot of Results. Its content is in index.html, made from
// src/help.json (scripts/make_guide.mjs); here it is only opened and closed, its version filled in, and the guide copied.
// Opening it adds a step to the browser's history, so the Back gesture closes it; Done and Escape go back that step.
const help = $('help')
let helpFocus: HTMLElement | null = null
$('help-version').textContent = __APP_VERSION__

function openHelp() {
  if (!help.hidden) return
  helpFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
  help.hidden = false
  $('help-body').scrollTop = 0
  try {
    history.pushState({ spineAnglesHelp: true }, '')
  } catch {
    /* no history step: Done and Escape still close it */
  }
  $('btn-help-done').focus({ preventScroll: true })
}

/** Closed: back to what was showing, with the focus where it was. */
function hideHelp() {
  help.hidden = true
  helpFocus?.focus({ preventScroll: true })
  helpFocus = null
}

function closeHelp() {
  if (help.hidden) return
  if ((history.state as { spineAnglesHelp?: boolean } | null)?.spineAnglesHelp) history.back() // popstate hides it
  else hideHelp()
}

// A page reloaded on the help's history step starts without the page open; the step is spent.
if ((history.state as { spineAnglesHelp?: boolean } | null)?.spineAnglesHelp) history.replaceState(null, '')
window.addEventListener('popstate', () => {
  if (!help.hidden) hideHelp()
})
$('btn-help-start').addEventListener('click', openHelp)
$('btn-help-results').addEventListener('click', openHelp)
$('btn-help-done').addEventListener('click', closeHelp)
// While it is open, keys are for it alone (nothing reaches the photo beneath); Escape closes it.
window.addEventListener(
  'keydown',
  (e) => {
    if (help.hidden) return
    e.stopPropagation()
    if (e.key === 'Escape') {
      e.preventDefault()
      closeHelp()
    }
  },
  true,
)

/**
 * Copy the guide: the whole guide as text, the same as llms-full.txt, composed here from the README and src/help.json as
 * they were built into the app (loaded only now, and kept in the offline copy), with this version and its build date.
 */
async function guideText(): Promise<string> {
  const [{ llmsFullTxt }, readme, helpJson] = await Promise.all([
    import('../scripts/guide.mjs'), import('../README.md?raw'), import('./help.json'),
  ])
  return llmsFullTxt({
    readme: readme.default, help: helpJson.default, version: __APP_VERSION__, date: __BUILD_DATE__,
    exists: (path) => __GUIDE_PRESENT__.includes(path),
  })
}

$('btn-copy-guide').addEventListener('click', async () => {
  const text = guideText()
  try {
    // The text is handed over as a promise inside the tap, which Safari needs; plain text where that is not offered.
    if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
      try {
        await navigator.clipboard.write([new ClipboardItem({ 'text/plain': text.then((s) => new Blob([s], { type: 'text/plain' })) })])
        return toast('Guide copied')
      } catch {
        // Try the plain route below.
      }
    }
    await navigator.clipboard.writeText(await text)
    toast('Guide copied')
  } catch {
    toast('Could not copy')
  }
})

syncAdjustInputs()
refresh()
