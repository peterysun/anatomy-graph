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
