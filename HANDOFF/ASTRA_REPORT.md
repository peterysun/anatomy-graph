# Astra · branch preview

Start with [the local preview](http://127.0.0.1:8789/) or follow the [preview instructions](../README.md#astra-preview). This is a study simulator. Its predictions need expert review before clinical use.

## Try these three things

1. On a clean visit, cut the labeled nerve and watch both wrists. The right arm changes. The left gives you a reference. Choose what still works. Replay it from Settings.
2. Tap **Start today’s six**. The app alternates recall, spotting on the body and a short case, twice. It favors weak and due items. Switch away and resume. A second attempt at a missed item leaves the first score intact.
3. Use the first example in Ask. Choose **Compare the first two**, then switch between A and B. The camera holds its position while only the muscles that differ change color. Tap a muscle row for a closer look. Go back and reverse a finding to test how much the conclusion depends on it.

## Before and after

|What to look for|v19|Astra|
|---|---|---|
|The opening now shows both hands above the phone controls.|[Hidden wrists](astra/before/390-wrist.jpg)|[Both wrists](astra/after/390-wrist.jpg)|
|The cut is confined to the patient’s right. The opening nerve label stays attached when the camera turns.|[Cut](astra/before/1180-cut.jpg)|[Label](astra/after/1180-welcome.jpg) · [Cut](astra/after/1180-cut.jpg)|
|The muscle index is searchable and opens on demand. The tablet gives more height to the body.|[Tablet home](astra/before/820-home.jpg)|[Tablet home](astra/after/820-home.jpg) · [Dim lights](astra/after/1440-dim.jpg)|
|Ask uses the details area. The body stays available.|[Two panes](astra/before/820-ask.jpg)|[One pane](astra/after/820-ask.jpg)|
|A short session replaces the backlog as the main invitation.|[Practice](astra/before/390-practice.jpg)|[Practice](astra/after/390-practice.jpg) · [Spotting](astra/after/390-spot.jpg) · [Feedback](astra/after/1180-feedback.jpg)|
|Two levels can be compared at the same angle.|[Single result](astra/before/1440-ask.jpg)|[A](astra/after/1180-compare.jpg) · [B](astra/after/1180-alternate.jpg)|
|Empty scan and lab setup show the body in context.|[Scan](astra/before/1180-scan.jpg) · [Lab](astra/before/1440-lab.jpg)|[Scan](astra/after/1180-scan.jpg) · [Lab](astra/after/1440-lab.jpg)|

[Ranked audit and design alternatives](ASTRA_AUDIT.md) · [All previous views](astra/before/) · [All new views](astra/after/). The walkthrough used touch-enabled Chromium at 1180×820, 820×1180, 390×844 and 1440×900. It exercises the major screens, with separate tests for tasks deeper in a tool. The original slice capture was still loading, so the new walkthrough waits for the actual slice canvas.

## Local notes and saved study

**Notes → Import class notes** always offers a rules preview. Ollama is the first local option. An explicit download offers WebLLM on WebGPU browsers. The model picks a phrase from a parsed line. The app checks the line, graph identifier and exact answer, then builds the question by hiding those words. AI drafts are unchecked, labeled and stored only in the personal deck after acceptance. See [draft review](astra/astra-notes.png) and the [final phone feedback layout](astra/astra-phone-feedback.png). The graph, geometry and all existing binary data stayed unchanged. No hosting service, remote inference provider, account or analytics was added.

## Results

- **Baseline** had 35 of 37 checks pass on the first run. The practical pin check failed intermittently and the test environment lacked NumPy. After installing that dependency, both passed on an unchanged checkout. [Baseline log](astra/baseline.log) · [two rechecks](astra/baseline-rerun.log).
- **Checkpoints** passed [38 interface checks](astra/focus-full.log) and [42 checks after adding study and comparison](astra/study-full.log). The [final suite](astra/final.log) passed **43 of 43** with no page errors on bundled Chromium using the default software renderer. That result is local. It does not include a hosted CI run.
- **Ask** kept the original solver and thresholds. The three original sets scored 28/28, 19/20 and 15/16 first. On [six new simulated stories](tests/astra_stories.json), five ranked the intended nerve first and all six included it in the top three. These are small regression sets, not estimates of clinical accuracy.
- **Offline** passed [fresh install and a real v19 upgrade](astra/astra-offline.log). The browser reloaded without network access, kept an existing note, card history and previously downloaded animation rig, and restored the same answer after a reload.
- **Notes** passed [stub-provider and rules tests](astra/astra-notes.log). A real local qwen2.5-coder:3b run accepted [one synthetic line](astra/ollama.log) on attempt two. The test used no private notes. The browser test loaded the actual WebLLM module and verified its model entry. It did not download the weights or run WebGPU inference.

### Speed

I ran the same 1180×820 Chromium benchmark three times per version and renderer, alternating the old and new static roots. These are medians from the [paired runs](astra/paired.log). A frame means the first WebGL draw followed by a browser animation frame. Orbit is the existing twelve-frame drag test.

|Mac Chromium|v19|Astra|
|---|---:|---:|
|Metal first frame|269 ms|267 ms|
|Metal orbit|55.63 fps|56.10 fps|
|Software WebGL first frame|3,235 ms|3,004 ms|
|Software WebGL orbit|3.26 fps|3.20 fps|
|Initial transfer|12,549,349 bytes|12,577,471 bytes|

The first frame and initial transfer meet the 6 s and 13 MB limits on this Mac. The extra 28,122 bytes include the study and note logic. Metal orbit was similar. SwiftShader was slow on both versions. The original [single baseline sample](astra/baseline-perf.log) was taken under different load. A short Mac benchmark cannot establish sustained 30 fps on iPad Air.

## What failed along the way

- A cut shown on both sides made the first question misleading. One-sided highlighting and a camera that reserves space for the question worked better.
- The small Ollama model returned a fabricated identifier repeatedly. Restricting the schema to each batch's identifiers and quotations helped. The next trial changed capitalization, so the retry constrained the answer to exact surface forms. Invalid batches still fall back to the original rule cards.
- Checking CacheStorage on the first controller change was too early. Waiting for activation allowed the migration to finish before verifying it.
- The 3D canvas disappeared in some Chromium Metal runs. It also happened in a single-browser pass after deck and evidence tests. The recovery dialog warned about unsaved edits and offered a reload. That dialog blocked the remaining clicks, so the extra [Metal diagnostic](astra/metal-diagnostic.log) was stopped. The cause is unresolved. This is a reason to test long sessions on actual devices before release. The suite now checks whether the graphics context survived. A [concurrent software run](astra/software.log) exceeded the existing five-second deck-navigation timeout. That test passed in isolation as part of the next full software run. No assertion or timeout was relaxed.

## Medical provenance and limits

**New medical facts added — none.** The opening reuses the existing radial example in [review.js](../review.js), [Injury.SITES](../injury.js) and [Move](../move.js). Daily recall and spotting select eligible existing graph entries. Cases use the existing [Quick generator](../cases2.js). The comparison shows the differences between two [movement model](../move.js) predictions and the existing [Ask](../ask.js) splitter. The comparison assumes standard branching. It cannot resolve every sensory difference. No source, fact status or human review was added. The new test stories are paraphrased regression inputs for the simulator and never enter a quiz bank.

The tests cannot establish teaching effectiveness, clinical validity, real iPad frame rate, Pencil accuracy, Mobile Safari memory behavior or performance on an actual phone. The local model smoke test covers one line. No personal scans, real patient records or private lectures were used.

## Five next steps

1. Run the wrist lesson, practical pins and a long scan session on a physical iPad Air. Measure sustained orbit speed, memory pressure and Pencil hit accuracy.
2. Ask an anatomist to review partial loss, multiple supply and branch-level exceptions in the comparison view.
3. Have a clinician independently label a larger set of ambiguous vignettes and judge when Ask should abstain.
4. Watch students complete a week of daily sets. Check whether they retain missed items and whether the session length is right.
5. Exercise WebLLM end to end on supported devices, including interrupted downloads, storage eviction, airplane mode and low-memory recovery.
