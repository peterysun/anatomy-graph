# Architecture

A static PWA. `index.html` holds all UI, rendering and logic (about 790 lines, WebGL2, no libraries). Data files sit beside it. `build/` holds the Python scripts that produced the data (see "Build scripts" for what can be re-run).

## Run it
```
cd app && python3 -m http.server 8765    # then open http://localhost:8765
```
GitHub Pages: push the `app/` contents to a repo root, then enable Pages on `main` / root. `.nojekyll` is already there.

## Files
| file | size | loaded | what |
|---|---|---|---|
| index.html | 88 KB | start | everything: UI, WebGL renderer, graph logic, quiz, Neuro, Slices |
| geom.bin | 10.9 MB gz | start | all body geometry (format below) |
| parts.json | 226 KB | start | one record per part (1,158 parts) |
| graph.json | 147 KB | start | knowledge graph: 251 muscles, 49 nerves, nerve parents |
| look.bin | 0.55 MB gz | start | baked per-vertex AO, fibre direction, tissue id |
| arteries.json | 37 KB | start | muscle → arterial supply (151 muscles), artery → parent |
| neuro.json / neuro.bin | 24 KB / 0.85 MB | Neuro tab | brain parts, sculpted cord, landmarks, root and cranial-nerve maps |
| slices.json, ct.bin, lab.bin, photo_00..05.webp | 11 MB total | Slices tab | Visible Human cross-sections |
| sw.js | 1 KB | — | offline cache (cache name `anatomygraph-v5`; slices cached on first use) |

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
- 223 facts are AI-written and "needs review" (never quizzed). 465 are AI facts that match Gray's 1918 but have no human review yet.
- Slices come from a different body than the 3D model (about 2 cm mapping error when a structure has no label).
- Sensory deficits are text only. There are no dermatome maps yet.
