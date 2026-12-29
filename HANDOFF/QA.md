# QA: how to prove it works

## Run
```
pip install playwright && python -m playwright install chromium
python HANDOFF/tests/run_all.py            # starts a local server on :8765, runs every check, writes HANDOFF/tests/shots/
```
The run prints `PASS`/`FAIL` per check and ends with a non-zero exit code if anything fails or the page logs an error.

## What the suite already checks
- the app loads with no console errors; tap-picking hits muscles
- cut radial nerve → 16 muscles; Martin-Gruber on → hand intrinsics marked partly spared
- block brachial artery → downstream muscles listed with sources
- Neuro: L4/L5 posterolateral → L5; L4/L5 far lateral → L4; C5/C6 → C6; central cervical → myelopathy
- Slices: CT and photo render; 3D psoas → slice lands on psoas; mystery slice answers
- Anki export produces a file with the header and ≥600 rows

## Invariants to add (write these before the related feature)
- **Graph honesty:** every card's answer equals a graph value whose status is `verified` or `MATCH`.
- **Laterality:** for every brain or brainstem lesion on side S, no limb muscle on side S is `umn`; the face rule holds (capsule lesion spares the upper face).
- **Level monotonicity:** a complete cord lesion at level L never weakens a muscle whose roots are all above L.
- **Disc mapping table:** C4/5→C5, C5/6→C6, C6/7→C7, C7/T1→C8; lumbar posterolateral → lower root, far lateral → upper root.
- **Variant reversibility:** toggling a variant on and off returns exactly the original cut result.
- **Artery tree:** `downstream(a)` contains `a`; blocking a parent artery affects a superset of what its child affects.
- **Slices mapping:** for every label linked to a 3D part, `jumpToPart(part)` lands on a voxel carrying that label.

## The examiner pass (do it for every feature)
Read the screen as a strict anatomy or neurology examiner would. For each finding the app shows, ask:
1. Is it true in the cited source?
2. Could a student over-generalize it (e.g. "L4/L5 always means L5")?
3. Is a common exception or a frequent variant missing?

Fix it, or add a one-line caveat in the UI. Record what you checked in CHANGELOG.

## Extended checks
The suite exercises deck fixtures, all built-in track exports, backup and restore, source eligibility, 20 structured teaching examples, draft case reproducibility, linked label centroids, three practice modes at two viewport sizes, pen events, keyboard help and an offline reload. Use CHROME to point at a local Chrome executable. Run HANDOFF/tests/perf.py with an optional path to another app root for a comparable localhost smoke test. Performance on a software rasterizer is not a hardware benchmark.

### Rebuild source records
Use a fresh cache folder outside the app root for each refresh. Use the NLM 1918 transcription linked in README. The scripts fetch public labels only and do not read browser storage.

```sh
python3 build/sources.py /tmp/anatomy-public
curl -fLsS https://archive.org/download/101532328.nlm.nih.gov/101532328_djvu.txt -o /tmp/anatomy-public/gray.txt
python3 build/gray_check.py /tmp/anatomy-public/gray.txt /tmp/anatomy-public/gray.json
python3 build/audit.py /tmp/anatomy-public
python3 HANDOFF/tests/run_all.py
```

Audit changes affect evidence.bin, graph.json and HANDOFF/review/conflicts.csv. Review changed source mappings, preserve any human review notes separately, and bump the service worker cache version before publishing. Case checklist generation is opt-in via WRITE_CASES=1. It replaces the draft CSV, so archive completed reviews first.
