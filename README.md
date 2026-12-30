# Anatomy Graph

A static, offline-capable anatomy study app. Use the 3D model to explore the reasoning behind a question. Personal notes can also remain plain text.

**Original public site** https://peterysun.github.io/anatomy-graph/ — on iPad or iPhone, open it in Safari, tap **Share → Add to Home Screen**, and it runs full-screen and offline like an app.

## Astra preview

Use the `astra` checkout. For a local preview from the repository root, run

```sh
python3 build/stage.py /tmp/anatomy-astra-preview
python3 -m http.server 8789 --bind 127.0.0.1 --directory /tmp/anatomy-astra-preview
```

Open http://127.0.0.1:8789 in a browser with WebGL 2. Choose **Start today’s six** to try the mixed session. In **Injure**, select a nerve with more than one injury site and choose **Compare levels**. In **Ask**, enter a movement that fails and one that still works. Reverse a finding to see how it changes the predictions.

## Start here
1. In **My deck**, paste one note per line or choose an Anki text export, TSV, CSV, Markdown or JSON backup. For pasted CSV without column names, choose CSV. Export a backup before clearing browser data. Local storage is specific to the device, browser and site address.
2. Open **Show me** on a linked card. Use the menu beside it to choose another structure. A conflict means that the graph differs from a directly stated relationship. A match is not medical verification. Personal review grades are self-reported.
3. In **Localize**, try the example, then compare lesions. Add findings as present or absent. The score is an educational comparison of model predictions. It cannot establish a diagnosis. No patient data is needed.
4. In **Slices**, switch between CT and photos, step with the wheel or two fingers and use Full screen. Try Name level or Find structure.
5. Press **?** for shortcuts and a guide. To review draft cases, select **PA / pre-med cases**. These are withheld from graded study.

## What it does
**New in this version**
- **Organs**: a beating heart, the pulse running through every artery, lungs, bowel, kidneys, vessels and veins. Tap one for its job, blood supply, vertebral level and what lies around it (measured on the model).
- **Block an artery anywhere**: tap a vessel and everything past that exact point loses its blood: heart wall, brain areas, organs and muscles, with a clock for how long tissue survives.
- **Cut a nerve at any level**: 22 nerves at their real injury sites, so a mid-humerus fracture spares triceps and carpal tunnel takes only the thumb muscles. 16 common injuries open in one tap.
- **Needle path**: tap the skin and see every layer, its depth and what lies close. Nine real procedure sites, and a "place it yourself" challenge.
- **Open a CT or MRI**: NIfTI or DICOM, read on the device, in 3D and in slices, with density, ruler, fat and muscle areas.
- **Change the body**: female (from a real scan), lean, heavy, muscular, older. Every tool works on the body you choose.
- **Ask**: type a question or describe a patient. The app runs every injury it knows against the story and ranks them, then says which test separates the best two.
- **Quick cases**: endless generated patients with the closest look-alikes as wrong answers.
- **Dissect, Names, Name them, Attachments**: take layers off, label what is on screen, test yourself on it, see origin (red) and insertion (blue) painted on bone.
- **Review the facts** (Settings): a teacher or doctor can approve or correct each fact beside its source and export the result.

