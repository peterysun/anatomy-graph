> Written by Codex before the audit. Superseded where CHANGELOG disagrees: it lists 18 checks but the suite had 17, and its case file used root levels that have since been corrected.

# Anatomy Graph · engineering handoff

## What is ready to try
Open **My deck** for plain-text notes, Markdown, Anki text, CSV, or a local JSON backup. Check a card against the graph, open a linked structure, generate related nerve cards and self-rate recall. Use **Localize** to compare a structured exam with 274 simulated patterns. **PA / pre-med cases** is a draft review area. **Slices** supports full-screen cross-sections, a registered plane, scrolling, a vertebral ruler and three practice modes. **Cut / block** includes four cited arterial scenarios. The **?** menu introduces the main workflows.

The build remains static. No deployment, account creation or publication was performed. The browser never sends personal notes for linking. A backup is plain JSON and should be protected like the original study material. Browser storage can be cleared, and data does not automatically migrate between localhost, a public site and an iOS app.

## Verification
All 18 browser checks in [run_all.py](tests/run_all.py) passed using local Chrome and software WebGL at 1180 × 820, with additional 390 × 844 checks. The tests wrote [screenshots](tests/shots/).

| Check | Observed result |
|---|---|
| Deliberately messy fixture | 29 linked and one correctly left as text. All five planted contradictions flagged. |
| Export and relink | Nursing 720/720, pre-med 902/902, PA 946/946. These are primary structure links, not clinical correctness scores. |
| Personal study | Review schedule, gap cards, actual download, clear and restore, offline reload passed. |
| Localization | 20/20 first on the [structured reference exercises](tests/vignettes.json). Includes mirrored scenarios and overlapping root and disc signs. Not a blinded benchmark. |
| Case review | 49 distinct drafts. All four options differed in simulated findings and each key reproduced its displayed findings. |
| Slices | Correct and wrong paths for three exercises at both sizes. Every mapped part tested landed on its expected label. |
| Tablet | Full-detail picking retained during motion. Simulated pen input and keyboard controls passed. No physical tablet or Pencil testing. |
| Vascular | Four branch changes and four reversals passed. No blood-flow simulation. |

The software-rendered benchmark in [CHANGELOG.md](CHANGELOG.md) showed 3.33 to 3.24 seconds to first frame and 1.13 to 2.01 fps during orbit. This misses the 30 fps goal on that setup. The initial static shell is under 13 MB by file size. Device performance, radio/network overhead and actual cold-cache traffic on GitHub Pages remain unmeasured.

## Medical evidence and review obligations
- [Field review queue](review/conflicts.csv) lists 830 entries. There are 352 AI keyword matches with retrievable Gray’s text, 449 excluded graph statuses including four empty fields, and 29 legacy single-source entries. Rows can represent missing evidence, incomplete matches or alternate wording. They are not 830 proven errors.
- The other 91 fields retained matches against both Wikipedia and Wikidata terms. These sources can overlap. Source specificity, side, branch, negation and partial descriptions require human judgment. All 251 muscles were queried. 227 mapped to candidate Wikipedia and Wikidata records, including group pages. No missing record was treated as confirmation. No OpenStax data was incorporated and no prior unverified field was promoted.
- [Case review queue](review/cases.csv) contains every draft. Review side, level, findings and competing diagnoses before approving any. No cases were approved or inserted into graded study. Human validation is also pending for the teaching vignettes, inherited muscle/root assignments, nerve variants, arterial paths, disc simplifications and the sensory/reflex rules. A perfect score on these examples does not establish diagnostic accuracy.
- The graph is used for exploration even when a relation is ineligible as a direct quiz answer. The Gray’s switch in Progress hides automatic matches from direct quizzes. Personal card agreements indicate alignment with the graph only. The checker intentionally leaves most paraphrases, compound claims and missing arterial relationships unchecked.
- No automatic patient-text interpretation or AI import. Supported formats exclude native APKG archives and binary PDFs. Paste exported text. Backups merge exact duplicates, preserving the existing schedule.

## Remaining priorities
1. Have anatomy and neurology reviewers adjudicate the [source queue](review/conflicts.csv) and [draft cases](review/cases.csv), then validate on new, independently written vignettes.
2. Obtain a reviewable skin and cutaneous map with clear reuse rights. The current model includes textual findings only. Validate overlapping root territories and peripheral coverage before painting them. See [Lee et al., 2008](https://pubmed.ncbi.nlm.nih.gov/18470936/). Six-joint mesh rigging and motion limits also remain unimplemented.
3. Profile physical iPad hardware, confirm touch and offline behavior, and test native file import and export in the signed iOS build before considering distribution.

## iOS handoff
The [native project instructions](../native/README.md) cover regeneration, signing, privacy review and device checks. The generated project embeds the offline files. The app identifier and privacy declarations are provisional. Xcode compilation, a signed archive, TestFlight and store submission are outstanding.
