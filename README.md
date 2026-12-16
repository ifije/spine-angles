# Spine Angles

Quick angle measurements on a phone photo of a spine radiograph. Take a picture of the screen, tap a few landmarks, read the angles. No DICOM files, no account, nothing to install from an app store.

<!-- generated:about begin: made from src/help.json by scripts/make_guide.mjs --write. Do not edit by hand. -->
**What it gives:** PI, PT, SS, LL and PI−LL; the L1, T4 and T1 pelvic angles (L1PA, T4PA, T1PA); the GAP score; SRS-Schwab modifiers and age-adjusted targets for PT and PI−LL; PSO and cage angles, before and after.

Made by Ifije Ohiorhenuan, MD, spine surgeon. Questions or problems: [open an issue on GitHub](https://github.com/ifije/spine-angles/issues). Issues are public: no patient pictures or details.
<!-- generated:about end -->

**Open it here: https://ifije.github.io/spine-angles/**

> Measurements made on a photograph are approximate. This is a convenience tool, not a medical device, and is not for diagnostic use.

<!-- generated:quick-start begin: made from src/help.json by scripts/make_guide.mjs --write. Do not edit by hand. -->
## Quick start

1. **Open a photo.** Tap **Photo** and take a picture of the screen, square-on, or choose one. Leave names and numbers out of the frame.
2. **Give it a second.** If the automatic guess is on, the app places the femoral heads, S1, L4 and L1 itself (the first time, it downloads its detector first). A tag with a question mark, like S1?, was placed by the app and has not been checked.
3. **Check the landmarks.** Pinch to zoom, and drag a landmark to move it. Tap one, then **Keep** (a guess that is right) or **Delete**. If the film sits tilted, straighten it with **Adjust**, then **Level**.
4. **Read the angles.** They are drawn on the picture, and **Results** has the full list. Tap a value in **Results** to show only that one on the picture.
5. **Scores.** In **Results**, on the **Sagittal** side, **Scores** shows the GAP score and the Schwab modifiers once a femoral head and S1 are placed. Tap **GAP score** for its parts (it needs L1 and L4 too). Enter the age at the foot of **Results**.
6. **Measure something else.** **Guided** lists every measurement and the landmarks it needs: tap one, then place what is missing. **Tools** has **Cobb**, **Angle**, **Slope** and **Enhance**.
7. **Try a correction.** Tap **PSO** or **Cage**, place its points, move the slider, then tap **Done**. **Results** then shows the angles before and after the plan.
8. **Take it with you.** **Share** saves or sends the picture on screen with its numbers. **Copy results**, in **Results**, copies the values as a table.
<!-- generated:quick-start end -->

## Put it on your iPhone

1. Open the link above in **Safari**.
2. Tap the Share button, then **Add to Home Screen**.
3. Open it from the home screen. It runs full-screen and keeps working with no signal.

It also works in any modern browser on Android, tablets and desktop.

After a new release, the app shows its old copy the first time it is opened afresh, and the new one the time after. The version is at the foot of **How to use** (on the start screen, and at the foot of Results).

## Privacy

Everything happens on your device. Photos are not uploaded, and no photo is kept after you close the app. The only file the app keeps is the landmark detector for the automatic guess (about 13 MB, downloaded once). **Share** and **Save labels** are the only ways a photo leaves the app, and each time you choose where it goes. (The one exception is a detector service you run yourself, described under Automatic guess: then each photo you open is sent to it.)

## Taking a good photo

- Shoot **square-on** to the monitor, or use a screenshot. A photo taken at an angle skews the measurements.
- If the film sits tilted in the photo, use **Adjust → Level** to straighten it. Measurements against vertical or horizontal (PT, SS, T1 slope, pelvic obliquity, T1 tilt) depend on this; angles between two lines (Cobb, lordosis, kyphosis) do not.
- Lengths such as SVA are not offered, because a photo has no reliable scale.

## Measuring

### Basic tools (Tools, in the bottom bar)

Tap **Tools** and choose one. Tap the one that is out again to put it away; tap anywhere else to close the chooser.

The bottom bar shows one thing at a time: opening **Guided** or **Results** puts away a tool that is out (**Undo** brings back one that was half placed), and while the Tools chooser is open the line over the photo is hidden, coming back as it was when the chooser closes.

| Tool | Taps | Gives |
|---|---|---|
| **Cobb** | Both ends of one endplate, then both ends of the other | Angle between the two lines |
| **Angle** | Arm, vertex, arm | Angle at the vertex |
| **Slope** | Two ends of a line | Angle to horizontal or vertical, whichever is nearer |

While one is out, only the measurement being placed is shown: the landmarks, the other lines and a planned PSO or cage come back when it is finished or cancelled.

### Guided measurements

Tap **Guided** and choose **Sagittal** or **Coronal**. Each measurement is listed with its value once it can be worked out, and with the landmarks it uses as small tags, the same tags that are drawn on the image (FH, S1, L4, L1, T4 …):

- a filled tag is placed;
- a tag with a question mark (`S1?`) was placed by the automatic guess and nobody has checked it yet;
- a hollow, dashed tag is not placed yet.

A measurement that cannot be worked out yet says what it is missing, for example "needs T4 body" or "needs 3 landmarks".

Tap a measurement to open its page. It lists every landmark the measurement needs, says whether each is placed, guessed or not placed, and offers what you can do with it:

- **Place** a landmark that is not there. The page closes, the bar at the bottom of the image asks for each tap, and then the page comes back with the value.
- **Place the missing landmarks** does this for all of them, in the usual order (from the hips upwards). **Skip** a landmark you cannot see; **Done** stops early. **Undo** takes back one tap at a time.
- **Show** moves the image so the landmark is in view and selects it.
- **Keep** accepts a guessed landmark where it is; its question mark goes.
- **Place again** asks for a landmark anew; the old one stays until your first tap.
- Once the measurement has a value, **Show on the image** draws only that one.

Landmarks are shared: one you place for PI is used by every measurement that needs it. The second femoral head is optional; with one head, its centre is used. If the heads overlap, tap **Skip** when the app asks for the second one.

In **Results**, **Not measured yet** lists the measurements of the current view that have no value yet and what each one needs. Tap one to open its page.

- **Sagittal:** PI, PT, SS, LL, L4–S1, PI−LL, thoracic kyphosis (T4–T12), L1 pelvic angle, T4 pelvic angle, T1 pelvic angle, global tilt, T1 slope, C2–C7 lordosis, T1S−CL.
- **Coronal:** Cobb for the proximal thoracic, main thoracic, thoracolumbar/lumbar and lumbosacral fractional curves; pelvic obliquity; T1 tilt.

On sagittal endplates, tap the **anterior corner first**; that tells the app which way the patient faces. If it guesses wrong, use the **Facing** button in Results. On coronal films the order does not matter, and sides are reported as "higher on image left/right".

Each guided result is drawn on the image where it is measured. Tap a result in **Results** to show only that one.

### Planning a PSO

Tap **PSO** in the bottom bar to plan a pedicle subtraction osteotomy on the photo.

1. Tap the **hinge**: the front of the vertebral body, where the wedge comes to a point.
2. Tap the two **back points**, where the upper and lower cuts meet the back wall of the body, in either order. Both cuts carry on straight through the posterior elements, so everything inside the wedge is taken out. The wedge angle is shown at the hinge. Drag any of the three points to adjust them. **Delete** on the bar removes the wedge; **Undo** brings it back.
3. Drag the **slider** to close the wedge. The bar counts the degrees of correction as they are added, from 0 with the wedge open up to the wedge's full angle when it is closed, for example *PSO 20° of 34°*. Tap **−** or **+** to move it one degree at a time. Everything above the wedge turns about the hinge; the pelvis and everything below stay where they are.
4. Tap **Done**. The landmarks come back, those above the wedge moved with it, and **Results** shows the *Plan* section: the PSO's correction where the slider stands (lordosis gains the same number of degrees), and LL, L4–S1, PI−LL, L1PA, T4PA and TPA (and anything else the plan changes) before and after. Until the slider is moved the correction is 0, and Results lists the wedge alone. Its **Clear** removes the plan; **✕** beside a step removes that step.

### Planning an interbody cage

Tap **Cage** in the bottom bar to change the lordosis of a disc space, as an interbody cage would. A plan can have several cages.

1. Tap the **front and back corners of the upper endplate** of the disc, then the **front and back corners of the lower endplate**. The disc's lordosis is shown in front of it.
2. Drag the **slider**, or tap **−** and **+** for one degree at a time, to set the angle the disc should have. Everything above the disc turns about the back of the disc, so the disc opens in front; the pelvis and everything below stay where they are. Posterior elements that would then overlap are drawn with the upper one on top.
3. Tap **Add** for another cage at another disc, and tap its four corners the same way. Cages cannot overlap: a corner inside another cage, or a disc that would run into one, is refused with a message.
4. To change a cage, tap its disc on the photo (or its row in Results): its slider comes back, and its corners can be dragged, even with the plan shown; a corner moved keeps the cage's change of angle. **Delete** takes out the cage being changed; the others stay. Cages are numbered in the order they were made.
5. Tap **Done**. Results shows each cage in the *Plan* section with the change it makes; tap a row to change that step, or its ✕ to take it out.

A PSO and cages can be planned on the same film: each piece of the spine turns with every cut below it, and Results shows the whole plan before and after. Once the points of a new step are placed, the plan is shown again as it was.

While the PSO or Cage tool is out, the landmarks and measurements are hidden so that only the photo and the plan are on screen. The photo itself is never changed. Because the pelvis is held still, PI, PT and SS do not change; in a patient, PT would usually fall after the correction. **Share** saves the view as it is, with a line saying what the plan shows. Choosing another tool puts the picture back as it was first, so new points land where they look. Place S1 and L1 (and the femoral heads for PI−LL and the pelvic angles) to see the numbers; the automatic guess places them for you.

### Adjusting and correcting

- **Drag** any point to refine it. A magnifier appears while you drag.
- **Pinch** to zoom, **drag** the image to pan, **double-tap** empty space to fit.
- **Undo** steps back one action at a time.
- **Clear** (top bar) removes everything. In Results, each section has its own Clear. To remove one landmark, tap it on the image and choose Delete.
- Swipe a bottom panel down to close it.

### Enhance (in Tools)

Hard-to-see vertebrae, such as T1 to T4 under the shoulders, can be brought out. Choose **Enhance** in Tools and swipe one finger down the middle of the spine, over the part you want to see; two fingers still zoom and pan. When you lift your finger, a strip about two and a half vertebral bodies wide along your line gets local contrast worked out from that strip alone (the grey levels are smoothed a little first); the rest of the photo is unchanged. Choose Enhance again to turn it off. It is for viewing only: the photo, the automatic guess, saved labels and the shared picture leave it out. A new photo, Rotate or Flip removes it.

### Getting results out

- **Share** saves or sends exactly what is on screen, with the values printed underneath. Pan or zoom first to keep a patient name out of frame.
- **Copy results** (in Results) puts the values on the clipboard as a table for Mail, Notes or Word, with plain text for everything else.

### Building a labelled set

**Save labels** (in Results) saves two files with the same name: the whole photo as loaded (JPEG, with no overlay and no brightness change) and a `.json` record of every landmark you placed. Use it to collect your own labelled films, for example to train or test automatic landmark detection.

- Each landmark is named by level and position: `S1_sup_ant`, `S1_sup_post`, `L1_sup_ant`, `T12_inf_post`, `T1_center`, `femoral_head_a_center`. The ends of coronal lines are `_l` and `_r` by image side.
- Coordinates are pixels of the saved photo, x to the right and y down. The Level rotation is recorded (`app.level_deg`) but not applied.
- Which end of an endplate is anterior comes from the Facing direction, so check **Facing** before saving.
- A landmark you skipped in a guided measurement is listed under `labels.not_visible`.
- The computed parameters are included under `measurements`.

Unlike Share, this saves the **whole photo**, including any name or date visible on it. Crop the photo before loading it if that matters. Nothing is uploaded; the files go wherever you send them from the share sheet.

### Automatic guess

The app finds the main landmarks itself and leaves the checking and correcting to you. About a second after you open a photo (a few seconds in a browser without WebGPU, see below), the femoral heads, the S1 endplate, the L4 and L1 endplates and the L1 body are placed as ordinary landmarks, and PI, PT, SS, LL, L4–S1, PI−LL and the L1 pelvic angle are shown from them.

- **Every guessed landmark is unchecked** until you move it or keep it. It carries a question mark (`S1?`) until then.
- Drag any of them into place, or tap one and choose **Delete** if it is wrong (a femoral head drawn where there is none, say) or **Keep** if it is right. Moving or keeping a landmark removes its question mark, and the angles follow. **Undo** takes back the whole guess.
- **Auto** (top bar) guesses again and replaces only the guesses you have not touched.
- In **Save labels**, a landmark left exactly where the guess put it is recorded with `"annotator": "auto"`; everything you placed, moved or kept has `null`.

**How it works.** The guess is worked out on your phone; the photo is sent nowhere. The landmark detector it needs (about 13 MB) is downloaded once, the first time the app opens, and kept on the phone; after that it is read from the phone, so the guess also works with no signal. The start screen says when it is downloading and when it is ready. A new version of the detector is downloaded once in the same way. If you open a photo before the detector is ready, a line at the top of the photo says how far the download is and the landmarks appear when it is done; if the download stops, the line says so and offers **Try again**.

**Fast with WebGPU, slower without.** With WebGPU, a graphics feature of recent browsers, the guess runs on the phone's graphics chip and takes about a second. Without it, the app runs the same network on the phone's processor: the guess is the same, it takes a few seconds (the start screen says about how many), and the first time the app also downloads what that needs, about 4 MB more, kept on the phone like the detector. On an iPhone, Safari has WebGPU from iOS 26; on iOS 17.4 to 18 it can be switched on (Settings, Apps, Safari, Advanced, Feature Flags, WebGPU). Elsewhere a current Chrome, Edge or Safari has it. The start screen's **Make it faster** says the same. Where neither way can run, the start screen says so in one line and everything else works as usual.

**Turning it off.** On the start screen, **Turn off** stops the automatic guess, stops a download in progress and removes what it had downloaded from the phone. **Turn on** downloads it again.

**Its limits.** The landmark network was trained on lateral radiographs of the lumbar spine and pelvis, and on copies of them altered to look like phone photographs of a screen (see Acknowledgements). It is meant for lateral films of a standing patient. It can be wrong, and on some photos it finds nothing. It has not been validated and is not for diagnosis: check every landmark before you use a value.

**Other detectors.** On the start screen, **Use a different detector file** lets you add a detector file of your own; it is kept on the phone and used instead of the built-in one until you remove it. A detector service that you run yourself is used only when the phone cannot run a detector: the app looks for one at the address it was loaded from, or at `?detector=http://host:port/` added to the page address (remembered; `?detector=` forgets it). It is any service that answers `GET health` with `{"service": "spine-guess"}` and `POST guess` (the photo as JPEG) with a record in the Save labels format, and each photo you open is sent to it.

## How each angle is measured

This is exactly what the app works out from the landmarks; nothing else goes into a value. Degrees are shown to one decimal, percents whole.

- **Hip axis**: the midpoint of the two femoral head centres; with one head placed (the second skipped, as when the heads overlap), that head's centre. Only the centre of each circle is used: its size changes nothing.
- **Endplate**: the line through its two tapped corners. Its **slope** is its angle to the horizontal of the photo as levelled, from −90° to 90°, positive when its front (anterior) end is lower than its back end.
- **Front** and **back** come from which way the patient faces (below).

| Measurement | Landmarks | The angle lies between | Sign |
|---|---|---|---|
| Pelvic incidence (PI) | Hip axis, S1 superior endplate | The perpendicular to the S1 endplate at its midpoint, pointing down into the sacrum, and the line from that midpoint to the hip axis | + when the hip axis lies in front of the perpendicular |
| Pelvic tilt (PT) | Hip axis, S1 superior endplate | The vertical through the hip axis and the line from the hip axis to the S1 endplate's midpoint | + when the S1 midpoint lies behind the hip axis |
| Sacral slope (SS) | S1 superior endplate | The S1 endplate and the horizontal (its slope) | + when its front end is lower |
| Lumbar lordosis L1–S1 (LL) | L1 and S1 superior endplates | The L1 and S1 superior endplates: S1's slope minus L1's | + when lordotic (the two lines meet behind the spine) |
| L4–S1 lordosis | L4 and S1 superior endplates | The L4 and S1 superior endplates: S1's slope minus L4's | + when lordotic |
| Lordosis distribution | L4, L1 and S1 superior endplates | Not an angle: L4–S1 lordosis as a percentage of L1–S1 lordosis, given only when L1–S1 lordosis is above 5° | |
| PI − LL mismatch | Hip axis, S1 and L1 superior endplates | Not an angle between two lines: PI minus LL | + when PI is larger than LL |
| Thoracic kyphosis T4–T12 (TK) | T4 superior endplate, T12 inferior endplate | The T4 superior and T12 inferior endplates: T4's slope minus T12's | + when kyphotic (the two lines meet in front of the spine) |
| L1 pelvic angle (L1PA) | Hip axis, S1 superior endplate, L1 body centre | At the hip axis: the line to the L1 body centre and the line to the S1 endplate's midpoint | + when the L1 line lies in front of the S1 line |
| T4 pelvic angle (T4PA) | Hip axis, S1 superior endplate, T4 body centre | At the hip axis: the line to the T4 body centre and the line to the S1 endplate's midpoint | + when the T4 line lies in front of the S1 line |
| T1 pelvic angle (TPA, also written T1PA) | Hip axis, S1 superior endplate, T1 body centre | At the hip axis: the line to the T1 body centre and the line to the S1 endplate's midpoint | + when the T1 line lies in front of the S1 line |
| Global tilt | Hip axis, S1 superior endplate, C7 body centre | At the S1 endplate's midpoint: the line from the hip axis through that midpoint, carried on upwards, and the line from that midpoint to the C7 body centre | + when C7 lies in front of the carried-on line |
| T1 slope | T1 superior endplate | The T1 superior endplate and the horizontal (its slope) | + when its front end is lower |
| C2–C7 lordosis | C2 and C7 inferior endplates | The C2 and C7 inferior endplates: C7's slope minus C2's | + when lordotic; a negative value is marked "kyphotic" |
| T1 slope − CL | T1 superior endplate, C2 and C7 inferior endplates | Not an angle between two lines: T1 slope minus C2–C7 lordosis | + when T1 slope is the larger |
| Proximal thoracic Cobb | Top endplate of the curve's upper end vertebra, bottom endplate of its lower end vertebra | The two endplates (see Cobb angles, below) | None: 0° to 180° |
| Main thoracic Cobb | The same, for the main thoracic curve | The two endplates (see Cobb angles, below) | None: 0° to 180° |
| Thoracolumbar/lumbar Cobb | The same, for the thoracolumbar/lumbar curve | The two endplates (see Cobb angles, below) | None: 0° to 180° |
| Lumbosacral fractional curve | Top endplate of L4 (or L3), S1 endplate | The two endplates (see Cobb angles, below) | None: 0° to 180° |
| Pelvic obliquity | The top of each iliac crest (or the sacral ala), one point on each side | The line between the two points and the horizontal | None: 0° to 90°, with the side of the image that sits higher |
| T1 tilt | T1 upper endplate (coronal) | The endplate and the horizontal | None: 0° to 90°, with the side of the image that sits higher |

**Levelling.** **Adjust → Level** turns every landmark by the Level angle before anything is measured, so the vertical and the horizontal are those of the film as levelled. It changes PT, SS, T1 slope (and so T1 slope − CL), pelvic obliquity and T1 tilt. It does not change PI, the lordoses, kyphosis, lordosis distribution, PI − LL, the pelvic angles, global tilt or the Cobb angles, which lie between lines on the film.

**Which way the patient faces.** On a sagittal endplate the corner tapped first is taken as the front; the automatic guess places its endplates the same way. Every sagittal endplate placed (S1, L4, L1, T12, T4, T1, C7, C2) votes for the side of the image its front corner is on, and the majority decides. A tie goes the way the S1 endplate's first corner points; with no endplate, or a tie and no S1, the patient is taken to face image right. **Facing** in Results turns it the other way, and back to the app's own choice when tapped again. Front and back decide the sign of every sagittal value.

**Cobb angles.** The order of the taps does not matter. Each endplate's perpendicular is pointed along the line joining the midpoints of the two endplates, and the angle between the two perpendiculars is given, so a curve beyond 90° reads as it is. If either endplate lies within 20° of that joining line (not a layout of two endplates across the spine), the acute angle between the two lines, 0° to 90°, is given instead.

**Sides on a coronal film.** A photo does not say whether a film is PA or AP, so pelvic obliquity and T1 tilt give the higher side as "higher on image left" or "higher on image right", or "level" below 0.05°.

## Reference values and scores

In **Results** (Sagittal), once PI is measured, a **Scores** section shows the GAP score and the Schwab modifiers.

- **GAP score** (Global Alignment and Proportion; Yilgor et al., *J Bone Joint Surg Am* 2017;99:1661-72). Five parts, each with its points: pelvic version (SS against the ideal 0.59 × PI + 9), lumbar lordosis (L1–S1 against the ideal 0.62 × PI + 29), lordosis distribution (L4–S1 as a share of L1–S1), global alignment (global tilt against the ideal 0.48 × PI − 15) and age (60 or over). The total runs from 0 to 13: 0 to 2 proportioned, 3 to 6 moderately disproportioned, 7 or more severely disproportioned. Tap the row to see each part with its value, its band and its points. A value is put in its band as it is displayed (degrees to one decimal, percents whole). The score needs PI, SS, L1–S1 and L4–S1.
- While global tilt (the C7 body, on a whole-spine film) or the age is missing, those parts are left open and the score is given as a range, for example 6–10. After a PSO or cage plan it is a range too: the pelvis is held still in the plan, so the pelvic part is left open, from 0 to its points now.
- **Schwab modifiers** for PI−LL and PT (Schwab et al., *Spine* 2012;37:1077-82). The SVA modifier is not given, because a photo has no scale.

**Copy results** includes both, and the score after a plan; **Share** prints the GAP score under the angles.

The small notes beside PT, PI−LL, lordosis distribution and L1PA (the Schwab modifier, the age-adjusted target once the age is entered in Results, the typical range, the expected value) are unchanged. These are aids, not recommendations; check them against your own sources before relying on them.

<!-- generated:not-there begin: made from src/help.json by scripts/make_guide.mjs --write. Do not edit by hand. -->
## When something is not there

- **No Scores block.** It is in **Results**, on the **Sagittal** side only, and appears once a femoral head and S1 are placed. With a PSO or cage plan, the **Plan** block comes first and **Scores** is under it.
- **No landmarks appeared.** The automatic guess may be off, still getting ready, or unable to run in this browser: the start screen says which. On some photos it finds nothing. If you started by hand before it was ready, tap **Auto**. Otherwise place them through **Guided**.
- **The app looks like an older version.** After a new release the app opens its old copy once more, and the new one the time after. Close it fully and open it again, twice at most. The version is at the foot of **How to use**.
- **No SVA or other lengths.** A photo has no scale, so the app gives angles only. It does not open DICOM files, and it keeps no photo or measurement once it is closed.
- **A number looks wrong.** Check the landmarks it uses (its page in **Guided** lists them) and which way the patient faces (**Facing**, in **Results**). Level the photo: angles against the vertical or the horizontal depend on it.
<!-- generated:not-there end -->

## For AI assistants

Two plain-text files describe the app for an AI assistant (a chatbot), so that it can help someone use it:

- https://ifije.github.io/spine-angles/llms.txt: a short summary, with links.
- https://ifije.github.io/spine-angles/llms-full.txt: this whole guide in one file, with the quick start and every button.

In the app, **Copy the guide** (at the foot of **How to use**) copies the same whole guide, ready to paste into an assistant. Give an assistant the guide, not the X-ray.

## For developers

```
npm install
npm run dev      # dev server, reachable from a phone on the same Wi-Fi
npm test         # measurement unit tests
npm run build    # type-check and build to dist/
npm run clean    # remove build output and caches
```

Vite and TypeScript, no backend. Pushing to `main` runs the tests and deploys to GitHub Pages. `python3 scripts/make_icons.py` regenerates the app icons. Design notes are in [PLAN.md](PLAN.md); open work is in [TODO.md](TODO.md).

The on-device detector's code (a small WebGPU engine and the landmark path that reads the network's answers) lives in `src/detector/`. It is written and tested in the detector's own repository; `python3 scripts/sync_detector.py` copies it again and lists any file that has changed (`--check` only lists). The detector file's format is described in `src/detector/file.ts`.