**Also here**
- **Explore**: tap any muscle on a 3D body to see its listed nerve, action, origin and insertion and inspect the evidence on each field, plus the muscles that share its nerve (its neighbours in the knowledge graph).
- **Cut a nerve**: pick a nerve and the muscles it supplies turn red, with the movements that are lost. Muscles with a second nerve are marked as partly spared.
- **Quiz**: cards are generated from the graph, so every answer is computed rather than written by hand. Card types: tap the structure on the body, which nerve supplies it, its action, origin and insertion, and nerve-injury cases.
- **Spaced repetition**: Leitner boxes (1, 3, 7, 16, 35 days). Wrong taps on a muscle that shares the target's nerve are called out as a near miss.
- **Progress heatmap**: each muscle is coloured on the body by how well you know it; "Drill weakest" queues your worst areas.
- **Tracks**: Nursing / A&P (identify, nerve, action), Pre-med (adds origin and insertion), PA (adds nerve-injury cases).
- **Neuro**: a brain from BodyParts3D plus a sculpted spinal cord (the source has none), with cord segments at their real vertebral levels. Place a lesion in the motor cortex (leg, arm or face area), internal capsule, midbrain, pons, medulla, half or all of the cord at any level, or a nerve root, and the app traces the corticospinal pathway, crosses it at the medulla, and colours every affected muscle by side: purple for upper motor neuron, red for lower motor neuron, orange for partly weak. It reproduces the classic patterns (forehead-sparing facial weakness, Weber and Millard-Gubler crossed syndromes, medial medullary syndrome, Brown-Séquard). Loaded only when Neuro opens.
- **Lesion localization cards** (Pre-med and PA tracks): the findings are generated by the same engine; pick where the lesion is.
- **X-ray**: the focused muscle shows through anything covering it, so deep muscles are never hidden.

## Data and verification
- All 251 muscles have a nerve, action, origin and insertion. Of 1004 facts, 87 agree in two public sources. 765 passed an automatic check (every place, landmark and movement in the fact appears in the matching part of Gray 1918 or Wikipedia). AI then read the 152 that were left, plus two corrected nerves, against StatPearls, OpenStax and Gray 1918, and linked the page for each one it could confirm. The owner answered the last 12, and 11 of those answers matched a page AI could open. One stays out of quizzes because sources disagree: `HANDOFF/review/remaining_facts.csv`. When facts from other muscles were put through the same check on purpose, 5 to 7% slipped through, so the check catches most errors but does not replace a human. Organ notes, injury levels and movement roles are AI-written and listed in HANDOFF/review/organs_injuries.csv for review.
- The graph contains 251 muscles and 49 nerves. The Cut, Neuro and Localize models also use exploratory graph edges. Their predictions do not inherit the verification level of individual quiz cards. To disable Gray’s keyword-match cards, use Progress on a built-in study track.
- 13 muscles are sculpted. Some nerves and the cord are schematic. Arterial supply, reflex and sensory coverage are incomplete. Slices are registered approximately to a different body.
- 3D anatomy: BodyParts3D, © The Database Center for Life Science, licensed under CC Attribution 4.0 International.

For study only, not for clinical use. Progress is stored only on the device; nothing is uploaded.

## Run locally
```bash
python3 -m http.server 8000 --bind 127.0.0.1   # open http://127.0.0.1:8000/
```

## Files
| File | What it is |
|---|---|
| `index.html` | WebGL2 renderer, picking, knowledge graph, quiz, spaced repetition, heatmap |
| `geom.bin` | Gzipped body geometry, including Z-Anatomy meshes |
| `parts.json` | Part names, index ranges, centres |
| `graph.json` | Knowledge graph with per-field audit records |
| `life.js`, `life.bin/json` | Organs, vessels, blood-flow tree (`build/life.py`) |
| `shape.js`, `shape.bin/json` | Body builds as movement fields (`build/shape.py`) |
| `inside.js`, `organs.json`, `relations.json` | Organs view, organ facts, measured neighbours (`build/relations.py`) |
| `needle.js` | Ray through every mesh; procedure sites |
| `injury.js` | Nerve injury levels |
| `scan.js` | NIfTI and DICOM reader, volume rendering, measurements |
| `ask.js`, `cases2.js` | Question answering, injury solver, generated cases |
| `dissect.js`, `attach.bin/json` | Names, dissection, attachments (`build/attach.py`) |
| `review.js` | Fact review and first-run tour |
| `sw.js`, `manifest.json` | Offline support and home-screen install |
| `build/` | Scripts: geometry cut (`subset.py`), schematic nerves (`nerves.py`), sculpted muscles (`sculpt.py`), graph merge (`build_graph.py`), AI facts (`ai_facts.py`), Gray's 1918 check (`gray_check.py`), review workbook (`review_sheet.py`) |


