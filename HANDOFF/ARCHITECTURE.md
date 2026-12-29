# Architecture

A static PWA. `index.html` holds the WebGL2 renderer and core simulator. Additional local scripts implement deck, localization, case review, slice controls and tablet features. Data files sit beside it. `build/` holds the Python scripts that produced the data (see "Build scripts" for what can be re-run).

## Run it
```
python3 -m http.server 8765    # then open http://localhost:8765
```
GitHub Pages: push the static site files to a repo root, then enable Pages on `main` / root. `.nojekyll` is already there.

## Files
| file | size | loaded | what |
|---|---|---|---|
| sense.js, skin.bin, body_maps.json | 1.9 MB | first use | skin zones, numb patches, skin map |
| move.js, rig.bin | 0.1 MB | first use | joint poses and movement verdicts |
| photos.js | small | start | handwriting: bands, cleanup, check screen |
| exam.js | small | start | Examine the patient: result table, test value, debrief |
| practical.js | small | start | Lab practical: station views, pins, answer marking |
| ui.css, mona.woff2 | 0.1 MB | start | all styling, both lighting modes, one typeface |
| shell.js | small | start | places, search, layers, direction ring, settings, practice home |
| index.html | about 100 KB | start | core app: UI, WebGL renderer, graph logic, quiz, Neuro, Slices |
| geom.bin | 10.9 MB gz | start | all body geometry (format below) |
| parts.json | 226 KB | start | one record per part (1,158 parts) |
| graph.json | 218 KB | start | knowledge graph: 251 muscles, 49 nerves, nerve parents |
| look.bin | 0.55 MB gz | start | baked per-vertex AO, fibre direction, tissue id |
| arteries.json | 37 KB | start | muscle → arterial supply (151 muscles), artery → parent |
| neuro.json / neuro.bin | 24 KB / 0.85 MB | JSON at startup, binary on Neuro tab | brain parts, sculpted cord, landmarks, root and cranial-nerve maps |
| slices.json, ct.bin, lab.bin, photo_00..05.webp | 11 MB total | metadata cached at install, images on Slices tab | Visible Human cross-sections |
| sw.js | 1 KB | — | offline cache (cache name `scope-specific, see sw.js`; slices cached on first use) |

### geom.bin (gzip, little-endian)
`u16 pos[nv*3]` (quantized: `mm = lo + pos/65535*sc`) · `i8 nor[nv*3]` (/127) · `u32 idx[ni]`. `nv`, `ni`, `lo`, `sc` are in parts.json.

### parts.json `parts[]`
`n` display name · `k` kind (`muscle` | `bone` | `nerve` | `artery` | `ctx`) · `m` graph muscle key · `nv` graph nerve key · `ar` artery key · `side` (`left` | `right` | ``) · `v [first vertex, count]` · `i [first index, count]` · `c` centroid (mm, z up) · `r` radius · flags: `sc` sculpted, `za` Z-Anatomy mesh.

### look.bin (gzip)
`u8 ao[nv]` · `i8 fib[nv*3]` · `u8 tissue[nv]` (1 muscle, 2 bone, 3 nerve, 4 cartilage, 5 tooth, 6 context muscle, 7 artery).

