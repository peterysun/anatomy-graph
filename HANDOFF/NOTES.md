# Working notes

## P0-0
- ankiRows emits HTML fronts, answers and tags. It includes review-only details on tap cards.
- setView clears selection and dispatches to the active panel.
- focusMuscle always chooses the right side when possible.
- nextCard chooses a due graph card by region. Personal notes can be unlinked.
- grade updates the graph Leitner schedule in S.cards.
- jumpToPart uses a centroid, which can lie outside a curved label.

## P0-1
- build/gray_check.py para selects OCR windows but discards most passages.
- ok trusts the handoff status and user AI toggle.
- badge prints a static source label.
- buildCards gates standalone fact prompts, but renderQuiz can use unchecked distractors.
- ankiRows includes unfiltered identification and injury details.
- renderExplore displays source badges beside individual fields.

## P0-2
- simulate returns status by body part and groups findings through describe.
- simulateDisc combines hit maps from discConfigs.
- variantFx computes partial sparing and additional targets using current variant toggles.
- mRoots and nerveRoots derive segment membership from the model.
- locConfigs only enumerates a quiz subset.
- renderNeuro and selectNerve present existing forward simulations.

## P0-3
- Localize.configs enumerates possible lesions and sides.
- simulate and describe produce motor and sensory findings.
- renderLoc currently chooses random distractors for a limited set.
- buildCards and nextCard run ordinary quizzes. Unapproved cases must remain separate.

## P1 prioritization and slice viewer
- describe only includes motor signs for root lesions. ROOTSIGN already drives disc symptoms and can be reused with source links.
- drawSlice updates a crosshair and one range input.
- sliceImage outlines the answer of any active quiz.
- renderSlices binds mouse clicks and controls. Moving through the volume can leave a stale label.
- nextMystery picks a random axial level through a label.
- draw has the current view-projection matrix. Use it to project the registered plane without touching the body shader.

## Tablet QA
- pick redraws every part to read a tiny square.
- matrices uses a fixed viewport offset that ignores headroom on phones.
- draw sends every triangle even while rotating.
- pointermove treats all drags as camera motion.
- setView cleans up temporary overlays.
- sw.js install prefetches assets while load is still reading them.

## P2-2
- AKIDS indexes artery parents, including sided arch branches and unsided limb vessels.
- downstream computes the transitive closure for one simulated block.
- blockArtery separates all versus partial listed sources downstream.
- renderBlock builds the artery selection panel.
- arteryList excludes branches without a linked muscle, such as most cerebral targets.

## P3 packaging
- load streams geom.bin and uses DecompressionStream, requiring device verification in WKWebView.
- cacheOffline is scoped to secure pages. The native shell should ship all assets locally.
- Deck.backup uses a blob download that needs separate WKWebView testing.
- sw.js lists the web shell and lazy binaries to stage in the bundle.
