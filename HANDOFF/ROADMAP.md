# Roadmap (do in order; re-rank after each item)

Each item lists **why** it matters, the **simplest version that works**, and the **acceptance criteria** (all must pass).

---

## P0-0 · Bring your own notes and cards → the body teaches them  ★ top priority
**Why:** the owner's core vision and the strongest moat. A student imports *their* course material (Anki deck, lecture notes, a pasted study guide, a PDF's text), and the app turns it into a study plan on the 3D body: every card links to the structure it is about, the quiz weights *their* material, and each card can be "shown" by the engine (cut this nerve, block this artery, place this lesion, jump to this slice). No other app links a student's own deck to a computable body.
**Simplest version (all client-side, offline, no account):**
1. **Import:** Anki `.txt` export (tab-separated, with `#separator`/`#html` headers), CSV, plain text or Markdown notes, pasted text. Stretch: `.apkg` (zip + SQLite; vendor `sql.js` only if needed) and PDF text (vendor `pdf.js` only if needed).
2. **Entity linking (deterministic first):** build a synonym index from graph.json, arteries.json, neuro.json and slices.json names (left/right, "m."/"n."/"a." abbreviations, Latin/English pairs like peroneus ↔ fibularis, "musculocutaneous n."). Find every structure mentioned in each card or note line. Classify the card's intent by pattern: innervation ("nerve to…", "innervated by"), action, origin/insertion, lesion ("injury to… causes"), blood supply, root level, localization.
3. **Check their card against the graph:** when the graph has the same fact, show *agree* or *conflict* (e.g. the user's card says "axillary nerve → teres major" and the graph says lower subscapular). Never silently "correct" the user. Show both, with the graph's source.
4. **Teach it on the body:** every imported card gets a "Show me" action that runs the matching engine view: focus the muscle, cut the nerve, block the artery, run the lesion, jump the slice. Cards that mention no known structure stay plain text cards.
5. **Tailor the study plan:** a "My deck" track. Spaced repetition runs on their cards. The heatmap shows coverage of their material on the body. "Gaps": structures adjacent in the graph to what they study that their deck never mentions (e.g. they have radial nerve cards but none on posterior interosseous). One tap generates graph cards for those gaps.
6. **AI reads the notes (core feature, local-first on a Mac).** Rules handle names and links. AI does what rules can't: read messy lecture notes and slides, pull out the testable concepts, turn them into cards, map each concept to graph entities and an engine action ("Show me"), and explain a card using the body.
   - **One provider interface** (`aiProvider.complete(prompt, schema)` → JSON) so the backend can be swapped without touching features. Ship two local providers now:
     - **Ollama (default on Mac):** `http://localhost:11434/api/chat` with `format: "json"`. Detect it at startup (GET `/api/tags`), let the user pick an installed model (suggest `qwen2.5:7b` or `llama3.1:8b`). Document the one-time setup: `brew install ollama`, `ollama pull qwen2.5:7b`, and allowing the site's origin with `OLLAMA_ORIGINS=https://peterysun.github.io` (and `http://localhost:8765` for development). Show a clear "AI offline — using rules only" state when it's not running.
     - **WebLLM (no install fallback):** in-browser WebGPU model (vendor `@mlc-ai/web-llm`, lazy-loaded only when chosen). Warn about the one-time download size before it starts. Desktop only.
     - Leave stubs for later providers, **API key** (user-supplied, stored only on the device) and **hosted server**, behind the same interface. Don't build a server now.
   - **Grounding, so the AI can't make anatomy up:** send the model only the user's text plus the list of candidate graph entities found by the rules (names, ids). Require JSON output validated against a schema (`{concepts:[{text, entity_ids[], intent, card:{front, back}, quote}]}`). Every concept must quote the user's own line it came from, and every `entity_id` must exist in the graph. Reject and retry anything else (at most twice), then fall back to rules only.
   - **Facts stay sourced:** AI-made cards are the *user's* cards, labelled "AI-drafted from your notes." They are never written into graph.json and never change a verified fact. When an AI card disagrees with the graph, show both with the graph's source.
   - **Human in the loop:** the student previews the AI cards (accept all, edit, or reject) before they join "My deck."
   - **Privacy:** with the local providers nothing leaves the Mac. Say so in the UI. Any future remote provider must ask first and say exactly what is sent.
   - **Speed:** process notes in chunks with a progress bar. Cache results by content hash so a re-import is instant.
**Accept:**
- importing the app's own Anki export (Progress → Export) links ≥95% of cards to the right structure (a round-trip test)
- a 30-card fixture deck in `HANDOFF/tests/fixtures/` with deliberate errors and messy wording: ≥90% correctly linked; every planted error is flagged as a conflict
- "Show me" works for every linked intent type (muscle, nerve cut, artery block, lesion, slice) and is covered by tests
- all data stays on the device (localStorage or IndexedDB); nothing is uploaded; export and import of "My deck" round-trips
- the UI says plainly which links came from rules and which from AI
- with Ollama running, a 2-page lecture-notes fixture yields ≥15 accepted cards, every one quoting a real line and linking only to real graph ids (test with a stubbed provider in CI, and once for real on the Mac)
- with no AI available, the import still works on rules alone, with no errors
- switching provider (Ollama ↔ WebLLM ↔ stub) changes no feature code

## P0-1 · Multi-source fact audit
**Why:** accuracy is the product's survival condition. One viral "this app taught me the wrong nerve" post ends it.
**Simplest version:** for every muscle fact (nerve, action, origin, insertion), pull the Wikipedia infobox (API: `action=query&prop=revisions&rvprop=content`; send a User-Agent and back off on HTTP 429) and Wikidata (P3189 innervated by, P3490 origin, P3491 insertion, P3310 action). Add OpenStax A&P tables if you can get them (their pages are JS-rendered, so try the CNX archive JSON). Normalize names (synonym map), score agreement per fact, and store `sources: [..]` and `agree: n` in graph.json. Show the count in the Explore badge. Export a review sheet (CSV or XLSX) listing every conflict side by side with links.
**Accept:**
- every quiz-eligible fact has ≥2 agreeing sources **or** is marked `MATCH` with its Gray's 1918 passage stored
- conflicts listed in `HANDOFF/review/conflicts.csv` with each source's text
- zero facts are promoted to quiz-eligible on one source alone
- a test asserts that every card answer equals a graph value whose status is `verified` or `MATCH`

## P0-2 · Findings → lesion ("explain this vignette")
**Why:** the killer feature. A student pastes a question-bank vignette and sees on the body *where* the lesion is and *why*.
**Simplest version:** a structured findings form (weak muscles or movements, side, UMN vs LMN signs, reflexes, sensory level, cranial-nerve signs). Optionally parse free text with a keyword map, and say so in the UI. Enumerate every lesion config the engine supports (all types × sides × levels × peripheral nerves × disc levels and types). Score each config by how well `simulate()` predicts the findings: penalize predicted-but-absent and present-but-unpredicted signs. Show the top 5, with the reasoning, and paint the best one on 3D. Turn on variant toggles if they explain a mismatch.
**Accept:**
- 20 hand-written test vignettes in `HANDOFF/tests/vignettes.json`, each with its source textbook answer: the correct localization ranks first in ≥17 and in the top 3 in all 20
- each ranked result explains which findings it accounts for and which it does not
- no free-text parsing claim beyond what the keyword map really does

## P0-3 · Board-style clinical cases from the engine
**Simplest version:** generate vignette cards from lesion configs (history template + exam findings from `simulate()` + 4 options, with distractors drawn from configs that share most findings). Mark every generated case `needs review` until a person approves it. Add a "PA / pre-med cases" deck.
**Accept:** ≥40 cases; each case's correct option re-simulates to the same findings; no two options produce identical findings; a reviewer checklist exported to `HANDOFF/review/cases.csv`.

## P1-1 · Sensory layer (dermatomes, cutaneous nerves, reflexes)
**Why:** half of localization is sensory. Nerve Whiz has it and we don't.
**Simplest version:** paint dermatome and cutaneous-nerve territories as per-vertex colour on a skin mesh. BodyParts3D has skin parts in the original export. If you cannot get one, build a shrink-wrapped hull from the existing muscles. Source the maps (e.g. Keegan & Garrett 1948 or Lee et al. 2008 evidence-based dermatome map) and say which one you used. Z-Anatomy's NervousSystem100.fbx has the cutaneous nerve meshes (registration code is in `build/za_*.py`). Add the sensory deficits and reflex changes of each lesion to `describe()` and paint them on the skin.
**Accept:** root lesions C5–T1 and L2–S1 paint the expected dermatome; peripheral nerve cuts paint their cutaneous area; reflex changes follow a cited table; a skin on/off toggle; first-load budget kept (lazy-load the skin).

## P1-2 · Joint mode: move the limbs
**Simplest version:** rig shoulder, elbow, wrist, hip, knee and ankle. Assign each vertex to a bone segment (nearest bone, smooth weights near joints) and rotate segments around anatomical axes taken from bone landmarks. A slider per movement (e.g. elbow flexion 0–145°). The muscles producing that movement light up (from the `action` facts, matched by keyword). After a nerve cut, the lost movement shows as limited (wrist drop after a radial nerve cut).
**Accept:** six joints move without tearing the mesh at typical ranges (screenshots at 0°, mid and max); the muscles listed for each movement come from graph facts; cut-radial-nerve → wrist-extension slider limited and explained.

## P1-3 · Slices v2
Bigger viewer (fullscreen toggle), scroll-wheel and two-finger slice stepping, a "show plane in 3D" quad, a vertebral-level ruler, and mystery-slice modes "name the level" and "find X on the slice" (tap target, scored by label hit).
**Accept:** all modes playable on a 1180×820 viewport and a 390×844 phone viewport; tests cover a correct and a wrong answer path.

## P2-1 · Performance and tablet UX
Level-of-detail (decimated far meshes, full detail only for the focused region), Apple Pencil vs finger separation (finger orbits; Pencil taps and draws), keyboard shortcuts, accessible labels, an onboarding tour of the three core interactions.
**Accept:** measured fps and first-frame before and after in CHANGELOG; nothing lost from picking accuracy.

## P2-2 · More variants (vascular)
Aortic arch variants (bovine arch, aberrant right subclavian), circle of Willis variants, high radial artery origin. Each needs a sourced frequency (meta-analysis preferred) and a concrete effect on the block-an-artery view.
**Accept:** each variant shows a frequency with its citation and changes at least one blocked-artery outcome.

## P3 · App Store build (needs the owner)
Capacitor wrapper, icons, privacy manifest. Needs the owner's Apple Developer account ($99/yr) and a Mac with Xcode. **Do not** create accounts. Prepare everything and list the steps the owner must do.