### graph.json
`muscles[key] = {region, nerve[], branch, facts{action,origin,insertion}, unverified{}, source: verified|ai, status{field: verified|MATCH|needs review}, sculpted}` · `nerves[key] = [muscle keys]` · `parent[nerve] = parent nerve`.
A fact can be used in a quiz only if its status is `verified` or `MATCH` (an AI-written fact that matches Gray's 1918). See `ok()`.

### arteries.json
`supply[muscle] = [artery keys]` · `src[muscle]` (which sources agree) · `parent[artery] = parent artery`.

### slices.json
`size [X,Y,Z]` (2 mm voxels; Z head→feet, Y posterior→anterior, X patient right→left) · `names{id}` · `link{id: {m,side}|{bone}|{ar}}` (label → 3D part) · `pool` (mystery-slice labels) · `affine` 4×3, maps `[z y x 1]` in 1-mm voxels to atlas mm (fitted on 50 shared bones, about 2 cm accuracy) · `photo {n, per, nx}` mosaic layout.

## index.html map (search for these headers)
- **persistent state**: `S` in localStorage `anatomygraph_v1` (`cards`, `track`, `ai`, `vars`, `mys`)
- **WebGL2 setup**: one program. `mode` 0 = draw, 1 = picking (part id written as colour). `look` toggles studio shading. `ov` > 0 = X-ray overlay pass.
- **colouring**: `partColor(k)` decides every part's colour from the current view's `paint(m,p)`, `npaint(nerve)`, `apaint(artery)`, the `HLB` highlight set and the toggles `showBones`, `showNerves`, `showArt`, `showCtx`. `recolor()` uploads the colours.
- **camera**: `cam`, `flyTo(c,r)`, `frameRegion(rg)`, `focusMuscle(m)`
- **picking**: `pick(x,y)` → part index, then `onTap(k)`
- **graph helpers**: `M()`, `family(nerve)` (nerve + branches), `musclesOf(nerve)`, `nervesOf(m)`, `siblings(m)`
- **views**: `setView(v)` → `renderExplore`, `renderCut` (+ `renderBlock` for arteries), quiz (`nextCard`, `renderQuiz`, `renderLoc`), `renderNeuro`, `renderSlices`, `renderProgress`
- **cards**: `buildCards()` makes cards from the graph per track (nursing / premed / pa). Leitner boxes `BOX=[0,1,3,7,16,35]` days.
- **NEURO**: `muscleStatus(c,m,side)` is the lesion engine (UMN/LMN/partial for cortex, capsule, midbrain, pons, medulla, hemicord, complete cord, root). `simulate(c)` → `{hit: Map(partIndex → status), n, findings}`. `describe()` writes the findings. `lesionPath()` draws the pathway. `mRoots(m)` uses `nerveRoots(n)`, which applies plexus variants.
- **ADDED FEATURES**: `blockArtery(a)`; `VARS` and `variantFx(nerve)`; `discRoots`, `simulateDisc` (disc → root/cord configs); `ankiRows`, `saveFile` (uses the viewer's downloads capability when present, otherwise a blob link).
- **SLICES**: `loadSlices`, `sliceImage`, `jumpToPart(k)` (3D → slice), slice click → 3D highlight, `nextMystery` / `answerMystery`.

## Build scripts (`build/`)
They record exactly how each data file was made. Several read inputs that are **not** in this zip (Z-Anatomy FBX files, the Visible Human volumes, cached Wikidata/Wikipedia pulls, the original BodyParts3D export), so treat them as reference unless you fetch those inputs again. Paths are absolute to the original machine (`/home/claude/...`).
- `fbxread.py` binary FBX reader · `za_match.py`, `za_warp.py` register Z-Anatomy onto our skeleton (global similarity, per-bone ICP, inverse-distance displacement field; median error 1.4 mm) · `za_parts.py` muscles, nerves, arteries from Z-Anatomy
- `subset.py` assembles geom.bin + parts.json · `build_graph.py` graph.json · `look_bake.py` look.bin (re-runnable from the app files alone)
- `art_wd.py`, `art_wiki.py`, `art_build.py` arteries.json · `slices_build.py` the slice data · `gray_check.py` the Gray's 1918 matcher · `sculpt.py`, `nerves.py` legacy sculpts and schematic nerves

## Known limitations (be honest about these in the UI)
- 13 small muscles are still sculpted from bone landmarks (perineal muscles, stapedius, tensor tympani, auricular, styloglossus, palatoglossus, palmaris brevis, psoas minor, articularis genus).
- 12 nerves are schematic tubes (small rami, phrenic, ansa cervicalis, subcostal, etc.).
- The spinal cord is sculpted. Root levels are textbook ranges.
- Arterial supply covers 151 of 251 muscles. Collaterals are only those listed.
- 449 status entries are excluded from direct fact quizzes. 352 are AI keyword matches against Gray’s 1918 and need review.
- Slices come from a different body than the 3D model (about 2 cm mapping error when a structure has no label).
- Sensory deficits are text only. There are no dermatome maps yet.

### Personal deck
deck.js runs before the main script and uses the existing globals after startup. Deck.open builds an in-memory alias index from G, AJ, NJ and SJ. Deck.parse turns pasted or file text into personal cards. Deck.show dispatches to the original views. A separate localStorage key anatomygraph_deck_v1 and JSON backups contain {version:1,cards:[{front,back,schedule?}]}. Schedules use the graph Leitner intervals. Imports merge exact front/back pairs, retaining existing schedules. Links, comparisons and coverage are derived on each load. No AI or external importer. Neuro and slice binaries stay lazy. The first visit to each heavy view requires connectivity.

### Field evidence
muscles[m].audit[field] carries prior, sources[], agree and optionally gray, a key into gzip JSON evidence.bin. src maps record names to revision or entity links. Two named term matches can retain verified status. MATCH requires both a previous match and a reproduced 1918 match with passage. Other statuses are needs review. build/audit.py is the final graph writer. Reapply after regenerating the legacy graph. Never ship raw output from build_graph.py directly. The legacy graph scripts still depend on non-distributed upstream inputs. QA checks every eligible field and the exported answer set.

### Reasoning and slices
Localize.configs enumerates brain, cord, root, disc and peripheral candidates. Localize.predict returns signs and the part hit map. Localize.rank accepts sign keys, with ! for an explicit negative, and returns the top five. Variant settings invalidate the prediction cache. Cases.generate uses standard anatomy, removes duplicate findings, and orders distractors by overlap in modeled signs. Cases.open is a draft viewer only. The clinical cases and all individual answers need human review before introduction to graded decks.
SliceTools.install attaches input and practice controls after renderSlices. SliceTools.project projects slice corners through SJ.affine and the same VP matrix as the WebGL model. It is an approximate registration overlay with no picking contribution.

### Input, rendering and offline storage
tablet.js derives a coarse triangle index buffer from quantized positions within each part. The renderer uses it only during wide-view drags. Close views, selection passes and resting frames retain the original index buffer. Pen strokes are temporary SVG overlays, cleared on navigation. sw.js v13 scopes the cache to this installation, reuses initial HTTP cache entries where available, and stores optional heavy assets after first use. build/stage.py copies the runtime files into a separate directory that can be served as static files.
vascular.js derives an alternative parent map for a single scenario. The first arch opening is a model node, distinct from a distal trunk obstruction. The graph has vessel-level outputs for the arch and posterior cerebral artery, and changes in listed muscle supply where linked. Switching views clears the comparison. Standard geometry does not change.

## Added after the first handoff
- `deck.js` My deck. `tokens()` keeps text offsets; `scan(text)` returns every structure or sign with its place; `link(card)` adds links, intent and an agree/conflict/unchecked verdict. `ALIAS` = abbreviations, `SIGNS` = named signs and syndromes with their source page. Cards: `{front, back, schedule, course, loc, origin: rules|ai, quote}` in localStorage `anatomygraph_deck_v1`.
- `notes.js` Class notes. `read(file)` → `split()` → `propose()` (rules) or `draftWith(model)` (AI) → review → `Deck.addLecture()`. `check()` is the grounding gate. `walk(ids)` plays cards on the body.
- `vendor/` pdf.js 6.5.438 (Apache-2.0), loaded only for PDFs.
- `localize.js`, `cases.js`, `slice-tools.js`, `tablet.js`, `vascular.js`: see CHANGELOG.
- `neuro.json` `L.mroots`: root levels per muscle. `mRoots(m)` prefers it over the nerve's range.

## Living body (December 2026)
- **Flow tree** (`build/life.py`): Dijkstra over the artery meshes from the aortic root; loose pieces are hooked only to their named parent. Vertices get preorder numbers, so "downstream of here" is a range test in the vertex shader. Tissue vertices carry the number of the nearest vertex among the arteries that supply that tissue by name.
- **Shape field** (`build/shape.py`, `shape.js`): a 54 x 30 x 116 grid of offsets sampled as a 3D texture by every mesh. `Shape.at()` is the same function on the CPU. Joint pivots go through it.
- **Injury solver** (`ask.js`): a story becomes lost / kept movements and numb skin; each of the nerve sites and ten roots is simulated with `Move.state` and scored. Held-out stories live in `HANDOFF/tests/ask_*.json`.
- **Needle** (`needle.js`): ray cast with per-part sphere culling. The lumbar site searches for the gap between spinous processes.
- **Scan** (`scan.js`): everything is reordered to x to the patient's left, y to the back, z up. Checked by saving one phantom four ways and comparing hashes.
- Source files for rebuilding (not in the repo): BodyParts3D atlas export, `ccf-releases` v2.0 `3d-vh-f-united.glb` and v1.4 `3d-vh-m-lung.glb`, MakeHuman `data/`.
- Known limits: female muscles are refitted, not scanned; subclavian artery and anterior scalene relations are suppressed because the model's thin vessels disagree with anatomy there; collateral blood flow is not modelled.

## Astra branch additions

The root remains the static app. Stage only public files using `build/stage.py`. The existing classic scripts share the renderer and global graph. `daily.js`, `contrast.js` and `ai.js` are small shell scripts. `vendor/web-llm.mjs` is dynamically imported. Browser model weights and WebAssembly runtime files are downloaded by WebLLM on demand. There is no inference service in this repository.

### Renderer and shell

- `setView('daily')` dispatches to Daily.open. `onTap` routes body taps to Daily during spotting. A separate compare view lets Ask leave a root or nerve renderer without stale callbacks. Direct comparisons within Injure, Daily and Quick keep the original view and a return callback. Selection is on the patient’s right in the cut simulation.
- `stopCamera` cancels translation and pending yaw. The intro label projects Injury.point through the current VP matrix. Entering a practical station cancels prior motion before surveying visible pixels. The survey and the pick pass use the same floor and vertical origin convention.
- Contrast.snapshot temporarily selects a site to query Move.state for each muscle and restores the previous site in a finally block. The paired view paints the set of muscles with different states. Both alternatives use the same coordinates. A row focuses an individual mesh. Ask.splitter supplies a movement when one candidate predicts loss and the other predicts preservation. A missing distinction is left unresolved. Changing a finding goes through diagnose and solve again.

### Local storage

`anatomygraph_v1` keeps the original S.cards, S.quick and review data. An optional S.day contains version, local date, ordered items, index, picks and the original set during retries. Old saves lack this property and receive it on first use. The quiz grade operation and Daily call the same recordGrade and Quick.record functions. The session date follows local time. The underlying card interval calculation remains unchanged. A disabled automatic-fact setting invalidates an ineligible daily set. Local progress erase includes the daily and quick records. The notes deck remains independent.

`anatomygraph_deck_v1` still reads version 1 backups. The optional entity_id is a graph muscle or nerve key, rechecked against the quoted line while linking. Old backups and rule cards require no rewrite. An edited card is the student's text. Only explicitly accepted drafts are persisted.

### Inference boundary

1. Notes.split produces normalized lines. Notes.chunks keeps short batches. Deck.scan identifies allowed keys. For local note inference the dynamic data is an array of line numbers, text and candidates. No course, file metadata, previous cards, graph facts or diagnostic history are part of that prompt.
2. Two writers. `Notes.draftWith(model, lines, course)` asks the Ollama model for question cards and keeps those `Notes.check` can back with one line of the notes. `Notes.hideWith(NoteAI.webllm(…), lines, course)` asks the in-browser model for a phrase to hide, with schema enums taken from the batch. The web provider pins the bundled WebLLM release and model identifier. Only model initialization needs an external asset download. Photos retain their separate vision path.
3. The independent validator requires exactly one top-level concepts array, exact property names and types, distinct line numbers, an exact quote, a matching candidate and a bounded answer span. Invalid batches have a total budget of three attempts. The preview merges unchecked drafts with the untouched rule list. Validation never mutates the anatomy graph.
4. The existing Ask explanation setting uses only the engine's fact strings and a local model from the filtered tag list. It cannot update scores, simulation states or graph records.

### Verification

Run the default suite as in AGENTS.md. The extra environment variable `METAL=1` requests Chromium’s Mac graphics backend for an additional pass. For repeatable images run `python HANDOFF/tests/astra_walk.py after`. Pass a second path to walk a previous static version. For upgrade testing, export d1b3997 to a separate directory and run `python HANDOFF/tests/astra_offline.py /path/to/export`. The test switches static roots on a single loopback origin, then takes the browser offline. All QA uses disposable browser profiles and synthetic data.

## Connections
`connect.js` owns the `connect` view and the `#conn` SVG. `links(at)` returns two columns, `spot(x)` a point on the right side of the model, `know(x)` the heatmap score. `frame()` runs in each drawn frame so lines follow the body. `S.memo[name]` holds personal notes, `S.heat` the color switch. `quizGroup(cards, at)` in index.html runs a short quiz and returns to the view.
`conditions.js` is data only. In Connect a condition is a node of kind `disease`; `alive()` switches the living body on for the ones with `life`, `mask(p)` hides what would cover them, and `S.dis[name]` keeps test results (box 0 to 3).
