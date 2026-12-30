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

## Astra · 2026-12-29

**Scope.** The owner promoted reading messy lecture notes with local AI to a core part of P0-0. The later Astra brief keeps the graph authoritative and the site usable offline. A model can choose a phrase from a parsed lecture line. The app blanks that exact phrase itself, so the model cannot supply an anatomy assertion in the generated card. The output belongs to the student. An unchecked draft only enters their deck after explicit selection. The Mac provider uses local Ollama. Browser inference loads only after a deliberate download action. The remote API-key and hosted providers are inert.

**Grounding.** An installed small model returned a made-up entity identifier on a simple one-line fixture. The schema now enumerates the allowed identifiers and quotations per batch. A retry can additionally constrain answers to surface forms found in the note. Independent checks bind each choice to the exact numbered line and reject additions. Two retries are the limit. Unusable output leaves the rule preview intact. No raw text, file names, patient data or graph dumps are sent to a remote model. Notes and photo OCR run locally. We exclude cloud tags and models advertising remote metadata from discovery. Users should only run a trusted local daemon.

**Design and removals.** We removed the permanently expanded muscle directory and the backlog as the main practice action. The directory is behind Browse muscles with a filter. The complete card queue still appears under Practice. We removed the independent left-side answer popup, which covered the body on portrait screens. Ask uses the space of the detail sheet until closed. The introduction no longer paints both arms or overlays the numb-skin map during the movement lesson. Skin view remains in Injure. We removed free-form question generation from the built-in note providers because checking vocabulary cannot catch a reversed claim. A compatibility path still accepts older provider cards against the exact cited line and structure. No study mode, prior reviews, card history or imported lecture was deleted.

**Learning.** A six-item set gives the learner a stopping point. A single saved order and the original scheduler allow a reload or a switch between tools. Replaying mistakes does not inflate recall history. The two simulated cases use Quick’s existing distinction and sampling criteria. The 3D comparison fixes the camera across alternatives and lists even partial differences. It uses the standard movement model. It does not predict individual anatomical variation. A counterfactual finding starts from parsed observations and reruns the existing solver. The extra six stories were written separately and never used to adjust rank weights.

**Camera and verification.** An intermittent baseline practical failure was consistent with a queued yaw update or a one-pixel disagreement between the pin survey and readback. Both now use the same containing pixel and staging cancels the old animation. The original pick assertion is unchanged. The Mac GPU test option supplements the original software run. Some Metal runs lost the body, including a single-browser run. A final context check now catches that class of failure. The offline test waits for the worker’s activated state because controllerchange can precede completion of the cache migration. The test still requires a single new cache, offline study, the optional rig, saved progress and a saved note.

**Offline.** The v19 optional study files did not change. Copy only known lazy assets under the exact registration scope. Keep the previous cache if copying fails. If a binary changes in future, take it out of the carryover list before release. The static runtime also keeps the WebLLM bundle out of the first load.

## Two ways to make cards from notes
The owner prefers real questions. A model on the Mac writes them (`Notes.draftWith`), and each one must be backed by a single line of the student's notes. The small in-browser model only picks a phrase to hide (`Notes.hideWith`). Do not replace the first with the second.

## Using textbooks
Facts come from books; wording does not. Each fact is written in the app's own words and links its source. Gray's 1918 is public domain and its passages may be shown. StatPearls is CC BY-NC-ND, so link to it and never copy its text into the app. OpenStax is CC BY 4.0 and must be credited.

## The node map stays local
Never draw the whole graph: it becomes a hairball. Connections shows one structure and its direct links from data the app already holds (nerve and artery supply, injury levels, the student's cards). It adds no medical facts. The 3D body stays primary, and the nodes are pinned to it. The heatmap is one score (`mastery`) shown on the body, on the nodes and on the Progress page.

## Study comes first
This is a study app that contains a body, not a body viewer with quizzes. Study is home. A new feature goes into one of the four places by what the student wants (study, look, injuries and diseases, my own notes), never into a new place, and should also appear as a next step on the structure it belongs to. Do not promise AI on the notes button: the good question writer needs Ollama on the student's own computer.

## Conditions
Only conditions that start at a part the 3D body already has. Every line is written in our own words from a linked page that was read, and StatPearls text is never copied. No treatment or doses. A clue in the test must never name the answer. No clinician has reviewed them: HANDOFF/review/conditions.csv is the sheet for that.

### Conditions: how they were checked
Written by AI from general knowledge. AI then compared all 1,761 statements with StatPearls passages: 17 were changed, 27 were not found. The owner, a student, then confirmed 24 and corrected 3; those carry `own`. Any future line without support carries `open`, which the app shows as "Not confirmed yet". build/condition_check.json holds the changes and the open lines. Remove a key from `open` only when a person has confirmed the line or a page states it. conditions.js is the master copy; build/conditions/part*.js are the first drafts. The passages were picked by a word search and read by AI, so "supported" does not mean a clinician agrees. This is not a clinical review. Skipped on purpose: conditions that are mostly blood counts, labs or skin, because the 3D body adds little.
