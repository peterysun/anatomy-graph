# Decisions

Record each design choice: options considered, choice, why.

## P0-0
1. Merge imports into graph.json. Cheap presentation but risks treating personal answers as verified facts and cannot persist in static hosting.
2. Build an independent viewer and quiz engine. Flexible but doubles engine maintenance and can give different findings.
3. Keep plain text and schedules in a separate local deck, derive links at read time and dispatch to existing views. Moderate parser work, limited by browser storage, preserves provenance and adapts to graph changes. Chosen. Avoid external AI to keep notes private. Compare only explicit assertions, treat incomplete or ambiguous text as unchecked.

## P0-1
1. Query sources in the browser. Always current but leaks study interests and breaks offline reliability.
2. Copy the original aggregate badges. Cheap but prevents independent review of evidence.
3. Batch public records at build time and retain field-level links and OCR windows. Chosen for repeatability, offline access and privacy. Name normalization is conservative. A different wording is a review candidate, not proof of error. Never infer two-source agreement from graph text itself.

## P0-2
1. Keyword rules could be fast but would duplicate lesion logic and mishandle negation.
2. A learned ranker would need a reviewed corpus and validation before showing scores.
3. Enumerate simulator configurations, translate each hit map to signs and compare with structured input. Chosen for transparent explanations. Only penalize missing entered signs and explicitly absent predicted signs. Unreported signs are unknown. Keep variants visible and reversible. Avoid interpreting patient prose.

## P0-3
1. Hand-author cases. Easy to read but creates a second set of answers.
2. Randomly generate questions at runtime. Cheap, but reviewed content could change with every visit.
3. Freeze a deterministic set of simulation-derived cases and compare each with the engine. Chosen for reproducible review, stable choices and explicit approval. Approval must identify the exact full question, findings and options. Exclude duplicates and keep drafts out of graded decks.

## P1
The original cutaneous meshes and a registered skin map are absent. Lee et al. (PMID 18470936) emphasize overlap and variability. A hull alone cannot establish territory boundaries. Retain sourced text, defer territory drawing pending map review. Defer joint rigging until motion validation can be done. Move the complete cross-section exercise ahead because deck links now land there and labeled volumes are already local.
1. A new image viewer would duplicate coordination and mapping logic.
2. A separate fullscreen window loses synchronized camera state and complicates offline navigation.
3. Extend the existing canvas and project the affine through VP into an SVG overlay. Chosen to share voxel tests, preserve picking, and avoid changes to geometry or shading. The plane is a registration estimate.

## Tablet QA
1. Swap in smaller assets permanently. Small download but loses close-up detail and changes picking.
2. Ship decimated assets as extra downloads. Preserves the full set but increases bandwidth and offline storage.
3. Reuse full geometry and derive render-only index buffers in memory. Keep exact geometry at rest and for picking. Measure before enabling. Add pointer-type handling and undoable screen annotations independently.

## P2-2
1. Swap or warp the 3D vessels. Requires reviewed specimen meshes and could imply accuracy the model lacks.
2. Provide text-only prevalence notes. Low risk but no effect on the reasoning exercise.
3. Apply reversible edge overrides to the same tree and compare the branches downstream of a precisely named block. Chosen. Use the first arch opening for the arch scenarios, not an occlusion distal to a shared origin. Keep cerebral and sided branch results at vessel level where the model has no corresponding tissue data.

## Native packaging
1. Remote URL wrapper. Tiny, but can fail offline and couples review to live changes.
2. Rewrite in Swift. Full native capability at significant cost and duplicate medical logic.
3. Stage the static site inside a separate Capacitor project. Chosen to retain offline assets and one engine. A provisional reverse-DNS identifier and privacy manifest require owner review before signing. No account or deployment actions.

## Class notes and local AI
1. Send notes to a hosted model. Best quality, but costs money per student and puts class notes on someone's server.
2. Let the model link and state anatomy freely. Rejected: in testing a 3B model paired sartorius with the nerve named one bullet away.
3. Rules first, local model second, student last. Chosen. The model may only rephrase one line. Structures, root levels and the answer must all appear in that line or its section heading, or the card is thrown out. AI cards never enter graph.json.
Provider interface: `models()` and `complete({model,system,prompt,schema,signal})`. `Notes.use(provider)` swaps it, so an API key or server can be added without touching features. WebLLM was left out: a multi-gigabyte browser download with weaker results than Ollama, and it could not be tested here.

## Handwriting
1. Tesseract in the browser. Small and offline, but made for print, not handwriting.
2. Cloud vision API. Most accurate, needs a key, a server and uploads of student notes.
3. A local vision model through the Ollama connection already in the app. Chosen: private and free, Mac only. On the one real page tried (small, blurry, 415 px wide) Qwen3-VL-4B read most lines but invented a few ("Epi - Above" became "Tip - About it"), so the student must tick each page as checked. Text-only models accept pictures without an error, so /api/show is asked for the "vision" capability first.

## Movement verdicts
Main muscles decide, helpers only soften "lost" to "only weak helpers left". A percentage would look precise and have no source.

## Exam results that are deliberately simplified
Strength is "cannot", "weak" or "normal". Weak means at least about 40% of the main muscles' weight is affected; less is reported normal, as mild loss usually is at the bedside. One lost root never gives "cannot". The threshold is a design choice, not a published value, and needs clinical review. All injuries are treated as equally likely, which real patients are not.

## Interface
Setting: an operating theatre. Scrub teal is the complement of muscle red, so the body stays the strongest thing on screen; selection is teal for the same reason. Places are named for what a student wants to do, not for engines. Light is the default and dark is a setting. Layout ideas checked against Visible Body (system layers, isolate), Complete Anatomy (grouped tools) and visionOS (controls floating around the content); nothing was copied from them.