## Credits & licences

- Typeface: Mona Sans, © The Mona Sans Project Authors, SIL Open Font License 1.1 (vendor/mona-sans-LICENSE.txt).

- Skin surface: BodyParts3D (CC BY 4.0), modified here: inner wall removed, zones added. Dermatomes are placed to agree with the published ISNCSCI key sensory points (American Spinal Injury Association); borders between points are our approximation.
- Handwriting is read by a model the user installs, such as Qwen3-VL (Apache-2.0). No model is shipped with this app.
- Organs, vessels and heart: BodyParts3D, CC BY 4.0. Lungs (Visible Human Male), and the female skin shape, pelvis, breasts and reproductive organs (Visible Human Female): Human Reference Atlas 3D reference library, HuBMAP CCF, CC BY 4.0. Her muscles, nerves and other organs are the atlas ones refitted to her frame (build/shape.py).
- Body builds (heavy, lean, muscular, older): MakeHuman body targets, CC0, with an added central-fat pattern.
- 3D skeleton and most muscles: BodyParts3D, © The Database Center for Life Science, CC BY 4.0.
- Face, abdominal-wall, back muscles and traced nerve meshes: Z-Anatomy (Lluís Vinent Juanico, Gauthier Kervyn), CC BY-SA 4.0, registered onto the BodyParts3D skeleton (build/za_warp.py). Because of ShareAlike, `geom.bin` is distributed under CC BY-SA 4.0.
- Shading: ambient occlusion, fibre directions and tissue types are baked per vertex (build/look_bake.py → look.bin).
- Single bones for the markings pages (bones.bin) and most marking positions: Z-Anatomy (CC BY-SA 4.0); the ethmoid: BodyParts3D (CC BY 4.0). bones.bin is distributed under CC BY-SA 4.0.
- Arteries: Z-Anatomy meshes (CC BY-SA 4.0). Muscle blood supply: Wikipedia infoboxes (CC BY-SA) + Wikidata P2286 (CC0); branching: Wikidata P3261 + textbook trunk links (build/art_*.py).
- Cross-sections (Slices tab): Segmented Inner Organs of the Visible Human Male, VOXEL-MAN group (Höhne et al.), CC BY 4.0, doi:10.5281/zenodo.15882018; based on the U.S. NLM Visible Human Project. Built by build/slices_build.py.
- Variant frequencies: Martin-Gruber 19.5% and Riche-Cannieu 55.5% (Muscle & Nerve 2016 meta-analysis); accessory deep fibular nerve 18.8% (Clin Neurol Neurosurg 2016); sciatic type B 9.8% (J Orthop Res 2016); pre/postfixed plexus ranges as cited in a 2025 review.