The built-in detector is the one file `public/detector/spine-detector-STAMP.bin` (the trained network, 12.7 MB), named by its content stamp, with `public/detector/index.json` naming it, and beside it the network's graph for the slower way (`spine-detector-STAMP.graph.onnx`, 34 kB, no weights in it: on the device the weights are unpacked from the detector file). `python3 scripts/publish_detector.py FILE` puts a new detector file (and its graph) there and removes the old one; the app then downloads the new one once. No other trained numbers are in this repository; the tests use a tiny made-up detector file.

The slower way runs ONNX Runtime Web's processor-only build (the exact version in `package.json`), copied from `node_modules` into `public/ort/` by `scripts/copy_runtime.mjs` before every build (not tracked), with its wasm also compressed. The app fetches it, and its own worker (`src/detector/cpu-worker.ts`), only on a device that cannot run the WebGPU engine, and keeps them on the device. The service worker's offline copy leaves `detector/`, `ort/` and that worker out: the app keeps them itself.

`SPINE_ANGLES_TEST_BUILD=1 npm run build` makes a build with no offline mode and no install prompt, for a host that serves the detector in pieces (`detector/index.json` can name pieces instead of one file).

## Licence

Copyright (C) 2026 Wolfray Applied Technologies, LLC.

Spine Angles is free software: you can redistribute it and/or modify it under the terms of the GNU General Public License, version 3, as published by the Free Software Foundation. It is distributed in the hope that it will be useful, but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See [LICENSE](LICENSE) for the full terms.

