# TODO

See [PLAN.md](PLAN.md) for the full plan. Live at https://ifije.github.io/spine-angles/

## Setup
- [x] Review SpineForgePlanner for scope
- [x] Write plan
- [x] Plan approved; scope (measurement first) and hosting (GitHub Pages) decided
- [x] Scaffold Vite + TypeScript project, git init, `.gitignore`, `npm run clean`
- [x] Create Obsidian note in `~/Anansi/Projects/Spine Angles.md`

## Phase 1 — Quick measure
- [x] Image load (camera/library/paste/drop), downscale, EXIF orientation
- [x] The start screen scrolls by one finger when it is taller than the screen (0.11.1): it could not be moved at all, so on a short phone Credits and the detector file's section were out of reach
- [x] Canvas viewer: pinch-zoom, pan, rotate, flip, brightness/contrast/invert
- [x] Level (fine rotation) for tilted photos
- [x] What the app gives, and who made it (0.11.2): one line of what it gives (the last note on the start screen, the top of the README, `llms.txt`), the app in plain words for search results, link previews and the home screen, and the maker's name with a link to the issues page (start screen, the foot of How to use, the README). All from `src/help.json` (`gives`, `describe`, `madeBy`); the GitHub description is set by hand and must follow
- [ ] Cite the sources of the age-adjusted targets (Lafage), the expected L1PA (Hills) and the TPA figure in the README, each checked against the paper first
- [x] Geometry module with unit tests
- [x] PSO in degrees (0.11.3): the closing slider counts the degrees of correction added, from 0 to the wedge as drawn, with − and + for one degree; Results count the correction where the slider stands
- [x] Delete on the PSO's bar (0.11.5): a red Delete beside the text removes the wedge (Undo brings it back); −, the slider, + and Done on the line below, the cage bar's shape
- [x] One thing at a time on the bottom bar (0.11.6, the owner's report that the menus overlapped): one button lit; Guided and Results put away a tool that is out (Undo brings a half-placed wedge, cage or measurement back with its tool); the Tools chooser closes any panel and hides the line under it; the same from the keyboard
- [x] Loupe and draggable points
- [x] Tools: Cobb, three-point angle, slope to horizontal/vertical (under one Tools button since 0.8.1)
- [x] Undo, delete, clear
- [x] Cobb, Angle and Slope hide the other lines while one is out, as the PSO does (0.8.2)
- [x] Export annotated image; copy results
- [x] Enhance (in Tools): swipe down the spine; local contrast (CLAHE) worked out from a strip along the line, for viewing only (0.9.0)
- [x] Version tag in the corner of the image area (0.10.1), temporary
- [ ] Take the version tag out again when it is no longer needed (`#version-tag` in `index.html`, `src/style.css`, `src/main.ts`)
- [x] How to use (0.11.0): a help page in the app (start screen and the foot of Results), a quick start at the top of the README, how each angle is measured, and a guide for AI assistants (`llms.txt`, `llms-full.txt`, and Copy the guide in the app). The help text has one source, `src/help.json`; `scripts/make_guide.mjs --write` rewrites the generated blocks, and the tests fail when a button, a measurement or a screen name is not covered
- [ ] Screenshots for the quick start: none yet, because the Acknowledgements say no radiograph from the training sets is in this repository
- [ ] `AGENTS.md` for coding agents (how to build, where the measurements live, what not to touch): later

## Phase 2 — Guided sagittal workflow
- [x] Landmark prompts with skip, grouped by region
- [x] PI, PT, SS
- [x] LL, L4–S1, lordosis distribution, PI–LL
- [x] TK, T1 slope
- [x] C2–C7 lordosis, T1S–CL
- [x] TPA, L1PA, global tilt
- [x] T4 pelvic angle (T4 body placed by hand), shown with its difference from L1PA
- [x] Schwab modifiers, age-adjusted targets, Roussouly grouping by SS
- [x] Scores section in Results: the GAP score (a range while global tilt or the age is missing, and after a plan) with its five parts, and the Schwab modifiers on one line; both before and after a PSO or cage plan, in Copy results, and GAP in the shared picture (0.10.0)
- [x] Multi-curve coronal Cobb (add as many Cobb measurements as needed)

## Coronal (added after first release)
- [x] Sagittal / Coronal switch in the Guided and Results panels
- [x] Cobb per curve: proximal thoracic, main thoracic, TL/lumbar, fractional
- [x] Pelvic obliquity, T1 tilt (against horizontal, with the high side)
- [ ] Other coronal angles if wanted: clavicle angle, L4/L5 tilt, end-vertebra tilt, sacral obliquity
- [ ] Coronal balance (needs calibration, or an angle-based stand-in)

## Labelling (added 2026-11-18)
- [x] Save labels: photo plus a landmark record in the `spine-labels/1` format
- [ ] Check Save labels on a real iPhone (share sheet with two files, Save to Files)
- [ ] Reopen a saved photo and record to continue or correct it
- [ ] Option to save only the on-screen region, to keep names out of the saved photo

## Automatic guess (added 2026-11-20; on the device 2026-11-23)
- [x] Guess from a detector service the user runs: Auto button, question marks, Keep, Delete, Auto again, `"annotator": "auto"` in Save labels
- [x] On-device detector: WebGPU engine and landmark path in `src/detector/`, copied by `scripts/sync_detector.py`
- [x] Detector file format; "Add detector file" / "Remove detector file", kept on the device
- [x] Test build that finds a detector file beside the app (`SPINE_ANGLES_TEST_BUILD=1`), no offline mode
- [x] One plain line when the browser has no WebGPU
- [ ] Try the on-device guess on a real iPhone in Safari, installed and not (does Safari offer WebGPU there?)
- [x] A way to guess without WebGPU (0.5.0): the same network on the processor (ONNX Runtime Web, one thread, in a worker), its files fetched only then and kept for offline use
- [x] A photo opened before the detector is ready: a line that stays, with progress, failures with Try again, no guess over hand work
- [ ] Time the slower way on a real iPhone without WebGPU (iOS 18), and decide whether threads (cross-origin isolation headers) are worth it
- [x] The detector's code is published with the app (2026-11-23)
- [x] The trained detector is published with the app (0.4.0): downloaded once in the background, kept on the device by its stamp, works offline, replaced when a new one is published; one switch to turn it off and on; Credits on the start screen and Acknowledgements in the README
- [ ] Check the first download and offline use on a real iPhone (installed and not), and how long the first download takes there
- [x] T4 pelvic angle as a guided measurement (T4 body placed by hand)
- [x] Guided: each measurement shows the landmarks it needs, which are placed, guessed or missing, and places the missing ones
- [ ] Check L1 pelvic angle from the guess against hand-placed landmarks
- [ ] Find the T4 body automatically (needs films with the thoracic spine marked)

## Phase 3 — Install and deploy
- [x] Manifest, icons, service worker with versioned cache
- [x] Deploy to GitHub Pages (auto-deploys on push to `main`)
- [x] Smoke test in phone-emulated Chromium
- [ ] Test on a real iPhone in Safari and as a home-screen app
- [x] Reference formulas checked against their sources (2026-12-07): the Lafage age targets, L1PA = 0.5 × PI − 21 (Hills), the Schwab modifiers and the GAP score's cut-offs
- [ ] Check the TPA target (< 14°) against its source
- [ ] Choose a final name ("Spine Angles" is a working name)

## Phase 4 — Later
- [ ] Perspective straighten
- [ ] Length calibration (SVA)
- [ ] Saved cases, pre/post comparison
- [x] PSO planning: three taps for the wedge, a slider to close it, before and after in Results (0.6.0)
- [x] Interbody cage: four taps for the disc, a slider for its angle, combined with a PSO (0.7.0)
- [x] Several cages: Add, choose by tapping (photo or Results), drag corners on the plan as shown, Delete; no overlap (0.8.0)
- [ ] Other osteotomies (Smith-Petersen, opening wedge); cage height (distraction)
- [ ] Full Roussouly typing (needs lordosis apex, not just SS)