- Muscle audit records use [Wikidata](https://www.wikidata.org/) (CC0), revised [English Wikipedia](https://en.wikipedia.org/) infobox excerpts (CC BY-SA 4.0, markup removed, revisions linked per record) and the public-domain 20th edition of [Gray’s Anatomy, 1918](https://archive.org/details/101532328.nlm.nih.gov) (normalized OCR). The Wikipedia-derived review material is shared under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Wikidata fields are P3189, P3490, P3491 and P3310.
- Original teaching examples in HANDOFF/tests/vignettes.json link their references. The nerve root patterns come from the existing simulation. Compare with the [MSD Manual root table](https://www.msdmanuals.com/professional/neurologic-disorders/peripheral-nervous-system-and-motor-unit-disorders/nerve-root-disorders) and the [AAFP cervical table](https://www.aafp.org/afp/2010/0101/p33). The peripheral examples use the [MSD Manual mononeuropathies chapter](https://www.msdmanuals.com/professional/neurologic-disorders/peripheral-nervous-system-and-motor-unit-disorders/mononeuropathies).

## Features
My deck · Localize · Draft cases · Explore · Cut a nerve (with anatomical variants) · Block an artery · Quiz (spaced repetition, 3 tracks) · Neuro (cortex → muscle lesions, herniated disc) · Slices (CT / cryosection photo, synced with 3D, mystery-slice quiz) · Progress heatmap · Anki export.

### Arterial comparisons
The overlay uses standard anatomy. The branch tree changes for each scenario. The sources report different study populations. Use the in-app links to inspect the [shared first opening](https://pubmed.ncbi.nlm.nih.gov/20451016/), [aberrant right subclavian](https://pubmed.ncbi.nlm.nih.gov/38394517/), [complete fetal posterior cerebral artery](https://pubmed.ncbi.nlm.nih.gov/23577277/) and [axillary origin of the radial artery](https://doi.org/10.1155/2018/1520929). Cerebral and sided arch comparisons stop at branch reachability. The app cannot predict clinical blood flow or ischemia.

## Packaging
See [the verification report](HANDOFF/REPORT.md) in the full repository. Stage public files with `python3 build/stage.py path/to/empty-site-folder`. The [iOS wrapper](native/README.md) is a separate unsigned project. The web build does not require npm or a compilation step.
- **Conditions:** 274 conditions in 13 systems, each linked to where it starts and what it affects on the 3D body, with look-alikes, sources and a test. Written by AI from linked sources, not yet reviewed by a clinician.
- **Connections:** any muscle, nerve or artery with its direct links, pinned to the body, with a heatmap of what you know.
- PDF reading: pdf.js (Mozilla), Apache-2.0, in `vendor/`.


## Read your notes locally

Open **Notes → Import class notes**. Paste text or choose files, then select **Make cards**. The first pass works offline with rules. Choose **Find models on this Mac** to check Ollama on this computer. The app checks `http://localhost:11434/api/tags` and filters out cloud and embedding models. Choose a locally installed text model and press **Start**. It writes real questions, and keeps only those backed by a line in your notes.

On Mac, install [Ollama](https://ollama.com), open it and pull a local model such as `ollama pull qwen2.5:7b`. If the browser blocks the site origin, allow just the origin you trust. For the GitHub Pages origin, run

```sh
launchctl setenv OLLAMA_ORIGINS "https://peterysun.github.io"
```

Quit and reopen Ollama. For the preview, substitute `http://127.0.0.1:8789` if needed. Remove the override with `launchctl unsetenv OLLAMA_ORIGINS` and restart Ollama. [Ollama configuration](https://docs.ollama.com/faq) covers other environments. Browsers may ask for local network access. A model running on a Mac is local to that Mac. On a phone, localhost points to the phone itself.

For a browser with WebGPU, **Download the small model** makes fill-in-the-blank cards without Ollama. It loads the engine only on demand. It downloads model weights from Hugging Face and a WebAssembly runtime from the MLC project. Use Wi-Fi and allow space for a large download. Availability offline depends on the browser retaining those files. Model downloads make network requests. The app supplies the note text to local inference only. A failure leaves the rules preview available.

Each draft hides text from an exact line of the parsed notes. Check the quotation and tick the drafts you want before choosing **Add**. Your local deck backup carries the quotation, validated entity identifier and origin. AI never edits the anatomy graph or certifies a medical claim.

**Credits.** [WebLLM 0.2.89](https://www.npmjs.com/package/@mlc-ai/web-llm/v/0.2.89) by MLC AI, distributed under [Apache 2.0](vendor/web-llm-LICENSE). The browser model is [MLC’s quantization](https://huggingface.co/mlc-ai/Qwen2.5-0.5B-Instruct-q4f32_1-MLC) of [Qwen2.5 0.5B Instruct](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct) by the Qwen team, Apache 2.0. The model is downloaded separately.