The "Spine Angles" name and icon are not covered by that licence.

## Contributing

Bug reports and suggestions are welcome as issues. Code contributions are not accepted without a contributor agreement in place first; see [CONTRIBUTING.md](CONTRIBUTING.md).

## Acknowledgements

The landmark network behind the automatic guess was trained on two sets of radiographs, and we thank their authors for making them available:

- **Burapha Spine Dataset (BUU-LSPINE)**, Faculty of Informatics, Burapha University, Thailand: https://services.informatics.buu.ac.th/spine/ (its lateral lumbar spine films and vertebral edge annotations). Please cite: Klinwichit P. et al., "BUU-LSPINE: A Thai Open Lumbar Spine Dataset for Spondylolisthesis Detection", *Applied Sciences* 2023, 13(15), 8646. https://doi.org/10.3390/app13158646
- **Sagittal pelvic radiographs of Chai et al.** (femoral head and sacral plate landmarks): the images, "Sagittal Pelvic Radiographs: A Dataset for Clinical Quantification of Radiographic Annotation Accuracy", figshare, https://doi.org/10.6084/m9.figshare.23820879.v1 ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)), and the annotations, "Data records for Clinical Quantification of Radiographic Annotation Accuracy", figshare, https://doi.org/10.6084/m9.figshare.23831553.v1 (CC0). Described in: Chai Y., Boudali A.M., Maes V., Walter W.L., "Clinical benchmark dataset for AI accuracy analysis: quantifying radiographic annotation of pelvic tilt", *Scientific Data* 2024, 11, 1162. https://doi.org/10.1038/s41597-024-04003-7

The network's backbone started from ImageNet-pretrained ResNet-18 weights (torchvision's ResNet-18, as provided by [segmentation_models_pytorch](https://github.com/qubvel-org/segmentation_models.pytorch)). None of these images are part of this app or repository; only the trained network is.

In a browser without WebGPU the network runs on [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) (version 1.31.1, processor-only build), Copyright (c) Microsoft Corporation, under the MIT License; its licence text is served with it (`ort/LICENSE.txt`) and at the top of its main file.

**Burapha University and the datasets' authors have not reviewed or endorsed this app.**

Inspired by [SpineForgePlanner](https://github.com/AkbulutBB/SpineForgePlanner) by Dr. Bahadır Akbulut. This project was written independently and shares no code with it.
